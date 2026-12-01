const bcrypt = require('bcryptjs')
const { Prisma } = require('@prisma/client')
const prisma = require('../config/prisma')

const DEFAULT_STARTING_BALANCE = Number(
  process.env.VIRTUAL_STARTING_BALANCE || 15000
)

class AuthError extends Error {
  constructor (message, status) {
    super(message)
    this.name = 'AuthError'
    this.status = status
  }
}

const normalizeEmail = email => email.trim().toLowerCase()

const publicUser = user => ({
  id: user.id,
  fullName: user.fullName,
  email: user.email,
  role: user.role
})

const createUser = async ({ fullName, email, password }) => {
  const normalizedEmail = normalizeEmail(email)
  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true }
  })
  if (existingUser) {
    throw new AuthError('An account with this email already exists.', 409)
  }

  if (
    !Number.isFinite(DEFAULT_STARTING_BALANCE) ||
    DEFAULT_STARTING_BALANCE <= 0
  ) {
    throw new Error('VIRTUAL_STARTING_BALANCE must be a positive number.')
  }

  const passwordHash = await bcrypt.hash(password, 12)
  const startingBalance = new Prisma.Decimal(
    String(DEFAULT_STARTING_BALANCE)
  ).toDecimalPlaces(2)

  try {
    return await prisma.$transaction(async tx => {
      const user = await tx.user.create({
        data: {
          fullName: fullName.trim(),
          email: normalizedEmail,
          passwordHash
        }
      })

      await tx.virtualWallet.create({
        data: {
          userId: user.id,
          startingBalance,
          currentBalance: startingBalance
        }
      })

      await tx.portfolioSnapshot.create({
        data: {
          userId: user.id,
          value: startingBalance,
          pnl: new Prisma.Decimal(0)
        }
      })

      return user
    }, { maxWait: 10000, timeout: 15000 })
  } catch (error) {
    if (error.code === 'P2002') {
      throw new AuthError('An account with this email already exists.', 409)
    }
    throw error
  }
}

const authenticateUser = async (email, password) => {
  const user = await prisma.user.findUnique({
    where: { email: normalizeEmail(email) }
  })
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AuthError('Invalid email or password.', 401)
  }
  return user
}

module.exports = { AuthError, authenticateUser, createUser, publicUser }
