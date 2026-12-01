const { Prisma } = require('@prisma/client')
const prisma = require('../config/prisma')
const paystack = require('./paystackService')
const {
  PLAN_TIER_RANK,
  addOneMonthUtc,
  calculateChargeForPlan,
  generatePaymentReference,
  getCurrencyConfig,
  getPlanCatalog,
  getStarterAiMonthlyLimit
} = require('../config/plans')

class SubscriptionError extends Error {
  constructor (message, status = 400, code = 'SUBSCRIPTION_ERROR', details = null) {
    super(message)
    this.name = 'SubscriptionError'
    this.status = status
    this.code = code
    this.details = details
  }
}

const serializable = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable
}

const resolveConfiguredStarterLimit = async (db = prisma) => {
  try {
    const setting = await db.applicationSetting.findUnique({
      where: { key: 'FINLEY_STARTER_MONTHLY_LIMIT' }
    })
    if (setting) {
      const parsed = Number(setting.value)
      if (Number.isInteger(parsed) && parsed > 0) {
        return parsed
      }
    }
  } catch {
    // Fall back to environment configuration if settings table isn't populated.
  }
  return getStarterAiMonthlyLimit()
}

const syncPlans = async (db = prisma) => {
  const starterLimit = await resolveConfiguredStarterLimit(db)
  const catalog = getPlanCatalog(starterLimit)
  const plans = []

  for (const plan of catalog) {
    const saved = await db.subscriptionPlan.upsert({
      where: { code: plan.code },
      create: {
        code: plan.code,
        name: plan.name,
        description: plan.description,
        monthlyPriceUsdCents: plan.monthlyPriceUsdCents,
        billingInterval: plan.billingInterval,
        aiMonthlyLimit: plan.aiMonthlyLimit,
        benefits: plan.benefits,
        isRecommended: plan.isRecommended,
        isActive: true,
        sortOrder: plan.sortOrder
      },
      update: {
        name: plan.name,
        description: plan.description,
        monthlyPriceUsdCents: plan.monthlyPriceUsdCents,
        billingInterval: plan.billingInterval,
        aiMonthlyLimit: plan.aiMonthlyLimit,
        benefits: plan.benefits,
        isRecommended: plan.isRecommended,
        isActive: true,
        sortOrder: plan.sortOrder
      }
    })
    plans.push(saved)
  }

  return plans.sort((a, b) => a.sortOrder - b.sortOrder)
}

const serializePlan = (plan, currencyConfig = getCurrencyConfig()) => {
  const charge = calculateChargeForPlan(plan, currencyConfig)
  return {
    id: plan.id,
    code: plan.code,
    name: plan.name,
    description: plan.description,
    monthlyPriceUsdCents: plan.monthlyPriceUsdCents,
    monthlyPriceUsd: Number((plan.monthlyPriceUsdCents / 100).toFixed(2)),
    billingInterval: plan.billingInterval,
    aiMonthlyLimit: plan.aiMonthlyLimit,
    benefits: plan.benefits,
    isRecommended: plan.isRecommended,
    charge
  }
}

const getPublicPlans = async () => {
  const plans = await syncPlans()
  const currencyConfig = getCurrencyConfig()
  return {
    currencyConfig: {
      valid: currencyConfig.valid,
      currency: currencyConfig.currency,
      exchangeRate: currencyConfig.exchangeRate,
      error: currencyConfig.error
    },
    plans: plans.map(plan => serializePlan(plan, currencyConfig))
  }
}

const expireStaleSubscriptions = async (userId, now = new Date(), db = prisma) => {
  await db.userSubscription.updateMany({
    where: {
      userId,
      status: 'ACTIVE',
      expiryDate: { lte: now }
    },
    data: {
      status: 'EXPIRED'
    }
  })
}

const getEffectiveSubscription = async (
  userId,
  { now = new Date(), db = prisma } = {}
) => {
  await expireStaleSubscriptions(userId, now, db)

  const active = await db.userSubscription.findFirst({
    where: {
      userId,
      status: 'ACTIVE',
      expiryDate: { gt: now }
    },
    orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }],
    include: { plan: true }
  })

  return active
}

const computeBillingCycleWindow = (subscription, now = new Date()) => {
  const baseStart = subscription.startDate
    ? new Date(subscription.startDate)
    : new Date(subscription.createdAt)
  const hardExpiry = subscription.expiryDate
    ? new Date(subscription.expiryDate)
    : addOneMonthUtc(baseStart)

  let periodStart = new Date(baseStart)
  let periodEnd = addOneMonthUtc(periodStart)

  while (now >= periodEnd && periodEnd < hardExpiry) {
    periodStart = new Date(periodEnd)
    periodEnd = addOneMonthUtc(periodStart)
  }

  if (periodEnd > hardExpiry) {
    periodEnd = new Date(hardExpiry)
  }

  return { periodStart, periodEnd }
}

const ensureCurrentAiUsage = async (
  subscription,
  { now = new Date(), db = prisma } = {}
) => {
  const { periodStart, periodEnd } = computeBillingCycleWindow(subscription, now)
  const starterLimit =
    subscription.planCode === 'STARTER'
      ? await resolveConfiguredStarterLimit(db)
      : subscription.plan?.aiMonthlyLimit ||
        getPlanCatalog().find(p => p.code === subscription.planCode)
          ?.aiMonthlyLimit ||
        200

  const questionLimit =
    subscription.planCode === 'STARTER'
      ? starterLimit
      : subscription.plan?.aiMonthlyLimit || starterLimit

  const usage = await db.aITutorUsagePeriod.upsert({
    where: {
      userId_subscriptionId_periodStart: {
        userId: subscription.userId,
        subscriptionId: subscription.id,
        periodStart
      }
    },
    create: {
      userId: subscription.userId,
      subscriptionId: subscription.id,
      planCode: subscription.planCode,
      periodStart,
      periodEnd,
      questionsUsed: 0,
      questionLimit
    },
    update: {
      periodEnd,
      questionLimit
    }
  })

  return usage
}

const serializeUsage = usage => {
  if (!usage) {
    return {
      hasAccess: false,
      questionsUsed: 0,
      questionLimit: 0,
      remainingQuestions: 0,
      periodStart: null,
      periodEnd: null,
      resetsAt: null
    }
  }
  const remainingQuestions = Math.max(0, usage.questionLimit - usage.questionsUsed)
  return {
    hasAccess: true,
    id: usage.id,
    planCode: usage.planCode,
    questionsUsed: usage.questionsUsed,
    questionLimit: usage.questionLimit,
    remainingQuestions,
    periodStart: usage.periodStart,
    periodEnd: usage.periodEnd,
    resetsAt: usage.periodEnd
  }
}

const getFinleyAiStatus = async (userId, { now = new Date(), db = prisma } = {}) => {
  const active = await getEffectiveSubscription(userId, { now, db })
  if (!active) {
    return {
      planCode: 'NONE',
      ...serializeUsage(null)
    }
  }
  const usage = await ensureCurrentAiUsage(active, { now, db })
  return {
    planCode: active.planCode,
    advancedAssistant: active.planCode === 'ADVANCED',
    ...serializeUsage(usage)
  }
}

const consumeAiQuestion = async (
  userId,
  { now = new Date(), db = prisma } = {}
) => {
  const active = await getEffectiveSubscription(userId, { now, db })
  if (!active) {
    throw new SubscriptionError(
      'An active Starter, Intermediate, or Advanced subscription is required to chat with Finley AI.',
      403,
      'SUBSCRIPTION_REQUIRED',
      { requiredPlan: 'STARTER' }
    )
  }

  const usage = await ensureCurrentAiUsage(active, { now, db })
  const updated = await db.aITutorUsagePeriod.updateMany({
    where: {
      id: usage.id,
      questionsUsed: { lt: usage.questionLimit }
    },
    data: {
      questionsUsed: { increment: 1 },
      lastQuestionAt: now
    }
  })

  const latest = await db.aITutorUsagePeriod.findUnique({
    where: { id: usage.id }
  })

  if (updated.count === 0) {
    throw new SubscriptionError(
      `You have reached your ${active.plan.name} monthly limit of ${latest.questionLimit} Finley AI questions. Upgrade your plan or wait until your billing reset on ${latest.periodEnd.toLocaleDateString()}.`,
      429,
      'AI_LIMIT_REACHED',
      {
        planCode: active.planCode,
        usage: serializeUsage(latest)
      }
    )
  }

  return {
    subscription: active,
    usage: serializeUsage(latest)
  }
}

const refundAiQuestion = async (usageId, db = prisma) => {
  if (!usageId) return
  await db.aITutorUsagePeriod.updateMany({
    where: { id: usageId, questionsUsed: { gt: 0 } },
    data: { questionsUsed: { decrement: 1 } }
  })
}

const getUserSubscriptionSummary = async (
  userId,
  { now = new Date(), db = prisma } = {}
) => {
  const plans = await syncPlans(db)
  const currencyConfig = getCurrencyConfig()
  const active = await getEffectiveSubscription(userId, { now, db })
  const latestSubscription =
    active ||
    (await db.userSubscription.findFirst({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }],
      include: { plan: true }
    }))

  const aiUsage = active
    ? serializeUsage(await ensureCurrentAiUsage(active, { now, db }))
    : serializeUsage(null)

  const payments = await db.subscriptionPayment.findMany({
    where: { userId },
    orderBy: [{ createdAt: 'desc' }],
    take: 25,
    include: {
      plan: { select: { code: true, name: true, monthlyPriceUsdCents: true } }
    }
  })

  return {
    activePlanCode: active ? active.planCode : 'NONE',
    tierRank: PLAN_TIER_RANK[active ? active.planCode : 'NONE'] || 0,
    hasActiveSubscription: Boolean(active),
    billingModeDisclosure:
      'Monthly billing via Paystack checkout. Subscriptions remain active for 1 month from activation; automatic recurring card debits are not enabled unless a Paystack plan code is configured.',
    subscription: latestSubscription
      ? {
          id: latestSubscription.id,
          planCode: latestSubscription.planCode,
          planName: latestSubscription.plan.name,
          monthlyPriceUsdCents: latestSubscription.plan.monthlyPriceUsdCents,
          monthlyPriceUsd: Number(
            (latestSubscription.plan.monthlyPriceUsdCents / 100).toFixed(2)
          ),
          status: latestSubscription.status,
          startDate: latestSubscription.startDate,
          expiryDate: latestSubscription.expiryDate,
          nextBillingDate: latestSubscription.nextBillingDate,
          cancelledAt: latestSubscription.cancelledAt,
          cancelAtPeriodEnd: latestSubscription.cancelAtPeriodEnd,
          renewalType: latestSubscription.renewalType,
          benefits: latestSubscription.plan.benefits,
          aiMonthlyLimit: latestSubscription.plan.aiMonthlyLimit,
          lastPaymentReference: latestSubscription.lastPaymentReference
        }
      : null,
    aiUsage,
    payments: payments.map(payment => ({
      id: payment.id,
      reference: payment.reference,
      planCode: payment.planCode,
      planName: payment.plan?.name || payment.planCode,
      status: payment.status,
      amountMinor: payment.amountMinor,
      amountMajor: Number((payment.amountMinor / 100).toFixed(2)),
      currency: payment.currency,
      usdPriceCents: payment.usdPriceCents,
      usdAmount: Number((payment.usdPriceCents / 100).toFixed(2)),
      channel: payment.channel,
      paidAt: payment.paidAt,
      gatewayResponse: payment.gatewayResponse,
      createdAt: payment.createdAt
    })),
    currencyConfig: {
      valid: currencyConfig.valid,
      currency: currencyConfig.currency,
      exchangeRate: currencyConfig.exchangeRate,
      error: currencyConfig.error
    },
    plans: plans.map(plan => serializePlan(plan, currencyConfig))
  }
}

const initializeCheckoutPayment = async (
  { user, planCode, callbackUrl },
  { paystackClient = paystack, db = prisma } = {}
) => {
  const normalizedCode = String(planCode || '')
    .trim()
    .toUpperCase()
  if (!['STARTER', 'INTERMEDIATE', 'ADVANCED'].includes(normalizedCode)) {
    throw new SubscriptionError(
      'Select a valid subscription plan (Starter, Intermediate, or Advanced).',
      400,
      'INVALID_PLAN'
    )
  }

  await syncPlans(db)
  const plan = await db.subscriptionPlan.findUnique({
    where: { code: normalizedCode }
  })
  if (!plan || !plan.isActive) {
    throw new SubscriptionError(
      'The selected subscription plan is currently unavailable.',
      404,
      'PLAN_NOT_FOUND'
    )
  }

  const currencyConfig = getCurrencyConfig()
  const charge = calculateChargeForPlan(plan, currencyConfig)
  if (!charge.valid) {
    throw new SubscriptionError(charge.error, 422, 'CURRENCY_CONFIG_ERROR')
  }

  const reference = generatePaymentReference(plan.code)

  const { subscription, payment } = await db.$transaction(async tx => {
    const createdSub = await tx.userSubscription.create({
      data: {
        userId: user.id,
        planId: plan.id,
        planCode: plan.code,
        status: 'PENDING',
        renewalType: 'MANUAL_MONTHLY',
        lastPaymentReference: reference
      }
    })

    const createdPayment = await tx.subscriptionPayment.create({
      data: {
        userId: user.id,
        subscriptionId: createdSub.id,
        planId: plan.id,
        planCode: plan.code,
        reference,
        status: 'PENDING',
        amountMinor: charge.amountMinor,
        currency: charge.currency,
        usdPriceCents: plan.monthlyPriceUsdCents,
        exchangeRateUsed: new Prisma.Decimal(String(charge.exchangeRate))
      }
    })

    return { subscription: createdSub, payment: createdPayment }
  })

  try {
    const initialized = await paystackClient.initializeTransaction({
      email: user.email,
      amountMinor: charge.amountMinor,
      currency: charge.currency,
      reference,
      callbackUrl,
      metadata: {
        userId: user.id,
        subscriptionId: subscription.id,
        planCode: plan.code,
        usdPriceCents: plan.monthlyPriceUsdCents,
        paymentCurrency: charge.currency
      }
    })

    await db.subscriptionPayment.update({
      where: { id: payment.id },
      data: {
        paystackAccessCode: initialized.accessCode,
        paystackAuthorizationUrl: initialized.authorizationUrl
      }
    })

    return {
      reference: initialized.reference,
      authorizationUrl: initialized.authorizationUrl,
      accessCode: initialized.accessCode,
      plan: serializePlan(plan, currencyConfig),
      charge
    }
  } catch (error) {
    await db.$transaction([
      db.subscriptionPayment.update({
        where: { id: payment.id },
        data: {
          status: 'FAILED',
          gatewayResponse: error.message
        }
      }),
      db.userSubscription.update({
        where: { id: subscription.id },
        data: { status: 'FAILED' }
      })
    ])
    throw error
  }
}

const verifyAndProcessPayment = async (
  { reference, userId = null, source = 'CALLBACK', rawPayload = null },
  { paystackClient = paystack, db = prisma, now = new Date() } = {}
) => {
  const cleanRef = String(reference || '').trim()
  if (!cleanRef) {
    throw new SubscriptionError(
      'Payment reference is required.',
      400,
      'MISSING_REFERENCE'
    )
  }

  const existingPayment = await db.subscriptionPayment.findUnique({
    where: { reference: cleanRef },
    include: { plan: true, subscription: true }
  })

  if (!existingPayment) {
    throw new SubscriptionError(
      'Payment record was not found for this reference.',
      404,
      'PAYMENT_NOT_FOUND'
    )
  }

  if (userId && existingPayment.userId !== userId) {
    throw new SubscriptionError(
      'You are not authorized to access this payment record.',
      403,
      'FORBIDDEN_PAYMENT_ACCESS'
    )
  }

  const verified = await paystackClient.verifyTransaction(cleanRef)
  const verifiedStatus = String(verified.status || '').toLowerCase()
  const verifiedCurrency = String(verified.currency || '').toUpperCase()
  const verifiedAmount = Number(verified.amount)

  const amountAndCurrencyMatch =
    verifiedStatus === 'success' &&
    verifiedCurrency === existingPayment.currency.toUpperCase() &&
    Number.isFinite(verifiedAmount) &&
    verifiedAmount >= existingPayment.amountMinor

  const result = await db.$transaction(async tx => {
    const payment = await tx.subscriptionPayment.findUnique({
      where: { id: existingPayment.id },
      include: { plan: true }
    })

    if (source === 'WEBHOOK') {
      await tx.subscriptionPayment.update({
        where: { id: payment.id },
        data: {
          webhookEventsCount: { increment: 1 },
          lastWebhookAt: now
        }
      })
    }

    if (payment.status === 'SUCCESS') {
      const currentSub = payment.subscriptionId
        ? await tx.userSubscription.findUnique({
            where: { id: payment.subscriptionId },
            include: { plan: true }
          })
        : null
      return {
        activated: true,
        alreadyProcessed: true,
        paymentStatus: 'SUCCESS',
        message: 'Payment already verified and subscription active.',
        subscription: currentSub
      }
    }

    if (amountAndCurrencyMatch) {
      const paidAt = verified.paid_at ? new Date(verified.paid_at) : now
      const startDate = now
      const expiryDate = addOneMonthUtc(startDate)

      await tx.subscriptionPayment.update({
        where: { id: payment.id },
        data: {
          status: 'SUCCESS',
          paystackTransactionId: verified.id ? String(verified.id) : null,
          channel: verified.channel || null,
          paidAt,
          gatewayResponse: verified.gateway_response || 'Successful',
          rawMetadata: rawPayload || verified
        }
      })

      await tx.userSubscription.updateMany({
        where: {
          userId: payment.userId,
          status: 'ACTIVE',
          id: { not: payment.subscriptionId || '' }
        },
        data: {
          status: 'EXPIRED'
        }
      })

      let activeSub
      if (payment.subscriptionId) {
        activeSub = await tx.userSubscription.update({
          where: { id: payment.subscriptionId },
          data: {
            status: 'ACTIVE',
            startDate,
            expiryDate,
            nextBillingDate: expiryDate,
            cancelledAt: null,
            cancelAtPeriodEnd: false,
            lastPaymentReference: cleanRef,
            paystackCustomerCode: verified.customer?.customer_code || null
          },
          include: { plan: true }
        })
      } else {
        activeSub = await tx.userSubscription.create({
          data: {
            userId: payment.userId,
            planId: payment.planId,
            planCode: payment.planCode,
            status: 'ACTIVE',
            startDate,
            expiryDate,
            nextBillingDate: expiryDate,
            renewalType: 'MANUAL_MONTHLY',
            lastPaymentReference: cleanRef,
            paystackCustomerCode: verified.customer?.customer_code || null
          },
          include: { plan: true }
        })
      }

      const starterLimit =
        activeSub.planCode === 'STARTER'
          ? await resolveConfiguredStarterLimit(tx)
          : payment.plan.aiMonthlyLimit

      await tx.aITutorUsagePeriod.upsert({
        where: {
          userId_subscriptionId_periodStart: {
            userId: payment.userId,
            subscriptionId: activeSub.id,
            periodStart: startDate
          }
        },
        create: {
          userId: payment.userId,
          subscriptionId: activeSub.id,
          planCode: activeSub.planCode,
          periodStart: startDate,
          periodEnd: expiryDate,
          questionsUsed: 0,
          questionLimit: starterLimit
        },
        update: {
          periodEnd: expiryDate,
          questionLimit: starterLimit
        }
      })

      return {
        activated: true,
        alreadyProcessed: false,
        paymentStatus: 'SUCCESS',
        message: `${payment.plan.name} subscription activated.`,
        subscription: activeSub
      }
    }

    const mappedPaymentStatus =
      verifiedStatus === 'abandoned' ? 'ABANDONED' : 'FAILED'
    const mismatchReason =
      verifiedStatus === 'success'
        ? `Amount or currency mismatch (expected ${existingPayment.amountMinor} ${existingPayment.currency}, received ${verifiedAmount} ${verifiedCurrency}).`
        : verified.gateway_response || `Payment status: ${verifiedStatus || 'failed'}`

    await tx.subscriptionPayment.update({
      where: { id: payment.id },
      data: {
        status: mappedPaymentStatus,
        paystackTransactionId: verified.id ? String(verified.id) : null,
        channel: verified.channel || null,
        gatewayResponse: mismatchReason,
        rawMetadata: rawPayload || verified
      }
    })

    if (payment.subscriptionId) {
      await tx.userSubscription.updateMany({
        where: { id: payment.subscriptionId, status: 'PENDING' },
        data: { status: 'FAILED' }
      })
    }

    return {
      activated: false,
      alreadyProcessed: false,
      paymentStatus: mappedPaymentStatus,
      message: mismatchReason,
      subscription: null
    }
  }, serializable)

  return result
}

const processPaystackWebhook = async (
  { rawBody, signature, payload },
  { paystackClient = paystack, db = prisma, now = new Date() } = {}
) => {
  const valid = paystackClient.verifyWebhookSignature(rawBody, signature)
  if (!valid) {
    throw new SubscriptionError(
      'Invalid Paystack webhook signature.',
      401,
      'INVALID_WEBHOOK_SIGNATURE'
    )
  }

  const eventType = String(payload?.event || '').trim()
  const data = payload?.data || {}
  const reference = data?.reference ? String(data.reference).trim() : null
  const eventKey = `${eventType}:${data?.id || 'no-id'}:${reference || 'no-ref'}`

  try {
    await db.paystackWebhookEvent.create({
      data: {
        eventKey,
        eventType: eventType || 'unknown',
        reference,
        payload: payload || {}
      }
    })
  } catch (error) {
    if (error.code === 'P2002') {
      return { received: true, duplicate: true, eventType, reference }
    }
    throw error
  }

  if (eventType === 'charge.success' && reference) {
    const verification = await verifyAndProcessPayment(
      { reference, source: 'WEBHOOK', rawPayload: payload },
      { paystackClient, db, now }
    )
    return {
      received: true,
      duplicate: false,
      eventType,
      reference,
      ...verification
    }
  }

  if (
    (eventType === 'charge.failed' || eventType === 'invoice.payment_failed') &&
    reference
  ) {
    const payment = await db.subscriptionPayment.findUnique({
      where: { reference }
    })
    if (payment && payment.status === 'PENDING') {
      await db.$transaction([
        db.subscriptionPayment.update({
          where: { id: payment.id },
          data: {
            status: 'FAILED',
            gatewayResponse: data.gateway_response || 'Payment failed',
            webhookEventsCount: { increment: 1 },
            lastWebhookAt: now,
            rawMetadata: payload
          }
        }),
        ...(payment.subscriptionId
          ? [
              db.userSubscription.updateMany({
                where: { id: payment.subscriptionId, status: 'PENDING' },
                data: { status: 'FAILED' }
              })
            ]
          : [])
      ])
    }
    return {
      received: true,
      duplicate: false,
      activated: false,
      eventType,
      reference
    }
  }

  return { received: true, duplicate: false, eventType, reference }
}

const cancelUserSubscription = async (
  userId,
  { now = new Date(), db = prisma } = {}
) => {
  const active = await getEffectiveSubscription(userId, { now, db })
  if (!active) {
    throw new SubscriptionError(
      'You do not have an active subscription to cancel.',
      404,
      'NO_ACTIVE_SUBSCRIPTION'
    )
  }

  const cancelled = await db.userSubscription.update({
    where: { id: active.id },
    data: {
      status: 'CANCELLED',
      cancelledAt: now,
      cancelAtPeriodEnd: true,
      nextBillingDate: null
    },
    include: { plan: true }
  })

  return cancelled
}

module.exports = {
  SubscriptionError,
  syncPlans,
  getPublicPlans,
  getEffectiveSubscription,
  ensureCurrentAiUsage,
  getFinleyAiStatus,
  consumeAiQuestion,
  refundAiQuestion,
  getUserSubscriptionSummary,
  initializeCheckoutPayment,
  verifyAndProcessPayment,
  processPaystackWebhook,
  cancelUserSubscription
}
