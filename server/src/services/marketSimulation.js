const crypto = require('crypto')
const { Prisma } = require('@prisma/client')
const prisma = require('../config/prisma')
const marketData = require('./marketData')

const Decimal = Prisma.Decimal
const ROUND_HALF_UP = Decimal.ROUND_HALF_UP
const DEFAULT_TICK_INTERVAL_MS = 10000
const MAX_TICK_CHANGE = 0.0015
const ZERO = new Decimal(0)

const createRandomGenerator = seed => {
  let state
  if (seed === undefined || seed === null || seed === '') {
    state = crypto.randomBytes(4).readUInt32LE(0)
  } else if (typeof seed === 'number' && Number.isFinite(seed)) {
    state = seed >>> 0
  } else {
    state = [...String(seed)].reduce(
      (total, character) => Math.imul(total ^ character.charCodeAt(0), 16777619),
      2166136261
    ) >>> 0
  }
  if (state === 0) state = 1

  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

const floorBucket = (date, seconds) =>
  new Date(Math.floor(date.getTime() / (seconds * 1000)) * seconds * 1000)

const decimal = value => new Decimal(String(value))
const maximum = (left, right) => {
  const first = decimal(left)
  const second = decimal(right)
  return first.gte(second) ? first : second
}
const minimum = (left, right) => {
  const first = decimal(left)
  const second = decimal(right)
  return first.lte(second) ? first : second
}

const nextSimulatedPrice = (currentPrice, random) => {
  const previous = decimal(currentPrice)
  const movement = (random() * 2 - 1) * MAX_TICK_CHANGE
  const next = previous
    .mul(1 + movement)
    .toDecimalPlaces(4, ROUND_HALF_UP)
  return next.gt(0) ? next : previous
}

const createMarketSimulation = ({
  client = prisma,
  seed = process.env.MARKET_SIMULATION_SEED,
  clock = () => new Date()
} = {}) => {
  const random = createRandomGenerator(seed)
  let initialization
  let timer
  let startPromise
  let tickInFlight = false

  const initialize = () => {
    if (!initialization) {
      initialization = client.$transaction(async tx => {
        const tickers = marketData.marketAssets.map(asset => asset.ticker)
        const existing = await tx.asset.findMany({
          where: { ticker: { in: tickers } },
          select: { ticker: true }
        })
        const existingTickers = new Set(existing.map(asset => asset.ticker))
        const missing = marketData.marketAssets.filter(
          asset => !existingTickers.has(asset.ticker)
        )
        if (missing.length) {
          await tx.asset.createMany({
            data: missing.map(asset => ({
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

        const assets = await tx.asset.findMany({
          where: { ticker: { in: tickers } }
        })
        if (assets.length !== tickers.length) {
          throw new Error('Could not initialize all simulated market assets.')
        }

        const now = clock()
        const existingTimeframes = await tx.marketCandle.findMany({
          where: { assetId: { in: assets.map(asset => asset.id) } },
          distinct: ['assetId', 'timeframe'],
          select: { assetId: true, timeframe: true }
        })
        const seededByAsset = new Map()
        for (const item of existingTimeframes) {
          if (!seededByAsset.has(item.assetId)) {
            seededByAsset.set(item.assetId, new Set())
          }
          seededByAsset.get(item.assetId).add(item.timeframe)
        }

        for (const asset of assets) {
          const seeded = seededByAsset.get(asset.id) || new Set()
          const candleRows = []
          for (const [timeframe, settings] of Object.entries(
            marketData.timeframeSettings
          )) {
            if (!seeded.has(timeframe)) {
              const generated = marketData.getCandles(asset.ticker, timeframe)
              const scale = decimal(asset.price).div(
                marketData.findAsset(asset.ticker).price
              )
              candleRows.push(...generated.candles.map(candle => ({
                  assetId: asset.id,
                  timeframe,
                  startTime: new Date(candle.time * 1000),
                  open: decimal(candle.open).mul(scale).toDecimalPlaces(4, ROUND_HALF_UP),
                  high: decimal(candle.high).mul(scale).toDecimalPlaces(4, ROUND_HALF_UP),
                  low: decimal(candle.low).mul(scale).toDecimalPlaces(4, ROUND_HALF_UP),
                  close: decimal(candle.close).mul(scale).toDecimalPlaces(4, ROUND_HALF_UP),
                  volume: decimal(candle.volume)
                })))
            }

            const startTime = floorBucket(now, settings.seconds)
            const price = decimal(asset.price)
            candleRows.push({
              assetId: asset.id,
              timeframe,
              startTime,
              open: price,
              high: price,
              low: price,
              close: price,
              volume: timeframe === '1D' ? asset.volume : ZERO
            })
          }
          if (candleRows.length) {
            await tx.marketCandle.createMany({
              data: candleRows,
              skipDuplicates: true
            })
          }
        }
      }, { maxWait: 5000, timeout: 30000 })
    }

    return initialization.catch(error => {
      initialization = undefined
      throw error
    })
  }

  const tickOnce = async () => {
    await initialize()
    const now = clock()
    return client.$transaction(async tx => {
      const assets = await tx.asset.findMany({
        where: {
          ticker: { in: marketData.marketAssets.map(asset => asset.ticker) }
        }
      })
      const bars = assets.flatMap(asset =>
        Object.entries(marketData.timeframeSettings).map(
          ([timeframe, settings]) => ({
            assetId: asset.id,
            timeframe,
            startTime: floorBucket(now, settings.seconds)
          })
        )
      )
      const currentCandles = bars.length
        ? await tx.marketCandle.findMany({
            where: { OR: bars },
            select: {
              assetId: true,
              timeframe: true,
              startTime: true,
              high: true,
              low: true
            }
          })
        : []
      const candleByKey = new Map(
        currentCandles.map(candle => [
          `${candle.assetId}:${candle.timeframe}:${candle.startTime.getTime()}`,
          candle
        ])
      )
      const updatedQuotes = []

      for (const asset of assets) {
        const previousPrice = decimal(asset.price)
        const price = nextSimulatedPrice(previousPrice, random)
        const volume = new Decimal(Math.floor(10 + random() * 91))

        await tx.asset.update({
          where: { id: asset.id },
          data: { price }
        })

        for (const [timeframe, settings] of Object.entries(
          marketData.timeframeSettings
        )) {
          const startTime = floorBucket(now, settings.seconds)
          const key = `${asset.id}:${timeframe}:${startTime.getTime()}`
          const current = candleByKey.get(key)
          await tx.marketCandle.upsert({
            where: {
              assetId_timeframe_startTime: {
                assetId: asset.id,
                timeframe,
                startTime
              }
            },
            create: {
              assetId: asset.id,
              timeframe,
              startTime,
              open: previousPrice,
              high: maximum(previousPrice, price),
              low: minimum(previousPrice, price),
              close: price,
              volume
            },
            update: {
              high: maximum(current?.high || previousPrice, price),
              low: minimum(current?.low || previousPrice, price),
              close: price,
              volume: { increment: volume }
            }
          })
        }
        updatedQuotes.push({ ticker: asset.ticker, price: Number(price) })
      }

      return updatedQuotes
    }, { maxWait: 5000, timeout: 30000 })
  }

  const runTick = async afterTick => {
    if (tickInFlight) return
    tickInFlight = true
    try {
      await tickOnce()
    } catch (error) {
      console.error('Simulated market price update failed:', error)
      tickInFlight = false
      return
    }

    try {
      if (afterTick) await afterTick()
    } catch (error) {
      console.error('Simulated open-order processing failed:', error)
    } finally {
      tickInFlight = false
    }
  }

  const start = async ({ afterTick } = {}) => {
    if (timer) return
    if (startPromise) return startPromise

    startPromise = (async () => {
      await initialize()
      const interval = Number(
        process.env.MARKET_SIMULATION_INTERVAL_MS || DEFAULT_TICK_INTERVAL_MS
      )
      if (!Number.isInteger(interval) || interval < 1000) {
        throw new Error('MARKET_SIMULATION_INTERVAL_MS must be at least 1000.')
      }
      timer = setInterval(() => {
        runTick(afterTick)
      }, interval)
      timer.unref?.()
    })()

    try {
      await startPromise
    } finally {
      startPromise = undefined
    }
  }

  const stop = () => {
    if (timer) clearInterval(timer)
    timer = undefined
  }

  const getAssets = async () => {
    await initialize()
    const tickers = marketData.marketAssets.map(asset => asset.ticker)
    const assets = await client.asset.findMany({
      where: { ticker: { in: tickers } }
    })
    const dayStart = floorBucket(clock(), marketData.timeframeSettings['1D'].seconds)
    const dailyCandles = await client.marketCandle.findMany({
      where: {
        assetId: { in: assets.map(asset => asset.id) },
        timeframe: '1D',
        startTime: dayStart
      }
    })
    const dailyByAsset = new Map(
      dailyCandles.map(candle => [candle.assetId, candle])
    )

    const assetsByTicker = new Map(assets.map(asset => [asset.ticker, asset]))
    return marketData.marketAssets.map(assetInfo => {
      const asset = assetsByTicker.get(assetInfo.ticker)
      if (!asset) {
        throw new Error(`Simulated asset ${assetInfo.ticker} was not initialized.`)
      }
      const reference = marketData.findAsset(asset.ticker)
      const price = decimal(asset.price)
      const candle = dailyByAsset.get(asset.id)
      const dayOpen = decimal(candle?.open || reference.price)
      const change = price.minus(dayOpen)
      const percentChange = change.div(dayOpen).mul(100)
      return {
        ticker: asset.ticker,
        name: asset.name,
        category: asset.category,
        sector: asset.sector,
        price: Number(price),
        change: Number(change.toDecimalPlaces(4).toString()),
        percentChange: Number(percentChange.toDecimalPlaces(2).toString()),
        high: Number(candle?.high || price),
        low: Number(candle?.low || price),
        volume: Number(candle?.volume || asset.volume),
        marketStatus: 'SIMULATED',
        dataMode: 'DEMO_SIMULATION'
      }
    })
  }

  const getAsset = async ticker => {
    const assets = await getAssets()
    return assets.find(
      asset => asset.ticker === String(ticker).toUpperCase()
    ) || null
  }

  const getCandles = async (ticker, timeframe) => {
    const settings = marketData.timeframeSettings[timeframe]
    if (!settings) return null
    await initialize()
    const asset = await client.asset.findUnique({
      where: { ticker: String(ticker).toUpperCase() }
    })
    if (!asset || !marketData.findAsset(asset.ticker)) return null

    const stored = await client.marketCandle.findMany({
      where: { assetId: asset.id, timeframe },
      orderBy: { startTime: 'desc' },
      take: settings.count
    })
    return {
      ticker: asset.ticker,
      timeframe,
      dataMode: 'DEMO_SIMULATION',
      disclaimer: 'Persisted simulated price history; not live market prices.',
      candles: stored.reverse().map(candle => ({
        time: Math.floor(candle.startTime.getTime() / 1000),
        open: Number(candle.open),
        high: Number(candle.high),
        low: Number(candle.low),
        close: Number(candle.close),
        volume: Number(candle.volume)
      }))
    }
  }

  const getOrderBook = async ticker => {
    const asset = await getAsset(ticker)
    return asset ? marketData.getOrderBook(asset.ticker, asset.price) : null
  }

  return {
    initialize,
    tickOnce,
    start,
    stop,
    getAssets,
    getAsset,
    getCandles,
    getOrderBook
  }
}

const simulation = createMarketSimulation()

module.exports = {
  ...simulation,
  createMarketSimulation,
  createRandomGenerator,
  nextSimulatedPrice,
  floorBucket
}
