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
const { getTutorResponse } = require('./services/aiService')
const marketData = require('./services/marketData')
const tradingService = require('./services/tradingService')
const tradingRouter = require('./routes/trading')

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
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)
  if (isMutation && req.headers.origin && !isAllowedOrigin(req.headers.origin)) {
    return res.status(403).json({ message: 'Request origin is not allowed.' })
  }
  return next()
})
app.use(express.json({ limit: '1mb' }))
app.use(morgan('dev'))
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  skip: req =>
    req.method === 'GET' &&
    (req.path === '/api/trading/assets' ||
      req.path.startsWith('/api/trading/assets/'))
}))
app.use('/api/trading/assets', rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600
}))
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

app.get('/api/auth/me', authMiddleware, (req, res) => {
  res.json({ user: req.user })
})

app.get('/api/dashboard', authMiddleware, asyncRoute(async (req, res) => {
  res.json(await getUserDashboard(req.authenticatedUser))
}))

app.get('/api/lessons', authMiddleware, asyncRoute(async (req, res) => {
  res.json(await getLessons(req.user.id))
}))

app.post(
  '/api/lessons/:lessonId/complete',
  authMiddleware,
  asyncRoute(async (req, res) => {
  const progress = await markLessonComplete(req.user.id, req.params.lessonId)
  if (!progress) return res.status(404).json({ message: 'Lesson not found.' })
  res.json({ success: true, progress })
  })
)

app.get('/api/quizzes', authMiddleware, asyncRoute(async (req, res) => {
  res.json(await getQuizzes())
}))

app.post(
  '/api/quizzes/:quizId/submit',
  authMiddleware,
  asyncRoute(async (req, res) => {
    const result = await submitQuiz(req.user.id, req.body || {})
    res.json(result)
  })
)

app.get('/api/news', authMiddleware, (req, res) => {
  res.json(getNews())
})

app.get('/api/articles', authMiddleware, (req, res) => {
  res.json(getArticles())
})

app.get('/api/simulator', authMiddleware, asyncRoute(async (req, res) => {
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

app.post('/api/simulator/trade', authMiddleware, asyncRoute(async (req, res) => {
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

app.post('/api/tutor/chat', authMiddleware, async (req, res) => {
  try {
    const { message } = req.body
    if (!message || !message.trim()) {
      return res
        .status(400)
        .json({ message: 'Please enter a question to continue.' })
    }
    const response = await getTutorResponse(message)
    return res.json(response)
  } catch (error) {
    return res
      .status(500)
      .json({ message: 'Unable to generate educational guidance right now.' })
  }
})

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
  const unavailable = typeof err.code === 'string' && err.code.startsWith('P1')
  res.status(unavailable ? 503 : 500).json({
    message: unavailable
      ? 'Database service is unavailable.'
      : 'Internal server error.'
  })
})

module.exports = app
