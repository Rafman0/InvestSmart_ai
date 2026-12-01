const app = require('./app')
const prisma = require('./config/prisma')
const marketSimulation = require('./services/marketSimulation')
const trading = require('./services/tradingService')
const { syncPlans } = require('./services/subscriptionService')

const PORT = process.env.PORT || 5000

const INITIAL_RETRY_DELAY_MS = 2000
const BACKGROUND_RETRY_DELAY_MS = 10000
const INITIAL_MAX_RETRIES = 5

const startServer = () => {
  let shuttingDown = false
  let retryTimer

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`InvestSmart AI API listening on http://localhost:${PORT}`)
  })

  const initializeServices = async (attempt = 1) => {
    if (shuttingDown) return
    try {
      await prisma.$connect()
      await syncPlans()
      await marketSimulation.start({
        afterTick: trading.processOpenOrdersForAllUsers
      })
      console.log('PostgreSQL connected and simulated market started.')
    } catch (error) {
      if (shuttingDown) return
      const phase =
        attempt <= INITIAL_MAX_RETRIES
          ? `attempt ${attempt}/${INITIAL_MAX_RETRIES}`
          : `background retry #${attempt - INITIAL_MAX_RETRIES}`
      console.warn(
        `Database/market simulation initialization ${phase} failed: ${error.message}`
      )
      if (attempt === INITIAL_MAX_RETRIES) {
        console.error(
          'Could not initialize PostgreSQL or the simulated market; continuing in degraded mode and retrying in the background.',
          error
        )
      }
      const delay =
        attempt < INITIAL_MAX_RETRIES
          ? INITIAL_RETRY_DELAY_MS
          : BACKGROUND_RETRY_DELAY_MS
      retryTimer = setTimeout(() => {
        initializeServices(attempt + 1)
      }, delay)
      retryTimer.unref?.()
    }
  }

  initializeServices()

  const shutdown = () => {
    shuttingDown = true
    if (retryTimer) clearTimeout(retryTimer)
    marketSimulation.stop()
    server.close(async () => {
      await prisma.$disconnect()
    })
  }
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
}

startServer()
