const marketAssets = [
  {
    ticker: 'AAPL',
    name: 'Apple Inc.',
    category: 'EQUITY',
    sector: 'Technology',
    price: 220.36,
    change: 1.25,
    percentChange: 0.57,
    high: 221.84,
    low: 217.92,
    volume: 42150000
  },
  {
    ticker: 'MSFT',
    name: 'Microsoft Corporation',
    category: 'EQUITY',
    sector: 'Technology',
    price: 440.78,
    change: 3.1,
    percentChange: 0.71,
    high: 442.2,
    low: 436.65,
    volume: 18320000
  },
  {
    ticker: 'NVDA',
    name: 'NVIDIA Corporation',
    category: 'EQUITY',
    sector: 'Technology',
    price: 132.14,
    change: 2.82,
    percentChange: 2.18,
    high: 133.6,
    low: 128.73,
    volume: 118450000
  },
  {
    ticker: 'AMZN',
    name: 'Amazon.com, Inc.',
    category: 'EQUITY',
    sector: 'Consumer',
    price: 189.07,
    change: -1.12,
    percentChange: -0.59,
    high: 191.44,
    low: 187.55,
    volume: 29480000
  },
  {
    ticker: 'TSLA',
    name: 'Tesla, Inc.',
    category: 'EQUITY',
    sector: 'Automotive',
    price: 248.5,
    change: -4.18,
    percentChange: -1.65,
    high: 254.8,
    low: 246.15,
    volume: 67290000
  },
  {
    ticker: 'GOOGL',
    name: 'Alphabet Inc.',
    category: 'EQUITY',
    sector: 'Technology',
    price: 176.32,
    change: 0.84,
    percentChange: 0.48,
    high: 177.91,
    low: 174.88,
    volume: 19260000
  },
  {
    ticker: 'VOO',
    name: 'Vanguard S&P 500 ETF',
    category: 'ETF',
    sector: 'Broad Market',
    price: 457.91,
    change: -1.8,
    percentChange: -0.39,
    high: 461.2,
    low: 456.4,
    volume: 3160000
  },
  {
    ticker: 'QQQ',
    name: 'Invesco QQQ Trust',
    category: 'ETF',
    sector: 'Technology',
    price: 503.72,
    change: 2.14,
    percentChange: 0.43,
    high: 505.65,
    low: 499.8,
    volume: 42100000
  },
  {
    ticker: 'BND',
    name: 'Vanguard Total Bond Market ETF',
    category: 'ETF',
    sector: 'Fixed Income',
    price: 70.64,
    change: 0.34,
    percentChange: 0.48,
    high: 70.82,
    low: 70.21,
    volume: 4810000
  },
  {
    ticker: 'GLD',
    name: 'SPDR Gold Shares',
    category: 'ETF',
    sector: 'Commodities',
    price: 241.18,
    change: 1.02,
    percentChange: 0.42,
    high: 242.65,
    low: 239.7,
    volume: 7960000
  }
]

const timeframeSettings = {
  '1m': { seconds: 60, count: 120, volatility: 0.0007 },
  '5m': { seconds: 300, count: 120, volatility: 0.0012 },
  '15m': { seconds: 900, count: 120, volatility: 0.0018 },
  '30m': { seconds: 1800, count: 120, volatility: 0.0025 },
  '1H': { seconds: 3600, count: 120, volatility: 0.0035 },
  '4H': { seconds: 14400, count: 120, volatility: 0.006 },
  '1D': { seconds: 86400, count: 120, volatility: 0.012 },
  '1W': { seconds: 604800, count: 104, volatility: 0.025 },
  '1M': { seconds: 2592000, count: 60, volatility: 0.04 }
}

const findAsset = ticker =>
  marketAssets.find(asset => asset.ticker === String(ticker).toUpperCase())

const getAssets = () =>
  marketAssets.map(asset => ({
    ...asset,
    marketStatus: 'SIMULATED',
    dataMode: 'DEMO_SIMULATION'
  }))

const getAsset = ticker => {
  const asset = findAsset(ticker)
  return asset ? { ...asset, marketStatus: 'SIMULATED', dataMode: 'DEMO_SIMULATION' } : null
}

const makeRandom = seed => {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

const getCandles = (ticker, timeframe) => {
  const asset = findAsset(ticker)
  const settings = timeframeSettings[timeframe]
  if (!asset || !settings) return null

  const seed = [...asset.ticker].reduce(
    (total, character) => total * 31 + character.charCodeAt(0),
    7
  )
  const random = makeRandom(seed + settings.seconds)
  const now = Math.floor(Date.now() / 1000 / settings.seconds) * settings.seconds
  const candles = []
  let close = asset.price / (1 + asset.percentChange / 100)

  for (let index = 0; index < settings.count; index += 1) {
    const time = now - (settings.count - index) * settings.seconds
    const open = close
    const bias = (random() - 0.48) * settings.volatility
    const nextClose = Math.max(0.01, open * (1 + bias))
    const wick = settings.volatility * random() * 0.8
    const high = Math.max(open, nextClose) * (1 + wick)
    const low = Math.min(open, nextClose) * (1 - wick)
    const volume = Math.round(asset.volume / settings.count * (0.55 + random()))

    candles.push({
      time,
      open: Number(open.toFixed(4)),
      high: Number(high.toFixed(4)),
      low: Number(low.toFixed(4)),
      close: Number(nextClose.toFixed(4)),
      volume
    })
    close = nextClose
  }

  const last = candles[candles.length - 1]
  const adjustment = asset.price / last.close
  return {
    ticker: asset.ticker,
    timeframe,
    dataMode: 'DEMO_SIMULATION',
    disclaimer: 'Generated historical demo data; not live market prices.',
    candles: candles.map(candle => ({
      ...candle,
      open: Number((candle.open * adjustment).toFixed(4)),
      high: Number((candle.high * adjustment).toFixed(4)),
      low: Number((candle.low * adjustment).toFixed(4)),
      close: Number((candle.close * adjustment).toFixed(4))
    }))
  }
}

const getOrderBook = (ticker, currentPrice) => {
  const asset = findAsset(ticker)
  if (!asset) return null
  const price = Number.isFinite(Number(currentPrice))
    ? Number(currentPrice)
    : asset.price
  const seed = [...asset.ticker].reduce(
    (total, character) => total + character.charCodeAt(0),
    0
  )
  const spread = price * 0.0004
  let bidTotal = 0
  let askTotal = 0
  const bids = []
  const asks = []

  for (let level = 0; level < 8; level += 1) {
    const bidQuantity = Math.round(15 + ((seed * (level + 3)) % 175))
    const askQuantity = Math.round(15 + ((seed * (level + 7)) % 175))
    bidTotal += bidQuantity
    askTotal += askQuantity
    bids.push({
      price: Number((price - spread / 2 - level * spread * 0.7).toFixed(2)),
      quantity: bidQuantity,
      total: bidTotal
    })
    asks.push({
      price: Number((price + spread / 2 + level * spread * 0.7).toFixed(2)),
      quantity: askQuantity,
      total: askTotal
    })
  }

  return {
    ticker: asset.ticker,
    dataMode: 'SIMULATED_ORDER_BOOK',
    disclaimer: 'Illustrative simulated depth; not exchange liquidity.',
    bids,
    asks,
    spread: Number((asks[0].price - bids[0].price).toFixed(2))
  }
}

module.exports = {
  marketAssets,
  timeframeSettings,
  findAsset,
  getAssets,
  getAsset,
  getCandles,
  getOrderBook
}
