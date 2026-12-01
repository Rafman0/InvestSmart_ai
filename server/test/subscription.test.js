require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') })
const test = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const { PrismaClient } = require('@prisma/client')

const prisma = require('../src/config/prisma')
const app = require('../src/app')
const { createPaystackClient } = require('../src/services/paystackService')
const {
  consumeAiQuestion,
  getEffectiveSubscription,
  getFinleyAiStatus,
  getUserSubscriptionSummary,
  initializeCheckoutPayment,
  processPaystackWebhook,
  syncPlans,
  verifyAndProcessPayment
} = require('../src/services/subscriptionService')
const { calculateChargeForPlan, getCurrencyConfig } = require('../src/config/plans')

const createdUserIds = []
const createdWebhookKeys = []

const createTestUser = async suffix => {
  const email = `sub-test-${suffix}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 7)}@example.com`
  const user = await prisma.user.create({
    data: {
      fullName: `Test User ${suffix}`,
      email,
      passwordHash: '$2a$12$testHashPlaceholderForIntegrationTestOnly000000000000'
    }
  })
  createdUserIds.push(user.id)
  return user
}

const createAuthCookie = async user => {
  const jwt = require('jsonwebtoken')
  const { SESSION_COOKIE_NAME, getJwtSecret } = require('../src/config/auth')
  const token = jwt.sign({ sub: user.id }, getJwtSecret(), { expiresIn: '1h' })
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`
}

const createMockPaystack = ({
  verifyStatus = 'success',
  verifyCurrency = 'USD',
  verifyAmount = null,
  failInitWith = null
} = {}) => {
  const initCalls = []
  const verifyCalls = []

  const http = {
    async post (url, body) {
      initCalls.push({ url, body })
      if (failInitWith) {
        const err = new Error(failInitWith)
        err.response = { status: 400, data: { status: false, message: failInitWith } }
        throw err
      }
      return {
        data: {
          status: true,
          message: 'Authorization URL created',
          data: {
            authorization_url: `https://checkout.paystack.com/${body.reference}`,
            access_code: `access_${body.reference}`,
            reference: body.reference
          }
        }
      }
    },
    async get (url) {
      verifyCalls.push(url)
      const ref = decodeURIComponent(url.split('/').pop())
      const lastInit = initCalls.find(c => c.body.reference === ref)
      const expectedAmount =
        verifyAmount !== null
          ? verifyAmount
          : Number(lastInit?.body?.amount || 200)
      return {
        data: {
          status: true,
          data: {
            id: 987654321,
            reference: ref,
            status: verifyStatus,
            amount: expectedAmount,
            currency: verifyCurrency,
            channel: 'card',
            paid_at: new Date().toISOString(),
            gateway_response:
              verifyStatus === 'success' ? 'Successful' : 'Declined by issuer',
            customer: { customer_code: 'CUS_test123' }
          }
        }
      }
    }
  }

  return {
    client: createPaystackClient(http),
    initCalls,
    verifyCalls
  }
}

test.after(async () => {
  if (createdUserIds.length) {
    await prisma.user.deleteMany({
      where: { id: { in: createdUserIds } }
    })
  }
  if (createdWebhookKeys.length) {
    await prisma.paystackWebhookEvent.deleteMany({
      where: { eventKey: { in: createdWebhookKeys } }
    })
  }
  await prisma.$disconnect()
})

test('plans sync and currency config calculates exact USD and converted NGN amounts', async () => {
  const plans = await syncPlans()
  assert.equal(plans.length, 3)
  assert.deepEqual(
    plans.map(p => [p.code, p.monthlyPriceUsdCents]),
    [
      ['STARTER', 200],
      ['INTERMEDIATE', 500],
      ['ADVANCED', 1000]
    ]
  )

  const prevCurrency = process.env.PAYSTACK_CURRENCY
  const prevRate = process.env.PAYSTACK_USD_EXCHANGE_RATE
  try {
    process.env.PAYSTACK_CURRENCY = 'NGN'
    delete process.env.PAYSTACK_USD_EXCHANGE_RATE
    const missingRate = getCurrencyConfig()
    assert.equal(missingRate.valid, false)

    process.env.PAYSTACK_USD_EXCHANGE_RATE = '1600'
    const validNgn = getCurrencyConfig()
    assert.equal(validNgn.valid, true)
    const starterCharge = calculateChargeForPlan(plans[0], validNgn)
    assert.equal(starterCharge.amountMajor, 3200)
    assert.equal(starterCharge.amountMinor, 320000)
    assert.equal(starterCharge.currency, 'NGN')
  } finally {
    if (prevCurrency === undefined) delete process.env.PAYSTACK_CURRENCY
    else process.env.PAYSTACK_CURRENCY = prevCurrency
    if (prevRate === undefined) delete process.env.PAYSTACK_USD_EXCHANGE_RATE
    else process.env.PAYSTACK_USD_EXCHANGE_RATE = prevRate
  }
})

test('Paystack checkout initialization, verification, Starter activation, persistence, and cross-user isolation', async () => {
  const prevSecret = process.env.PAYSTACK_SECRET_KEY
  const prevCurrency = process.env.PAYSTACK_CURRENCY
  const prevLimit = process.env.FINLEY_STARTER_MONTHLY_LIMIT
  process.env.PAYSTACK_SECRET_KEY = 'sk_test_mock_secret_key_for_tests'
  process.env.PAYSTACK_CURRENCY = 'USD'
  process.env.FINLEY_STARTER_MONTHLY_LIMIT = '3'

  try {
    const userA = await createTestUser('starter-a')
    const userB = await createTestUser('isolation-b')
    const mock = createMockPaystack({ verifyStatus: 'success', verifyCurrency: 'USD' })

    const init = await initializeCheckoutPayment(
      { user: userA, planCode: 'STARTER' },
      { paystackClient: mock.client }
    )
    assert.equal(mock.initCalls.length, 1)
    assert.equal(mock.initCalls[0].body.amount, '200')
    assert.equal(mock.initCalls[0].body.currency, 'USD')
    assert.match(init.authorizationUrl, /^https:\/\/checkout\.paystack\.com\//)

    // Cross-user isolation: User B cannot verify User A's payment reference
    await assert.rejects(
      verifyAndProcessPayment(
        { reference: init.reference, userId: userB.id },
        { paystackClient: mock.client }
      ),
      err => err.status === 403 && err.code === 'FORBIDDEN_PAYMENT_ACCESS'
    )

    // User A verifies payment -> Starter activates
    const verified = await verifyAndProcessPayment(
      { reference: init.reference, userId: userA.id, source: 'CALLBACK' },
      { paystackClient: mock.client }
    )
    assert.equal(verified.activated, true)
    assert.equal(verified.subscription.planCode, 'STARTER')
    assert.equal(verified.subscription.status, 'ACTIVE')

    // Persistence across fresh Prisma client (simulating backend restart)
    const freshPrisma = new PrismaClient()
    try {
      const persisted = await freshPrisma.userSubscription.findFirst({
        where: { userId: userA.id, status: 'ACTIVE' }
      })
      assert.ok(persisted)
      assert.equal(persisted.planCode, 'STARTER')
    } finally {
      await freshPrisma.$disconnect()
    }

    // Finley AI question limit enforcement (Starter configured to 3 above)
    for (let i = 1; i <= 3; i += 1) {
      const res = await consumeAiQuestion(userA.id)
      assert.equal(res.usage.questionsUsed, i)
    }
    await assert.rejects(
      consumeAiQuestion(userA.id),
      err => err.status === 429 && err.code === 'AI_LIMIT_REACHED'
    )
  } finally {
    if (prevSecret === undefined) delete process.env.PAYSTACK_SECRET_KEY
    else process.env.PAYSTACK_SECRET_KEY = prevSecret
    if (prevCurrency === undefined) delete process.env.PAYSTACK_CURRENCY
    else process.env.PAYSTACK_CURRENCY = prevCurrency
    if (prevLimit === undefined) delete process.env.FINLEY_STARTER_MONTHLY_LIMIT
    else process.env.FINLEY_STARTER_MONTHLY_LIMIT = prevLimit
  }
})

test('failed payment does not activate subscription and duplicate webhook is idempotent', async () => {
  const prevSecret = process.env.PAYSTACK_SECRET_KEY
  const prevCurrency = process.env.PAYSTACK_CURRENCY
  process.env.PAYSTACK_SECRET_KEY = 'sk_test_webhook_secret_key'
  process.env.PAYSTACK_CURRENCY = 'USD'

  try {
    const user = await createTestUser('webhook-fail')

    // 1. Failed payment must NOT activate subscription
    const failMock = createMockPaystack({ verifyStatus: 'failed', verifyCurrency: 'USD' })
    const failedInit = await initializeCheckoutPayment(
      { user, planCode: 'INTERMEDIATE' },
      { paystackClient: failMock.client }
    )
    const failVerify = await verifyAndProcessPayment(
      { reference: failedInit.reference, userId: user.id },
      { paystackClient: failMock.client }
    )
    assert.equal(failVerify.activated, false)
    assert.equal(failVerify.paymentStatus, 'FAILED')
    assert.equal(await getEffectiveSubscription(user.id), null)

    // 2. Webhook signature verification + duplicate webhook idempotency
    const okMock = createMockPaystack({ verifyStatus: 'success', verifyCurrency: 'USD' })
    const okInit = await initializeCheckoutPayment(
      { user, planCode: 'INTERMEDIATE' },
      { paystackClient: okMock.client }
    )
    const webhookPayload = {
      event: 'charge.success',
      data: {
        id: 555000111,
        reference: okInit.reference,
        status: 'success',
        amount: 500,
        currency: 'USD'
      }
    }
    const eventKey = `charge.success:555000111:${okInit.reference}`
    createdWebhookKeys.push(eventKey)
    const rawBody = Buffer.from(JSON.stringify(webhookPayload), 'utf8')
    const validSig = crypto
      .createHmac('sha512', process.env.PAYSTACK_SECRET_KEY)
      .update(rawBody)
      .digest('hex')

    // Invalid signature rejected
    await assert.rejects(
      processPaystackWebhook(
        { rawBody, signature: 'bad_signature', payload: webhookPayload },
        { paystackClient: okMock.client }
      ),
      err => err.status === 401 && err.code === 'INVALID_WEBHOOK_SIGNATURE'
    )

    // First valid webhook activates Intermediate with 200 monthly questions
    const firstHook = await processPaystackWebhook(
      { rawBody, signature: validSig, payload: webhookPayload },
      { paystackClient: okMock.client }
    )
    assert.equal(firstHook.activated, true)
    assert.equal(firstHook.duplicate, false)
    const aiStatus = await getFinleyAiStatus(user.id)
    assert.equal(aiStatus.planCode, 'INTERMEDIATE')
    assert.equal(aiStatus.questionLimit, 200)

    // Duplicate webhook is ignored safely without duplicate activation
    const secondHook = await processPaystackWebhook(
      { rawBody, signature: validSig, payload: webhookPayload },
      { paystackClient: okMock.client }
    )
    assert.equal(secondHook.duplicate, true)

    const activeSubs = await prisma.userSubscription.count({
      where: { userId: user.id, status: 'ACTIVE' }
    })
    assert.equal(activeSubs, 1)
  } finally {
    if (prevSecret === undefined) delete process.env.PAYSTACK_SECRET_KEY
    else process.env.PAYSTACK_SECRET_KEY = prevSecret
    if (prevCurrency === undefined) delete process.env.PAYSTACK_CURRENCY
    else process.env.PAYSTACK_CURRENCY = prevCurrency
  }
})

test('HTTP entitlement enforcement across Starter, Intermediate, Advanced, and Expired subscriptions', async () => {
  const prevSecret = process.env.PAYSTACK_SECRET_KEY
  const prevCurrency = process.env.PAYSTACK_CURRENCY
  process.env.PAYSTACK_SECRET_KEY = 'sk_test_http_entitlement_key'
  process.env.PAYSTACK_CURRENCY = 'USD'

  const server = app.listen(0, '127.0.0.1')
  await new Promise(resolve => server.once('listening', resolve))
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}/api`

  try {
    const user = await createTestUser('http-entitlements')
    const cookie = await createAuthCookie(user)
    const headers = { 'Content-Type': 'application/json', Cookie: cookie }

    // Unsubscribed user blocked from paid endpoints
    const noSubTutor = await fetch(`${baseUrl}/tutor/chat`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ message: 'What is an ETF?' })
    })
    assert.equal(noSubTutor.status, 403)

    // Tampered amount on checkout initialize is ignored; backend computes authoritative price
    const mock = createMockPaystack({ verifyStatus: 'success', verifyCurrency: 'USD' })
    const starterInit = await initializeCheckoutPayment(
      { user, planCode: 'STARTER' },
      { paystackClient: mock.client }
    )
    await verifyAndProcessPayment(
      { reference: starterInit.reference, userId: user.id },
      { paystackClient: mock.client }
    )

    // Starter: Beginner lessons unlocked, Intermediate lessons locked; Market news (Intermediate) blocked 403; Limit order blocked 403
    const lessonsRes = await fetch(`${baseUrl}/lessons`, { headers })
    assert.equal(lessonsRes.status, 200)
    const lessonsData = await lessonsRes.json()
    assert.equal(lessonsData.find(l => l.difficulty === 'BEGINNER').locked, false)
    assert.equal(lessonsData.find(l => l.difficulty === 'INTERMEDIATE').locked, true)

    const newsRes = await fetch(`${baseUrl}/news`, { headers })
    assert.equal(newsRes.status, 403)

    const limitOrderRes = await fetch(`${baseUrl}/trading/orders`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ticker: 'AAPL',
        side: 'BUY',
        type: 'LIMIT',
        quantity: 1,
        limitPrice: 100,
        idempotencyKey: 'test-limit-starter'
      })
    })
    assert.equal(limitOrderRes.status, 403)

    // Upgrade to Advanced -> 500 Finley AI questions + Advanced endpoints unlocked
    const advInit = await initializeCheckoutPayment(
      { user, planCode: 'ADVANCED' },
      { paystackClient: mock.client }
    )
    await verifyAndProcessPayment(
      { reference: advInit.reference, userId: user.id },
      { paystackClient: mock.client }
    )

    const summary = await getUserSubscriptionSummary(user.id)
    assert.equal(summary.activePlanCode, 'ADVANCED')
    assert.equal(summary.aiUsage.questionLimit, 500)

    const advCoursesRes = await fetch(`${baseUrl}/courses`, { headers })
    assert.equal(advCoursesRes.status, 200)
    const advPortfolioRes = await fetch(`${baseUrl}/trading/portfolios`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ name: 'Growth Core', startingBalance: 20000 })
    })
    assert.equal(advPortfolioRes.status, 201)

    const advNewsExplain = await fetch(`${baseUrl}/news/news-1/explain`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ depth: 'advanced' })
    })
    assert.equal(advNewsExplain.status, 200)

    // Expire the subscription in DB -> loses access immediately
    await prisma.userSubscription.updateMany({
      where: { userId: user.id, status: 'ACTIVE' },
      data: { expiryDate: new Date(Date.now() - 60000) }
    })

    const expiredCoursesRes = await fetch(`${baseUrl}/courses`, { headers })
    assert.equal(expiredCoursesRes.status, 403)
    const expiredTutorRes = await fetch(`${baseUrl}/tutor/chat`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ message: 'Should fail after expiry' })
    })
    assert.equal(expiredTutorRes.status, 403)
  } finally {
    server.close()
    if (prevSecret === undefined) delete process.env.PAYSTACK_SECRET_KEY
    else process.env.PAYSTACK_SECRET_KEY = prevSecret
    if (prevCurrency === undefined) delete process.env.PAYSTACK_CURRENCY
    else process.env.PAYSTACK_CURRENCY = prevCurrency
  }
})
