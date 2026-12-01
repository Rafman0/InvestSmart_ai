const express = require('express')
const { authMiddleware } = require('../middleware/auth')
const { PaystackError } = require('../services/paystackService')
const {
  SubscriptionError,
  cancelUserSubscription,
  getPublicPlans,
  getUserSubscriptionSummary,
  initializeCheckoutPayment,
  processPaystackWebhook,
  verifyAndProcessPayment
} = require('../services/subscriptionService')

const router = express.Router()

const handle = handler => async (req, res, next) => {
  try {
    await handler(req, res, next)
  } catch (error) {
    if (error instanceof SubscriptionError || error instanceof PaystackError) {
      return res.status(error.status).json({
        message: error.message,
        code: error.code,
        details: error.details || undefined
      })
    }
    return next(error)
  }
}

router.get(
  '/plans',
  handle(async (_req, res) => {
    res.json(await getPublicPlans())
  })
)

router.get(
  '/subscriptions/me',
  authMiddleware,
  handle(async (req, res) => {
    res.json(await getUserSubscriptionSummary(req.user.id))
  })
)

router.post(
  '/subscriptions/cancel',
  authMiddleware,
  handle(async (req, res) => {
    await cancelUserSubscription(req.user.id)
    res.json(await getUserSubscriptionSummary(req.user.id))
  })
)

router.get(
  '/payments/history',
  authMiddleware,
  handle(async (req, res) => {
    const summary = await getUserSubscriptionSummary(req.user.id)
    res.json({ payments: summary.payments })
  })
)

router.post(
  '/payments/initialize',
  authMiddleware,
  handle(async (req, res) => {
    const { planCode } = req.body || {}
    const clientBase = (process.env.CLIENT_URL || 'http://localhost:5173')
      .split(',')[0]
      .trim()
      .replace(/\/$/, '')

    let callbackUrl = process.env.PAYSTACK_CALLBACK_URL || ''
    if (!callbackUrl) {
      const origin = req.headers.origin
        ? String(req.headers.origin).replace(/\/$/, '')
        : clientBase
      callbackUrl = `${origin}/checkout/callback`
    }

    const result = await initializeCheckoutPayment({
      user: req.user,
      planCode,
      callbackUrl
    })

    res.status(201).json(result)
  })
)

router.get(
  '/payments/verify',
  authMiddleware,
  handle(async (req, res) => {
    const reference = String(req.query.reference || req.query.trxref || '').trim()
    const verification = await verifyAndProcessPayment({
      reference,
      userId: req.user.id,
      source: 'CALLBACK'
    })
    const summary = await getUserSubscriptionSummary(req.user.id)
    res.json({
      ...verification,
      subscriptionSummary: summary
    })
  })
)

router.post(
  '/payments/webhook',
  handle(async (req, res) => {
    const signature = req.headers['x-paystack-signature']
    const result = await processPaystackWebhook({
      rawBody: req.rawBody,
      signature,
      payload: req.body
    })
    res.status(200).json(result)
  })
)

module.exports = router
