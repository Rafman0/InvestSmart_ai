const express = require('express')
const { authMiddleware } = require('../middleware/auth')
const { requirePlan } = require('../middleware/entitlements')
const market = require('../services/marketSimulation')
const trading = require('../services/tradingService')
const premium = require('../services/premiumService')

const router = express.Router()

const handle = handler => async (req, res) => {
  try {
    await handler(req, res)
  } catch (error) {
    if (error instanceof trading.TradingError) {
      return res.status(error.status).json({ message: error.message })
    }
    if (error.status && error.status < 500) {
      return res.status(error.status).json({ message: error.message })
    }

    console.error('Virtual trading request failed:', error)
    return res.status(503).json({
      message:
        'Virtual trading storage is unavailable. Check the PostgreSQL connection and apply the Prisma migrations.'
    })
  }
}

router.get('/assets', handle(async (req, res) => {
  res.json({ dataMode: 'DEMO_SIMULATION', assets: await market.getAssets() })
}))

router.get('/assets/:ticker/candles', handle(async (req, res) => {
  const candles = await market.getCandles(
    req.params.ticker,
    String(req.query.timeframe || '1D')
  )
  if (!candles) {
    return res.status(400).json({ message: 'Unknown asset or chart timeframe.' })
  }
  return res.json(candles)
}))

router.get('/assets/:ticker/order-book', handle(async (req, res) => {
  const orderBook = await market.getOrderBook(req.params.ticker)
  if (!orderBook) {
    return res.status(404).json({ message: 'Asset was not found.' })
  }
  return res.json(orderBook)
}))

router.get('/assets/:ticker', handle(async (req, res) => {
  const asset = await market.getAsset(req.params.ticker)
  if (!asset) return res.status(404).json({ message: 'Asset was not found.' })
  return res.json(asset)
}))

router.get('/account', authMiddleware, requirePlan('STARTER'), handle(async (req, res) => {
  res.json(await trading.getAccount(req.authenticatedUser))
}))

router.get('/terminal', authMiddleware, requirePlan('STARTER'), handle(async (req, res) => {
  const data = await trading.getTerminal(req.authenticatedUser)
  res.json({
    ...data,
    entitlements: {
      planCode: req.activePlanCode,
      limitOrders: req.activeTierRank >= 2,
      advancedReports: req.activeTierRank >= 3,
      multiplePortfolios: req.activeTierRank >= 3
    }
  })
}))

router.get('/positions', authMiddleware, requirePlan('STARTER'), handle(async (req, res) => {
  res.json({ positions: await trading.getPositions(req.authenticatedUser) })
}))

router.get('/orders/open', authMiddleware, requirePlan('STARTER'), handle(async (req, res) => {
  res.json({ orders: await trading.getOrders(req.authenticatedUser) })
}))

router.get('/history/orders', authMiddleware, requirePlan('STARTER'), handle(async (req, res) => {
  res.json({ orders: await trading.getOrderHistory(req.authenticatedUser) })
}))

router.get('/history/trades', authMiddleware, requirePlan('STARTER'), handle(async (req, res) => {
  res.json({ trades: await trading.getTradeHistory(req.authenticatedUser) })
}))

router.get('/portfolio', authMiddleware, requirePlan('STARTER'), handle(async (req, res) => {
  res.json(await trading.getPortfolio(req.authenticatedUser))
}))

router.post(
  '/orders',
  authMiddleware,
  requirePlan('STARTER'),
  (req, res, next) => {
    const orderType = String(req.body?.type || 'MARKET').toUpperCase()
    if (orderType === 'LIMIT' && req.activeTierRank < 2) {
      return res.status(403).json({
        code: 'PLAN_UPGRADE_REQUIRED',
        requiredPlan: 'INTERMEDIATE',
        currentPlan: req.activePlanCode,
        message: 'Limit orders require an Intermediate or Advanced subscription.'
      })
    }
    return next()
  },
  handle(async (req, res) => {
    const result = await trading.createOrder(req.authenticatedUser, req.body)
    res.status(result.duplicate ? 200 : 201).json(result)
  })
)

router.delete('/orders/:orderId', authMiddleware, requirePlan('STARTER'), handle(async (req, res) => {
  res.json({ order: await trading.cancelOrder(req.authenticatedUser, req.params.orderId) })
}))

router.get('/portfolios', authMiddleware, requirePlan('ADVANCED'), handle(async (req, res) => {
  res.json({ portfolios: await premium.getVirtualPortfolios(req.user.id) })
}))

router.post('/portfolios', authMiddleware, requirePlan('ADVANCED'), handle(async (req, res) => {
  const created = await premium.createVirtualPortfolio(req.user.id, req.body || {})
  res.status(201).json({ portfolio: created })
}))

router.post('/portfolios/:portfolioId/orders', authMiddleware, requirePlan('ADVANCED'), handle(async (req, res) => {
  const trade = await premium.tradeVirtualPortfolio(req.user.id, req.params.portfolioId, req.body || {})
  res.status(201).json({ trade })
}))

router.get('/reports/advanced', authMiddleware, requirePlan('ADVANCED'), handle(async (req, res) => {
  res.json(await premium.getAdvancedTradingReport(req.user.id))
}))

module.exports = router
