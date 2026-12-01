const test = require('node:test')
const assert = require('node:assert/strict')
const marketData = require('../src/services/marketData')
const {
  createRandomGenerator,
  nextSimulatedPrice
} = require('../src/services/marketSimulation')
const { TradingError, createOrder } = require('../src/services/tradingService')

test('demo assets have unique symbols and explicit simulation metadata', () => {
  const assets = marketData.getAssets()
  const tickers = assets.map(asset => asset.ticker)

  assert.ok(assets.length >= 8)
  assert.equal(new Set(tickers).size, tickers.length)
  assert.ok(assets.every(asset => asset.dataMode === 'DEMO_SIMULATION'))
})

test('generated candles are ordered OHLCV bars ending at the demo quote', () => {
  for (const timeframe of Object.keys(marketData.timeframeSettings)) {
    const result = marketData.getCandles('AAPL', timeframe)
    assert.ok(result)
    assert.match(result.disclaimer, /not live market prices/)
    assert.ok(result.candles.length > 50)

    for (let index = 0; index < result.candles.length; index += 1) {
      const candle = result.candles[index]
      assert.ok(candle.high >= Math.max(candle.open, candle.close))
      assert.ok(candle.low <= Math.min(candle.open, candle.close))
      assert.ok(candle.volume > 0)
      if (index > 0) {
        assert.ok(result.candles[index - 1].time < candle.time)
      }
    }

    assert.equal(
      result.candles.at(-1).close,
      marketData.findAsset('AAPL').price,
    )
  }
})

test('simulated order book labels illustrative liquidity and provides a spread', () => {
  const book = marketData.getOrderBook('MSFT')

  assert.equal(book.dataMode, 'SIMULATED_ORDER_BOOK')
  assert.match(book.disclaimer, /not exchange liquidity/)
  assert.equal(book.bids.length, 8)
  assert.equal(book.asks.length, 8)
  assert.ok(book.spread > 0)
})

test('simulated quotes move deterministically within a bounded tick', () => {
  const firstRandom = createRandomGenerator(123)
  const secondRandom = createRandomGenerator(123)
  const firstPrice = nextSimulatedPrice(220.36, firstRandom)
  const matchingPrice = nextSimulatedPrice(220.36, secondRandom)

  assert.equal(firstPrice.toString(), matchingPrice.toString())
  assert.notEqual(firstPrice.toString(), '220.36')
  assert.ok(firstPrice.gt(220.36 * 0.9985))
  assert.ok(firstPrice.lt(220.36 * 1.0015))
})

test('invalid simulated orders are rejected before database access', async () => {
  await assert.rejects(
    createOrder(
      { id: 'test-user', email: 'test@example.com' },
      {
        ticker: 'AAPL',
        side: 'BUY',
        type: 'MARKET',
        quantity: 0,
        idempotencyKey: 'order-key-123'
      },
    ),
    error => error instanceof TradingError && error.status === 400,
  )

  await assert.rejects(
    createOrder(
      { id: 'test-user', email: 'test@example.com' },
      {
        ticker: 'AAPL',
        side: 'BUY',
        type: 'LIMIT',
        quantity: 1,
        limitPrice: 'not-a-price',
        idempotencyKey: 'order-key-456'
      },
    ),
    error => error instanceof TradingError && error.status === 400,
  )
})
