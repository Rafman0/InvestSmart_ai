const jwt = require('jsonwebtoken')
const { findUserById } = require('../services/dataStore')

const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication required.' })
  }

  const token = authHeader.split(' ')[1]
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'dev-secret')
    const user = findUserById(decoded.id)
    if (!user) {
      return res.status(401).json({ message: 'User not found.' })
    }
    req.authenticatedUser = user
    req.user = {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role
    }
    next()
  } catch (error) {
    return res.status(401).json({ message: 'Invalid token.' })
  }
}

module.exports = { authMiddleware }
