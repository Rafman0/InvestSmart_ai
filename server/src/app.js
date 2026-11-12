require('dotenv').config()
const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const rateLimit = require('express-rate-limit')
const morgan = require('morgan')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const { authMiddleware } = require('./middleware/auth')
const {
  createUser,
  findUserByEmail,
  getUserDashboard,
  getLessons,
  markLessonComplete,
  getQuizzes,
  submitQuiz,
  getNews,
  getArticles,
  getSimulator,
  executeTrade,
  getAdminStats,
  getSeedUser,
  marketAssets,
  users
} = require('./services/dataStore')
const { getTutorResponse } = require('./services/aiService')
const tradingRouter = require('./routes/trading')

const app = express()

app.use(helmet())
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true
  })
)
app.use(express.json({ limit: '1mb' }))
app.use(morgan('dev'))
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 200 }))
app.use('/api/trading', tradingRouter)

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    app: 'InvestSmart AI API',
    timestamp: new Date().toISOString()
  })
})

app.post('/api/auth/register', async (req, res) => {
  try {
    const { fullName, email, password, passwordConfirmation } = req.body
    if (!fullName || !email || !password) {
      return res
        .status(400)
        .json({ message: 'Full name, email, and password are required.' })
    }
    if (password.length < 8) {
      return res
        .status(400)
        .json({ message: 'Password must contain at least 8 characters.' })
    }
    if (password !== passwordConfirmation) {
      return res.status(400).json({ message: 'Passwords do not match.' })
    }
    if (findUserByEmail(email)) {
      return res
        .status(409)
        .json({ message: 'An account with this email already exists.' })
    }

    const user = await createUser({ fullName, email, password })
    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET || 'dev-secret',
      { expiresIn: '7d' }
    )

    return res
      .status(201)
      .json({
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          role: user.role
        },
        token
      })
  } catch (error) {
    return res
      .status(500)
      .json({ message: error.message || 'Unable to register user.' })
  }
})

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body
    const user = findUserByEmail(email)
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' })
    }

    const match = await bcrypt.compare(password, user.passwordHash)
    if (!match) {
      return res.status(401).json({ message: 'Invalid email or password.' })
    }

    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET || 'dev-secret',
      { expiresIn: '7d' }
    )

    return res.json({
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role
      },
      token
    })
  } catch (error) {
    return res
      .status(500)
      .json({ message: error.message || 'Unable to log in.' })
  }
})

app.get('/api/auth/me', authMiddleware, (req, res) => {
  res.json({ user: req.user })
})

app.get('/api/dashboard', authMiddleware, (req, res) => {
  const dashboard = getUserDashboard(req.user.id)
  if (!dashboard)
    return res.status(404).json({ message: 'Dashboard data not found.' })
  res.json(dashboard)
})

app.get('/api/lessons', authMiddleware, (req, res) => {
  res.json(getLessons(req.user.id))
})

app.post('/api/lessons/:lessonId/complete', authMiddleware, (req, res) => {
  const progress = markLessonComplete(req.user.id, req.params.lessonId)
  if (!progress) return res.status(404).json({ message: 'Lesson not found.' })
  res.json({ success: true, progress })
})

app.get('/api/quizzes', authMiddleware, (req, res) => {
  res.json(getQuizzes())
})

app.post('/api/quizzes/:quizId/submit', authMiddleware, (req, res) => {
  const result = submitQuiz(req.user.id, req.body || {})
  if (!result) return res.status(404).json({ message: 'Quiz not found.' })
  res.json(result)
})

app.get('/api/news', authMiddleware, (req, res) => {
  res.json(getNews())
})

app.get('/api/articles', authMiddleware, (req, res) => {
  res.json(getArticles())
})

app.get('/api/simulator', authMiddleware, (req, res) => {
  res.json(getSimulator(req.user.id))
})

app.post('/api/simulator/trade', authMiddleware, async (req, res) => {
  try {
    const trade = req.body
    if (!trade || !trade.type || !trade.ticker || !trade.quantity) {
      return res
        .status(400)
        .json({ message: 'Ticker, quantity, and trade type are required.' })
    }
    const result = executeTrade(req.user.id, trade)
    return res.json({ success: true, ...result })
  } catch (error) {
    return res.status(400).json({ message: error.message || 'Trade failed.' })
  }
})

app.get('/api/admin/stats', authMiddleware, (req, res) => {
  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({ message: 'Admin access required.' })
  }
  return res.json(getAdminStats())
})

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

app.get('/api/debug/users', authMiddleware, (req, res) => {
  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({ message: 'Admin access required.' })
  }
  return res.json(
    users.map(user => ({
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role
    }))
  )
})

app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).json({ message: 'Internal server error.' })
})

module.exports = app
