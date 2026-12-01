const jwt = require('jsonwebtoken')
const prisma = require('../config/prisma')
const {
  SESSION_COOKIE_NAME,
  getJwtSecret
} = require('../config/auth')

const getSessionToken = req => {
  const cookieHeader = req.headers.cookie || ''
  const sessionCookie = cookieHeader
    .split(';')
    .map(cookie => cookie.trim())
    .find(cookie => cookie.startsWith(`${SESSION_COOKIE_NAME}=`))
  if (!sessionCookie) return null
  try {
    return decodeURIComponent(
      sessionCookie.slice(SESSION_COOKIE_NAME.length + 1)
    )
  } catch {
    return null
  }
}

const authMiddleware = async (req, res, next) => {
  const token = getSessionToken(req)
  if (!token) {
    return res.status(401).json({ message: 'Authentication required.' })
  }

  let decoded
  try {
    decoded = jwt.verify(token, getJwtSecret())
  } catch (error) {
    return res.status(401).json({ message: 'Invalid token.' })
  }

  if (typeof decoded.sub !== 'string') {
    return res.status(401).json({ message: 'Invalid token.' })
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: { id: true, fullName: true, email: true, role: true }
    })
    if (!user) {
      return res.status(401).json({ message: 'User not found.' })
    }
    req.authenticatedUser = user
    req.user = user
    return next()
  } catch (error) {
    console.error('Authentication lookup failed:', error)
    return res.status(503).json({ message: 'Authentication is unavailable.' })
  }
}

module.exports = { authMiddleware }
