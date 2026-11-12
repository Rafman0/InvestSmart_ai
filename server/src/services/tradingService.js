const crypto = require('crypto')
const { Prisma } = require('@prisma/client')
const marketData = require('./marketData')

const prisma = require('../config/prisma')
const Decimal = Prisma.Decimal
const serializable = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable
}
const ZERO = new Decimal(0)
const DEFAULT_STARTING_BALANCE = Number(
  process.env.VIRTUAL_STARTING_BALANCE || 15000
)

class TradingError extends Error {
  constructor (message, status = 400) {
    super(message)
    this.name = 'TradingError'
    this.status = status
  }
}

const decimal = value => new Decimal(String(value))
const money = value => decimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
const asNumber = value => Number(value)

const ensureAccount = async authenticatedUser => {
  if (!authenticatedUser?.id || !authenticatedUser.email) {
    throw new TradingError('A valid authenticated user is required.', 401)
  }
  if (
    !Number.isFinite(DEFAULT_STARTING_BALANCE) ||
    DEFAULT_STARTING_BALANCE <= 0
  ) {
    throw new Error('VIRTUAL_STARTING_BALANCE must be a positive number.')
  }

  return prisma.$transaction(async tx => {
    let user = await tx.user.findUnique({
      where: { email: authenticatedUser.email }
    })
    if (!user) {
      user = await tx.user.create({
        data: {
          id: authenticatedUser.id,
          email: authenticatedUser.email,
          fullName: authenticatedUser.fullName || 'InvestSmart Learner',
          passwordHash:
            authenticatedUser.passwordHash || 'managed-by-investsmart-auth',
          role: authenticatedUser.role === 'ADMIN' ? 'ADMIN' : 'USER'
        }
      })
    }

    const wallet = await tx.virtualWallet.findUnique({
      where: { userId: user.id }
    })
    if (!wallet) {
      await tx.virtualWallet.create({
        data: {
          userId: user.id,
          startingBalance: money(DEFAULT_STARTING_BALANCE),
          currentBalance: money(DEFAULT_STARTING_BALANCE)
        }
      })
    }

    const existingAssets = await tx.asset.findMany({
      where: {
        ticker: { in: marketData.marketAssets.map(asset => asset.ticker) }
      },
      select: { ticker: true }
    })
    const existingTickers = new Set(existingAssets.map(asset => asset.ticker))
    const missingAssets = marketData.marketAssets.filter(
      asset => !existingTickers.has(asset.ticker)
    )
    if (missingAssets.length) {
      await tx.asset.createMany({
        data: missingAssets.map(asset => ({
          ticker: asset.ticker,
          name: asset.name,
          price: decimal(asset.price),
          sector: asset.sector,
          category: asset.category,
          volume: decimal(asset.volume)
        })),
        skipDuplicates: true
      })
    }

    const snapshot = await tx.portfolioSnapshot.findFirst({
      where: { userId: user.id },
      select: { id: true }
    })
    if (!snapshot) {
      await tx.portfolioSnapshot.create({
        data: {
          userId: user.id,
          value: wallet
            ? money(wallet.currentBalance)
            : money(DEFAULT_STARTING_BALANCE),
          pnl: wallet
            ? money(
                decimal(wallet.currentBalance).minus(wallet.startingBalance)
              )
            : ZERO
        }
      })
    }

    return user
  })
}

const calculatePosition = holding => {
  const asset = marketData.findAsset(holding.asset.ticker)
  const currentPrice = decimal(asset?.price || holding.asset.price)
  const quantity = decimal(holding.quantity)
  const averageCost = decimal(holding.avgCost)
  const marketValue = money(quantity.mul(currentPrice))
  const costBasis = money(quantity.mul(averageCost))
  const unrealizedPnl = money(marketValue.minus(costBasis))
  const pnlPercent = costBasis.isZero()
    ? ZERO
    : unrealizedPnl.div(costBasis).mul(100)

  return {
    asset: {
      ticker: holding.asset.ticker,
      name: holding.asset.name,
      category: holding.asset.category
    },
    quantity: asNumber(quantity),
    reservedQuantity: asNumber(holding.reservedQuantity),
    availableQuantity: asNumber(quantity.minus(holding.reservedQuantity)),
    averageEntryPrice: asNumber(averageCost),
    currentPrice: asNumber(currentPrice),
    marketValue: asNumber(marketValue),
    costBasis: asNumber(costBasis),
    unrealizedPnl: asNumber(unrealizedPnl),
    pnlPercent: Number(pnlPercent.toDecimalPlaces(2).toString())
  }
}

const recordPortfolioSnapshot = async (tx, userId) => {
  const [wallet, holdings, openBuyOrders] = await Promise.all([
    tx.virtualWallet.findUnique({ where: { userId } }),
    tx.virtualHolding.findMany({
      where: { userId },
      include: { asset: true }
    }),
    tx.virtualOrder.findMany({
      where: { userId, status: 'OPEN', side: 'BUY' },
      select: { reservedCash: true }
    })
  ])
  const reservedCash = openBuyOrders.reduce(
    (total, order) => total.plus(order.reservedCash),
    ZERO
  )
  const invested = holdings.reduce((total, holding) => {
    const quote = marketData.findAsset(holding.asset.ticker)
    return total.plus(
      decimal(holding.quantity).mul(quote?.price || holding.asset.price)
    )
  }, ZERO)
  const value = money(
    decimal(wallet.currentBalance).plus(reservedCash).plus(invested)
  )
  const pnl = money(value.minus(wallet.startingBalance))

  await tx.portfolioSnapshot.create({
    data: { userId, value, pnl }
  })
}

const fillOrder = async (
  tx,
  order,
  executionPrice,
  { reservedCash = ZERO } = {}
) => {
  const quantity = decimal(order.quantity)
  const price = decimal(executionPrice)
  const total = money(price.mul(quantity))
  if (order.side === 'BUY') {
    if (reservedCash.isZero()) {
      const debit = await tx.virtualWallet.updateMany({
        where: { userId: order.userId, currentBalance: { gte: total } },
        data: { currentBalance: { decrement: total } }
      })
      if (debit.count !== 1) {
        throw new TradingError('Insufficient virtual cash for this order.')
      }
    } else {
      const release = reservedCash.minus(total)
      if (release.isNegative()) {
        throw new TradingError(
          'Limit order reservation is below its fill value.'
        )
      }
      await tx.virtualWallet.update({
        where: { userId: order.userId },
        data: { currentBalance: { increment: release } }
      })
    }

    const existing = await tx.virtualHolding.findUnique({
      where: {
        userId_assetId: { userId: order.userId, assetId: order.assetId }
      }
    })
    const nextQuantity = decimal(existing?.quantity || ZERO).plus(quantity)
    const nextAverage = existing
      ? decimal(existing.quantity)
          .mul(existing.avgCost)
          .plus(total)
          .div(nextQuantity)
          .toDecimalPlaces(4, Decimal.ROUND_HALF_UP)
      : price.toDecimalPlaces(4, Decimal.ROUND_HALF_UP)

    await tx.virtualHolding.upsert({
      where: {
        userId_assetId: { userId: order.userId, assetId: order.assetId }
      },
      create: {
        userId: order.userId,
        assetId: order.assetId,
        quantity: nextQuantity,
        reservedQuantity: ZERO,
        avgCost: nextAverage
      },
      update: { quantity: nextQuantity, avgCost: nextAverage }
    })
  } else {
    const holding = await tx.virtualHolding.findUnique({
      where: {
        userId_assetId: { userId: order.userId, assetId: order.assetId }
      }
    })
    if (!holding) throw new TradingError('You do not own shares of this asset.')

    const heldQuantity = decimal(holding.quantity)
    const reservedQuantity = decimal(holding.reservedQuantity)
    const availableQuantity = heldQuantity.minus(reservedQuantity)
    const consumingReservation = !reservedCash.isZero()
    if (
      quantity.gt(consumingReservation ? reservedQuantity : availableQuantity)
    ) {
      throw new TradingError(
        consumingReservation
          ? 'Reserved shares are no longer available for this order.'
          : 'You do not own enough available shares to sell.'
      )
    }

    const realizedPnl = money(price.minus(holding.avgCost).mul(quantity))
    const remainingQuantity = heldQuantity.minus(quantity)
    if (remainingQuantity.isZero()) {
      await tx.virtualHolding.delete({ where: { id: holding.id } })
    } else {
      await tx.virtualHolding.update({
        where: { id: holding.id },
        data: {
          quantity: { decrement: quantity },
          ...(consumingReservation
            ? { reservedQuantity: { decrement: quantity } }
            : {})
        }
      })
    }

    await tx.virtualWallet.update({
      where: { userId: order.userId },
      data: { currentBalance: { increment: total } }
    })
    await tx.tradingTransaction.create({
      data: {
        userId: order.userId,
        assetId: order.assetId,
        orderId: order.id,
        type: order.side,
        quantity,
        price,
        total,
        fee: ZERO,
        realizedPnl
      }
    })
    await tx.virtualOrder.update({
      where: { id: order.id },
      data: {
        status: 'FILLED',
        filledQuantity: quantity,
        executionPrice: price,
        reservedCash: ZERO,
        filledAt: new Date()
      }
    })
    await recordPortfolioSnapshot(tx, order.userId)
    return { orderId: order.id, reference: order.reference, status: 'FILLED' }
  }

  await tx.tradingTransaction.create({
    data: {
      userId: order.userId,
      assetId: order.assetId,
      orderId: order.id,
      type: order.side,
      quantity,
      price,
      total,
      fee: ZERO,
      realizedPnl: ZERO
    }
  })
  await tx.virtualOrder.update({
    where: { id: order.id },
    data: {
      status: 'FILLED',
      filledQuantity: quantity,
      executionPrice: price,
      reservedCash: ZERO,
      filledAt: new Date()
    }
  })
  await recordPortfolioSnapshot(tx, order.userId)
  return { orderId: order.id, reference: order.reference, status: 'FILLED' }
}

const processOpenOrders = async (userId, tx = prisma) => {
  const orders = await tx.virtualOrder.findMany({
    where: { userId, status: 'OPEN' },
    orderBy: { createdAt: 'asc' }
  })

  for (const order of orders) {
    const quote = marketData.findAsset(
      (
        await tx.asset.findUnique({
          where: { id: order.assetId },
          select: { ticker: true }
        })
      )?.ticker
    )
    if (!quote) continue

    const limitPrice = decimal(order.limitPrice)
    const eligible =
      order.side === 'BUY'
        ? decimal(quote.price).lte(limitPrice)
        : decimal(quote.price).gte(limitPrice)
    if (!eligible) continue

    const reservation =
      order.side === 'BUY'
        ? decimal(order.reservedCash)
        : decimal(order.quantity)
    await fillOrder(tx, order, quote.price, { reservedCash: reservation })
  }
}

const getAccount = async authenticatedUser => {
  const user = await ensureAccount(authenticatedUser)
  await prisma.$transaction(tx => processOpenOrders(user.id, tx), serializable)
  const [wallet, holdings, openBuyOrders] = await Promise.all([
    prisma.virtualWallet.findUnique({ where: { userId: user.id } }),
    prisma.virtualHolding.findMany({
      where: { userId: user.id, quantity: { gt: ZERO } },
      include: { asset: true },
      orderBy: { updatedAt: 'desc' }
    }),
    prisma.virtualOrder.findMany({
      where: { userId: user.id, status: 'OPEN', side: 'BUY' },
      select: { reservedCash: true }
    })
  ])
  const reservedCash = openBuyOrders.reduce(
    (total, order) => total + asNumber(order.reservedCash),
    0
  )
  const positions = holdings.map(calculatePosition)
  const investedValue = positions.reduce(
    (sum, item) => sum + item.marketValue,
    0
  )
  const totalValue =
    asNumber(wallet.currentBalance) + reservedCash + investedValue

  return {
    currency: 'USD',
    dataMode: 'VIRTUAL_PORTFOLIO',
    startingBalance: asNumber(wallet.startingBalance),
    availableCash: asNumber(wallet.currentBalance),
    reservedCash: Number(reservedCash.toFixed(2)),
    investedValue: Number(investedValue.toFixed(2)),
    totalValue: Number(totalValue.toFixed(2)),
    totalPnl: Number(
      (totalValue - asNumber(wallet.startingBalance)).toFixed(2)
    ),
    positions
  }
}

const createOrder = async (authenticatedUser, input) => {
  if (!input || !['BUY', 'SELL'].includes(input.side)) {
    throw new TradingError('Choose a valid buy or sell side.')
  }
  if (!['MARKET', 'LIMIT'].includes(input.type)) {
    throw new TradingError('Choose a market or limit order.')
  }
  let quantity
  try {
    if (
      typeof input.quantity !== 'number' &&
      typeof input.quantity !== 'string'
    ) {
      throw new Error('Invalid quantity.')
    }
    quantity = decimal(input.quantity)
  } catch {
    throw new TradingError('Quantity must be a valid positive number.')
  }
  if (
    !quantity.isFinite() ||
    !quantity.gt(0) ||
    quantity.gt(1000000) ||
    !quantity.eq(quantity.toDecimalPlaces(6))
  ) {
    throw new TradingError(
      'Quantity must be greater than zero and use at most six decimal places.'
    )
  }
  if (
    typeof input.idempotencyKey !== 'string' ||
    input.idempotencyKey.length < 8 ||
    input.idempotencyKey.length > 64
  ) {
    throw new TradingError('A valid unique order reference is required.')
  }

  const asset = marketData.findAsset(input.ticker)
  if (!asset) throw new TradingError('Select an available simulated asset.')

  let limitPrice = null
  if (input.type === 'LIMIT') {
    try {
      if (
        typeof input.limitPrice !== 'number' &&
        typeof input.limitPrice !== 'string'
      ) {
        throw new Error('Invalid price.')
      }
      limitPrice = decimal(input.limitPrice)
    } catch {
      throw new TradingError('Limit price must be a valid positive number.')
    }
    if (
      !limitPrice.isFinite() ||
      !limitPrice.gt(0) ||
      limitPrice.gt(10000000) ||
      !limitPrice.eq(limitPrice.toDecimalPlaces(4))
    ) {
      throw new TradingError(
        'Limit price must be positive with at most four decimal places.'
      )
    }
  }

  const user = await ensureAccount(authenticatedUser)
  return prisma
    .$transaction(async tx => {
      await processOpenOrders(user.id, tx)

      const duplicate = await tx.virtualOrder.findUnique({
        where: {
          userId_idempotencyKey: {
            userId: user.id,
            idempotencyKey: input.idempotencyKey
          }
        }
      })
      if (duplicate)
        return { order: serializeOrder(duplicate), duplicate: true }

      const databaseAsset = await tx.asset.findUnique({
        where: { ticker: asset.ticker }
      })
      const marketPrice = decimal(asset.price)
      const reservedCash =
        input.type === 'LIMIT' && input.side === 'BUY'
          ? money(limitPrice.mul(quantity))
          : ZERO

      if (input.type === 'LIMIT' && input.side === 'BUY') {
        const debit = await tx.virtualWallet.updateMany({
          where: {
            userId: user.id,
            currentBalance: { gte: reservedCash }
          },
          data: { currentBalance: { decrement: reservedCash } }
        })
        if (debit.count !== 1) {
          throw new TradingError(
            'Not enough virtual cash to reserve this limit order.'
          )
        }
      }

      if (input.type === 'LIMIT' && input.side === 'SELL') {
        const holding = await tx.virtualHolding.findUnique({
          where: {
            userId_assetId: {
              userId: user.id,
              assetId: databaseAsset.id
            }
          }
        })
        const available = holding
          ? decimal(holding.quantity).minus(holding.reservedQuantity)
          : ZERO
        if (!holding || available.lt(quantity)) {
          throw new TradingError(
            'You do not own enough available shares for this limit order.'
          )
        }
        await tx.virtualHolding.update({
          where: { id: holding.id },
          data: { reservedQuantity: { increment: quantity } }
        })
      }

      const order = await tx.virtualOrder.create({
        data: {
          reference: `SIM-${crypto
            .randomBytes(6)
            .toString('hex')
            .toUpperCase()}`,
          idempotencyKey: input.idempotencyKey,
          userId: user.id,
          assetId: databaseAsset.id,
          side: input.side,
          type: input.type,
          quantity,
          limitPrice,
          reservedCash
        }
      })

      if (input.type === 'MARKET') {
        await fillOrder(tx, order, marketPrice)
      } else {
        const eligible =
          input.side === 'BUY'
            ? marketPrice.lte(limitPrice)
            : marketPrice.gte(limitPrice)
        if (eligible) {
          await fillOrder(tx, order, marketPrice, {
            reservedCash:
              input.side === 'BUY' ? reservedCash : decimal(order.quantity)
          })
        }
      }
      const updated = await tx.virtualOrder.findUnique({
        where: { id: order.id }
      })
      if (updated.status === 'OPEN') {
        await recordPortfolioSnapshot(tx, user.id)
      }
      return { order: serializeOrder(updated), duplicate: false }
    }, serializable)
    .catch(async error => {
      if (error.code === 'P2002') {
        const duplicate = await prisma.virtualOrder.findFirst({
          where: { userId: user.id, idempotencyKey: input.idempotencyKey },
          include: { asset: { select: { ticker: true } } }
        })
        if (duplicate)
          return { order: serializeOrder(duplicate), duplicate: true }
      }
      throw error
    })
}

const cancelOrder = async (authenticatedUser, orderId) => {
  const user = await ensureAccount(authenticatedUser)
  return prisma.$transaction(async tx => {
    const order = await tx.virtualOrder.findFirst({
      where: { id: orderId, userId: user.id }
    })
    if (!order) throw new TradingError('Order was not found.', 404)
    if (order.status !== 'OPEN') {
      throw new TradingError('Only open orders can be cancelled.', 409)
    }

    if (order.side === 'BUY') {
      await tx.virtualWallet.update({
        where: { userId: user.id },
        data: { currentBalance: { increment: order.reservedCash } }
      })
    } else {
      await tx.virtualHolding.update({
        where: {
          userId_assetId: { userId: user.id, assetId: order.assetId }
        },
        data: { reservedQuantity: { decrement: order.quantity } }
      })
    }

    const cancelled = await tx.virtualOrder.update({
      where: { id: order.id },
      data: { status: 'CANCELLED', cancelledAt: new Date(), reservedCash: ZERO }
    })
    await recordPortfolioSnapshot(tx, user.id)
    return serializeOrder(cancelled)
  }, serializable)
}

const serializeOrder = order => ({
  id: order.id,
  reference: order.reference,
  ticker: order.asset?.ticker,
  side: order.side,
  type: order.type,
  status: order.status,
  quantity: asNumber(order.quantity),
  filledQuantity: asNumber(order.filledQuantity),
  limitPrice: order.limitPrice ? asNumber(order.limitPrice) : null,
  executionPrice: order.executionPrice ? asNumber(order.executionPrice) : null,
  createdAt: order.createdAt,
  filledAt: order.filledAt,
  cancelledAt: order.cancelledAt
})

const withAccount = async (authenticatedUser, callback) => {
  const user = await ensureAccount(authenticatedUser)
  await prisma.$transaction(tx => processOpenOrders(user.id, tx), serializable)
  return callback(user.id)
}

const getPositions = authenticatedUser =>
  withAccount(authenticatedUser, async userId => {
    const holdings = await prisma.virtualHolding.findMany({
      where: { userId, quantity: { gt: ZERO } },
      include: { asset: true },
      orderBy: { updatedAt: 'desc' }
    })
    return holdings.map(calculatePosition)
  })

const getOrders = authenticatedUser =>
  withAccount(authenticatedUser, async userId => {
    const orders = await prisma.virtualOrder.findMany({
      where: { userId, status: 'OPEN' },
      include: { asset: { select: { ticker: true, name: true } } },
      orderBy: { createdAt: 'desc' }
    })
    return orders.map(serializeOrder)
  })

const getOrderHistory = authenticatedUser =>
  withAccount(authenticatedUser, async userId => {
    const orders = await prisma.virtualOrder.findMany({
      where: { userId, status: { in: ['FILLED', 'CANCELLED'] } },
      include: { asset: { select: { ticker: true, name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100
    })
    return orders.map(serializeOrder)
  })

const getTradeHistory = authenticatedUser =>
  withAccount(authenticatedUser, async userId => {
    const trades = await prisma.tradingTransaction.findMany({
      where: { userId },
      include: {
        asset: { select: { ticker: true, name: true } },
        order: { select: { reference: true, type: true } }
      },
      orderBy: { timestamp: 'desc' },
      take: 100
    })
    return trades.map(trade => ({
      id: trade.id,
      reference: trade.order?.reference || trade.id,
      ticker: trade.asset.ticker,
      name: trade.asset.name,
      side: trade.type,
      type: trade.order?.type || 'MARKET',
      quantity: asNumber(trade.quantity),
      price: asNumber(trade.price),
      total: asNumber(trade.total),
      fee: asNumber(trade.fee),
      realizedPnl: asNumber(trade.realizedPnl),
      timestamp: trade.timestamp
    }))
  })

const getPortfolio = authenticatedUser =>
  withAccount(authenticatedUser, async userId => {
    const [wallet, holdings, snapshots, openBuyOrders] = await Promise.all([
      prisma.virtualWallet.findUnique({ where: { userId } }),
      prisma.virtualHolding.findMany({
        where: { userId, quantity: { gt: ZERO } },
        include: { asset: true }
      }),
      prisma.portfolioSnapshot.findMany({
        where: { userId },
        orderBy: { createdAt: 'asc' },
        take: 250
      }),
      prisma.virtualOrder.findMany({
        where: { userId, status: 'OPEN', side: 'BUY' },
        select: { reservedCash: true }
      })
    ])
    const reservedCash = openBuyOrders.reduce(
      (total, order) => total + asNumber(order.reservedCash),
      0
    )
    const positions = holdings.map(calculatePosition)
    const investedValue = positions.reduce(
      (sum, item) => sum + item.marketValue,
      0
    )
    const totalValue =
      asNumber(wallet.currentBalance) + reservedCash + investedValue

    return {
      currency: 'USD',
      startingBalance: asNumber(wallet.startingBalance),
      availableCash: asNumber(wallet.currentBalance),
      reservedCash: Number(reservedCash.toFixed(2)),
      investedValue: Number(investedValue.toFixed(2)),
      totalValue: Number(totalValue.toFixed(2)),
      totalPnl: Number(
        (totalValue - asNumber(wallet.startingBalance)).toFixed(2)
      ),
      positions,
      performance: snapshots.map(snapshot => ({
        time: snapshot.createdAt,
        value: asNumber(snapshot.value),
        pnl: asNumber(snapshot.pnl)
      }))
    }
  })

const getTerminal = async authenticatedUser => {
  const account = await getAccount(authenticatedUser)
  const [positions, openOrders, orderHistory, tradeHistory, portfolio] =
    await Promise.all([
      getPositions(authenticatedUser),
      getOrders(authenticatedUser),
      getOrderHistory(authenticatedUser),
      getTradeHistory(authenticatedUser),
      getPortfolio(authenticatedUser)
    ])

  return {
    account,
    positions,
    openOrders,
    orderHistory,
    tradeHistory,
    portfolio
  }
}

module.exports = {
  TradingError,
  ensureAccount,
  getAccount,
  getTerminal,
  createOrder,
  cancelOrder,
  getPositions,
  getOrders,
  getOrderHistory,
  getTradeHistory,
  getPortfolio
}
