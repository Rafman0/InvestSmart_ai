require('dotenv').config()
const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const rateLimit = require('express-rate-limit')
const morgan = require('morgan')
const crypto = require('crypto')
const jwt = require('jsonwebtoken')
const prisma = require('./config/prisma')
const {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  getJwtSecret,
  sessionCookieOptions
} = require('./config/auth')
const { authMiddleware } = require('./middleware/auth')
const { attachEntitlement, requirePlan } = require('./middleware/entitlements')
const {
  getUserDashboard,
  getLessons,
  markLessonComplete,
  getQuizzes,
  submitQuiz,
  getNews,
  getArticles,
  getAdminStats,
  marketAssets
} = require('./services/dataStore')
const {
  AuthError,
  authenticateUser,
  createUser,
  publicUser
} = require('./services/authService')
const { getTutorResponse, explainMarketNews } = require('./services/aiService')
const {
  SubscriptionError,
  consumeAiQuestion,
  getFinleyAiStatus,
  getUserSubscriptionSummary,
  refundAiQuestion
} = require('./services/subscriptionService')
const { PaystackError } = require('./services/paystackService')
const premium = require('./services/premiumService')
const marketData = require('./services/marketData')
const tradingService = require('./services/tradingService')
const tradingRouter = require('./routes/trading')
const subscriptionsRouter = require('./routes/subscriptions')

const app = express()
const configuredOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map(o => o.trim().replace(/\/$/, ''))

const defaultAllowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:3000',
  'http://127.0.0.1:3000'
]

const isPrivateNetworkHost = (hostname) => {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(hostname)
  if (!match) return false
  const octets = match.slice(1).map(Number)
  if (octets.some(octet => octet < 0 || octet > 255)) return false
  const [a, b] = octets
  return (
    a === 10 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  )
}

const isAllowedOrigin = (origin) => {
  if (!origin) return true
  const cleanOrigin = origin.replace(/\/$/, '')
  if (configuredOrigins.includes(cleanOrigin) || defaultAllowedOrigins.includes(cleanOrigin)) {
    return true
  }
  if (process.env.NODE_ENV !== 'production') {
    try {
      const url = new URL(cleanOrigin)
      const hostname = url.hostname
      if (
        hostname === 'localhost' ||
        hostname === '127.0.0.1' ||
        hostname === '[::1]' ||
        hostname === '::1' ||
        isPrivateNetworkHost(hostname)
      ) {
        return true
      }
    } catch {
      return false
    }
  }
  return false
}

getJwtSecret()

const asyncRoute = handler => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next)

app.use(helmet())
app.use(
  cors({
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) {
        callback(null, true)
      } else {
        callback(new Error('Not allowed by CORS'))
      }
    },
    credentials: true
  })
)
app.use((req, res, next) => {
  if (req.path === '/api/payments/webhook') {
    return next()
  }
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)
  if (isMutation && req.headers.origin && !isAllowedOrigin(req.headers.origin)) {
    return res.status(403).json({ message: 'Request origin is not allowed.' })
  }
  return next()
})
app.use(
  express.json({
    limit: '1mb',
    verify: (req, _res, buf) => {
      req.rawBody = buf
    }
  })
)
app.use(morgan('dev'))
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  skip: req =>
    req.path === '/api/payments/webhook' ||
    (req.method === 'GET' &&
      (req.path === '/api/trading/assets' ||
        req.path.startsWith('/api/trading/assets/')))
}))
app.use('/api/trading/assets', rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600
}))
app.use('/api', subscriptionsRouter)
app.use('/api/trading', tradingRouter)

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    app: 'InvestSmart AI API',
    timestamp: new Date().toISOString()
  })
})

const setSessionCookie = (res, user) => {
  const token = jwt.sign(
    { sub: user.id },
    getJwtSecret(),
    { expiresIn: SESSION_TTL_SECONDS }
  )
  res.cookie(SESSION_COOKIE_NAME, token, sessionCookieOptions())
}

app.post('/api/auth/register', asyncRoute(async (req, res) => {
  const { fullName, email, password, passwordConfirmation } = req.body || {}
  if (
    typeof fullName !== 'string' ||
    !fullName.trim() ||
    typeof email !== 'string' ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    typeof password !== 'string'
  ) {
    return res.status(400).json({
      message: 'Enter your full name, a valid email address, and password.'
    })
  }
  if (fullName.trim().length > 100 || email.trim().length > 254) {
    return res.status(400).json({ message: 'Registration details are too long.' })
  }
  if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({
      message: 'Password must be between 8 and 72 bytes.'
    })
  }
  if (password !== passwordConfirmation) {
    return res.status(400).json({ message: 'Passwords do not match.' })
  }

  try {
    const user = await createUser({ fullName, email, password })
    setSessionCookie(res, user)
    return res.status(201).json({ user: publicUser(user) })
  } catch (error) {
    if (error instanceof AuthError) {
      return res.status(error.status).json({ message: error.message })
    }
    throw error
  }
}))

app.post('/api/auth/login', asyncRoute(async (req, res) => {
  const { email, password } = req.body || {}
  if (
    typeof email !== 'string' ||
    typeof password !== 'string' ||
    !email.trim() ||
    !password
  ) {
    return res.status(400).json({ message: 'Email and password are required.' })
  }

  try {
    const user = await authenticateUser(email, password)
    setSessionCookie(res, user)
    return res.json({ user: publicUser(user) })
  } catch (error) {
    if (error instanceof AuthError) {
      return res.status(error.status).json({ message: error.message })
    }
    throw error
  }
}))

app.post('/api/auth/logout', (req, res) => {
  const cookieOptions = sessionCookieOptions()
  delete cookieOptions.maxAge
  res.clearCookie(SESSION_COOKIE_NAME, cookieOptions)
  return res.json({ success: true })
})

app.get('/api/auth/me', authMiddleware, asyncRoute(async (req, res) => {
  const subscriptionSummary = await getUserSubscriptionSummary(req.user.id)
  res.json({ user: req.user, subscriptionSummary })
}))

app.get('/api/dashboard', authMiddleware, attachEntitlement, asyncRoute(async (req, res) => {
  const [dashboard, subscriptionSummary] = await Promise.all([
    getUserDashboard(req.authenticatedUser, req.activePlanCode),
    getUserSubscriptionSummary(req.user.id)
  ])
  res.json({ ...dashboard, subscriptionSummary })
}))

app.get('/api/lessons', authMiddleware, requirePlan('STARTER'), asyncRoute(async (req, res) => {
  res.json(await getLessons(req.user.id, req.activePlanCode))
}))

app.post(
  '/api/lessons/:lessonId/complete',
  authMiddleware,
  requirePlan('STARTER'),
  asyncRoute(async (req, res) => {
    try {
      const progress = await markLessonComplete(
        req.user.id,
        req.params.lessonId,
        req.activePlanCode
      )
      if (!progress) return res.status(404).json({ message: 'Lesson not found.' })
      return res.json({ success: true, progress })
    } catch (error) {
      if (error.status === 403) {
        return res.status(403).json({
          code: error.code || 'PLAN_UPGRADE_REQUIRED',
          requiredPlan: error.requiredPlan || 'INTERMEDIATE',
          message: error.message
        })
      }
      throw error
    }
  })
)

app.get('/api/quizzes', authMiddleware, requirePlan('STARTER'), asyncRoute(async (req, res) => {
  res.json(await getQuizzes())
}))

app.post(
  '/api/quizzes/:quizId/submit',
  authMiddleware,
  requirePlan('STARTER'),
  asyncRoute(async (req, res) => {
    const result = await submitQuiz(req.user.id, req.body || {})
    res.json(result)
  })
)

app.get('/api/quizzes/reports', authMiddleware, requirePlan('INTERMEDIATE'), asyncRoute(async (req, res) => {
  res.json(await premium.getDetailedQuizReports(req.user.id))
}))

app.get('/api/news', authMiddleware, requirePlan('INTERMEDIATE'), (req, res) => {
  res.json(getNews())
})

app.post('/api/news/:newsId/explain', authMiddleware, requirePlan('INTERMEDIATE'), asyncRoute(async (req, res) => {
  const depth = String(req.body?.depth || 'intermediate').toLowerCase()
  if (depth === 'advanced' && req.activeTierRank < 3) {
    return res.status(403).json({
      code: 'PLAN_UPGRADE_REQUIRED',
      requiredPlan: 'ADVANCED',
      currentPlan: req.activePlanCode,
      message: 'Advanced market analysis explanations require the Advanced plan.'
    })
  }

  const newsItem = getNews().find(item => item.id === req.params.newsId)
  if (!newsItem) {
    return res.status(404).json({ message: 'News item not found.' })
  }
  const explanation = await explainMarketNews(newsItem, {
    advanced: depth === 'advanced' && req.activeTierRank >= 3
  })
  return res.json(explanation)
}))

app.get('/api/articles', authMiddleware, requirePlan('STARTER'), (req, res) => {
  res.json(getArticles())
})

app.get('/api/simulator', authMiddleware, requirePlan('STARTER'), asyncRoute(async (req, res) => {
  const account = await tradingService.getAccount(req.authenticatedUser)
  res.json({
    wallet: {
      startingBalance: account.startingBalance,
      currentBalance: account.availableCash
    },
    assets: marketAssets,
    holdings: account.positions.map(position => ({
      ticker: position.asset.ticker,
      quantity: position.quantity,
      avgCost: position.averageEntryPrice
    }))
  })
}))

app.post('/api/simulator/trade', authMiddleware, requirePlan('STARTER'), asyncRoute(async (req, res) => {
  try {
    const trade = req.body || {}
    if (
      !['BUY', 'SELL'].includes(trade.type) ||
      typeof trade.ticker !== 'string' ||
      typeof trade.quantity !== 'number' ||
      !Number.isFinite(trade.quantity) ||
      trade.quantity <= 0
    ) {
      return res
        .status(400)
        .json({ message: 'Ticker, quantity, and trade type are required.' })
    }
    await tradingService.createOrder(req.authenticatedUser, {
      ticker: trade.ticker.toUpperCase(),
      side: trade.type,
      type: 'MARKET',
      quantity: trade.quantity,
      idempotencyKey: `legacy-${crypto.randomBytes(16).toString('hex')}`
    })
    const account = await tradingService.getAccount(req.authenticatedUser)
    return res.json({ success: true, balance: account.availableCash })
  } catch (error) {
    if (error instanceof tradingService.TradingError) {
      return res.status(error.status).json({ message: error.message })
    }
    throw error
  }
}))

app.get('/api/watchlist', authMiddleware, asyncRoute(async (req, res) => {
  const bookmarks = await prisma.bookmark.findMany({
    where: { userId: req.user.id, type: 'WATCHLIST' },
    orderBy: { createdAt: 'asc' },
    select: { targetId: true }
  })
  res.json({ tickers: bookmarks.map(bookmark => bookmark.targetId) })
}))

app.post('/api/watchlist', authMiddleware, asyncRoute(async (req, res) => {
  const { tickers } = req.body || {}
  const availableTickers = new Set(
    marketData.getAssets().map(asset => asset.ticker)
  )
  if (
    !Array.isArray(tickers) ||
    tickers.length > availableTickers.size ||
    tickers.some(
      ticker =>
        typeof ticker !== 'string' ||
        !availableTickers.has(ticker.toUpperCase())
    )
  ) {
    return res.status(400).json({ message: 'Select valid market tickers.' })
  }

  const normalizedTickers = [...new Set(tickers.map(ticker => ticker.toUpperCase()))]
  await prisma.$transaction(
    normalizedTickers.map(targetId =>
      prisma.bookmark.upsert({
        where: {
          userId_type_targetId: {
            userId: req.user.id,
            type: 'WATCHLIST',
            targetId
          }
        },
        create: {
          userId: req.user.id,
          type: 'WATCHLIST',
          targetId
        },
        update: {}
      })
    )
  )

  const bookmarks = await prisma.bookmark.findMany({
    where: { userId: req.user.id, type: 'WATCHLIST' },
    orderBy: { createdAt: 'asc' },
    select: { targetId: true }
  })
  return res.json({ tickers: bookmarks.map(bookmark => bookmark.targetId) })
}))

app.delete(
  '/api/watchlist/:ticker',
  authMiddleware,
  asyncRoute(async (req, res) => {
    await prisma.bookmark.deleteMany({
      where: {
        userId: req.user.id,
        type: 'WATCHLIST',
        targetId: req.params.ticker.toUpperCase()
      }
    })
    return res.json({ success: true })
  })
)

app.get('/api/admin/stats', authMiddleware, asyncRoute(async (req, res) => {
  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({ message: 'Admin access required.' })
  }
  return res.json(await getAdminStats())
}))

app.get('/api/tutor/status', authMiddleware, asyncRoute(async (req, res) => {
  res.json(await getFinleyAiStatus(req.user.id))
}))

app.post('/api/tutor/chat', authMiddleware, requirePlan('STARTER'), async (req, res) => {
  const { message, mode } = req.body || {}
  if (typeof message !== 'string' || !message.trim()) {
    return res
      .status(400)
      .json({ message: 'Please enter a question to continue.' })
  }

  const wantsAdvanced = String(mode || '').toLowerCase() === 'advanced'
  if (wantsAdvanced && req.activeTierRank < 3) {
    return res.status(403).json({
      code: 'PLAN_UPGRADE_REQUIRED',
      requiredPlan: 'ADVANCED',
      currentPlan: req.activePlanCode,
      message: 'The Advanced Finley AI financial learning assistant requires the Advanced plan.'
    })
  }

  let consumedUsage = null
  try {
    const consumed = await consumeAiQuestion(req.user.id)
    consumedUsage = consumed.usage
    const response = await getTutorResponse(message.trim(), {
      advanced: wantsAdvanced
    })
    return res.json({
      ...response,
      usage: consumed.usage
    })
  } catch (error) {
    if (error instanceof SubscriptionError) {
      return res.status(error.status).json({
        message: error.message,
        code: error.code,
        details: error.details
      })
    }
    if (consumedUsage?.id) {
      await refundAiQuestion(consumedUsage.id).catch(() => {})
    }
    return res
      .status(500)
      .json({ message: 'Unable to generate educational guidance right now.' })
  }
})

app.get('/api/learning-paths', authMiddleware, requirePlan('INTERMEDIATE'), asyncRoute(async (req, res) => {
  res.json(await premium.getPersonalisedLearningPath(req.user.id))
}))

app.get('/api/glossary', authMiddleware, requirePlan('INTERMEDIATE'), (req, res) => {
  res.json({ terms: premium.getTerminologyLibrary(req.query.q) })
})

app.get('/api/challenges/monthly', authMiddleware, requirePlan('INTERMEDIATE'), (req, res) => {
  res.json({ tier: 'monthly', questions: premium.getChallengeQuestions('monthly') })
})

app.post('/api/challenges/monthly/submit', authMiddleware, requirePlan('INTERMEDIATE'), (req, res) => {
  res.json(premium.gradeChallenge('monthly', req.body?.answers || {}))
})

app.get('/api/courses', authMiddleware, requirePlan('ADVANCED'), (req, res) => {
  res.json({ courses: premium.getSpecialisedCourses() })
})

app.get('/api/materials', authMiddleware, requirePlan('ADVANCED'), (req, res) => {
  res.json({ materials: premium.getDownloadableMaterials() })
})

app.get('/api/materials/:materialId/download', authMiddleware, requirePlan('ADVANCED'), (req, res) => {
  const material = premium.getMaterialById(req.params.materialId)
  if (!material) return res.status(404).json({ message: 'Material not found.' })
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="${material.filename}"`)
  return res.send(material.content)
})

app.get('/api/challenges/exclusive', authMiddleware, requirePlan('ADVANCED'), (req, res) => {
  res.json({ tier: 'exclusive', questions: premium.getChallengeQuestions('exclusive') })
})

app.post('/api/challenges/exclusive/submit', authMiddleware, requirePlan('ADVANCED'), (req, res) => {
  res.json(premium.gradeChallenge('exclusive', req.body?.answers || {}))
})

app.get('/api/support/tickets', authMiddleware, requirePlan('ADVANCED'), asyncRoute(async (req, res) => {
  res.json({ tickets: await premium.getSupportTickets(req.user.id) })
}))

app.post('/api/support/tickets', authMiddleware, requirePlan('ADVANCED'), asyncRoute(async (req, res) => {
  try {
    const ticket = await premium.createSupportTicket(req.user.id, req.body || {})
    return res.status(201).json({ ticket })
  } catch (error) {
    if (error.status === 400) {
      return res.status(400).json({ message: error.message })
    }
    throw error
  }
}))

app.get('/api/debug/users', authMiddleware, asyncRoute(async (req, res) => {
  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({ message: 'Admin access required.' })
  }
  const users = await prisma.user.findMany({
    select: { id: true, fullName: true, email: true, role: true }
  })
  return res.json(users)
}))

app.use((err, req, res, next) => {
  console.error(err)
  if (err instanceof SubscriptionError || err instanceof PaystackError) {
    return res.status(err.status).json({
      message: err.message,
      code: err.code,
      details: err.details || undefined
    })
  }
  const unavailable = typeof err.code === 'string' && err.code.startsWith('P1')
  return res.status(unavailable ? 503 : 500).json({
    message: unavailable
      ? 'Database service is unavailable.'
      : 'Internal server error.'
  })
})

module.exports = app
