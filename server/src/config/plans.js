const crypto = require('crypto')

const DEFAULT_STARTER_AI_LIMIT = 25

const getStarterAiMonthlyLimit = () => {
  const raw = process.env.FINLEY_STARTER_MONTHLY_LIMIT
  if (raw === undefined || raw === '') return DEFAULT_STARTER_AI_LIMIT
  const parsed = Number(raw)
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(
      'FINLEY_STARTER_MONTHLY_LIMIT must be a positive integer.'
    )
  }
  return parsed
}

const PLAN_TIER_RANK = {
  NONE: 0,
  STARTER: 1,
  INTERMEDIATE: 2,
  ADVANCED: 3
}

const getPlanCatalog = (starterLimitOverride = null) => {
  const starterLimit =
    Number.isInteger(starterLimitOverride) && starterLimitOverride > 0
      ? starterLimitOverride
      : getStarterAiMonthlyLimit()

  return [
    {
      code: 'STARTER',
      name: 'Starter',
      monthlyPriceUsdCents: 200,
      monthlyPriceUsd: 2,
      billingInterval: 'MONTHLY',
      aiMonthlyLimit: starterLimit,
      isRecommended: false,
      sortOrder: 1,
      description: 'For beginners who want to understand money and investing.',
      benefits: [
        'AI financial tutor (limited monthly questions).',
        'Beginner investment lessons.',
        'Basic virtual trading simulator.',
        'Weekly investment quizzes.',
        'Personal finance lessons.',
        'Learning progress tracker.'
      ]
    },
    {
      code: 'INTERMEDIATE',
      name: 'Intermediate',
      monthlyPriceUsdCents: 500,
      monthlyPriceUsd: 5,
      billingInterval: 'MONTHLY',
      aiMonthlyLimit: 200,
      isRecommended: true,
      sortOrder: 2,
      description:
        'For learners who want to develop stronger financial and investment knowledge.',
      benefits: [
        '200 AI tutor questions per month.',
        'Intermediate and advanced lessons.',
        'Advanced virtual trading simulator.',
        'AI market news explanations.',
        'Personalised learning paths.',
        'Detailed quiz performance reports.',
        'Investment terminology library.',
        'Monthly financial knowledge challenges.'
      ]
    },
    {
      code: 'ADVANCED',
      name: 'Advanced',
      monthlyPriceUsdCents: 1000,
      monthlyPriceUsd: 10,
      billingInterval: 'MONTHLY',
      aiMonthlyLimit: 500,
      isRecommended: false,
      sortOrder: 3,
      description:
        'For serious learners who want a more advanced financial learning experience.',
      benefits: [
        '500 AI tutor questions per month.',
        'Advanced AI financial learning assistant.',
        'Advanced market analysis explanations.',
        'Multiple virtual portfolios.',
        'Advanced trading performance reports.',
        'Specialised financial education courses.',
        'Downloadable learning materials.',
        'Exclusive financial knowledge challenges.',
        'Priority customer support.'
      ]
    }
  ]
}

const getCurrencyConfig = () => {
  const currency = String(process.env.PAYSTACK_CURRENCY || 'USD')
    .trim()
    .toUpperCase()

  if (!/^[A-Z]{3}$/.test(currency)) {
    return {
      valid: false,
      currency,
      exchangeRate: null,
      error:
        'PAYSTACK_CURRENCY must be a valid 3-letter ISO currency code (for example USD, NGN, GHS, ZAR, or KES).'
    }
  }

  if (currency === 'USD') {
    return {
      valid: true,
      currency: 'USD',
      exchangeRate: 1,
      error: null
    }
  }

  const rawRate = process.env.PAYSTACK_USD_EXCHANGE_RATE
  const rate = Number(rawRate)
  if (!rawRate || !Number.isFinite(rate) || rate <= 0) {
    return {
      valid: false,
      currency,
      exchangeRate: null,
      error: `PAYSTACK_CURRENCY is set to ${currency}, but PAYSTACK_USD_EXCHANGE_RATE is missing or invalid. Set PAYSTACK_USD_EXCHANGE_RATE to the ${currency} amount per 1 USD so checkout charges match the USD plan pricing.`
    }
  }

  return {
    valid: true,
    currency,
    exchangeRate: rate,
    error: null
  }
}

const calculateChargeForPlan = (plan, currencyConfig = getCurrencyConfig()) => {
  if (!currencyConfig.valid) {
    return {
      valid: false,
      error: currencyConfig.error,
      currency: currencyConfig.currency,
      usdPriceCents: plan.monthlyPriceUsdCents,
      amountMinor: null,
      amountMajor: null,
      exchangeRate: null
    }
  }

  const usdMajor = plan.monthlyPriceUsdCents / 100
  const amountMajor = Number(
    (usdMajor * currencyConfig.exchangeRate).toFixed(2)
  )
  const amountMinor = Math.round(amountMajor * 100)

  return {
    valid: true,
    error: null,
    currency: currencyConfig.currency,
    usdPriceCents: plan.monthlyPriceUsdCents,
    usdAmountMajor: usdMajor,
    amountMinor,
    amountMajor,
    exchangeRate: currencyConfig.exchangeRate
  }
}

const addOneMonthUtc = date => {
  const start = new Date(date)
  const targetMonth = start.getUTCMonth() + 1
  const next = new Date(start)
  next.setUTCMonth(targetMonth)
  if (next.getUTCMonth() !== targetMonth % 12) {
    next.setUTCDate(0)
  }
  return next
}

const generatePaymentReference = planCode =>
  `ISA-${planCode}-${Date.now().toString(36).toUpperCase()}-${crypto
    .randomBytes(4)
    .toString('hex')
    .toUpperCase()}`

module.exports = {
  DEFAULT_STARTER_AI_LIMIT,
  PLAN_TIER_RANK,
  getStarterAiMonthlyLimit,
  getPlanCatalog,
  getCurrencyConfig,
  calculateChargeForPlan,
  addOneMonthUtc,
  generatePaymentReference
}
