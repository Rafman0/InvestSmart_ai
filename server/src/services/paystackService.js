const crypto = require('crypto')
const axios = require('axios')

const PAYSTACK_BASE_URL = 'https://api.paystack.co'

class PaystackError extends Error {
  constructor (message, status = 502, code = 'PAYSTACK_ERROR', details = null) {
    super(message)
    this.name = 'PaystackError'
    this.status = status
    this.code = code
    this.details = details
  }
}

const getPaystackConfig = () => ({
  secretKey: String(process.env.PAYSTACK_SECRET_KEY || '').trim(),
  publicKey: String(process.env.PAYSTACK_PUBLIC_KEY || '').trim(),
  callbackUrl: String(process.env.PAYSTACK_CALLBACK_URL || '').trim()
})

const isCurrencyConfigurationError = (message = '') => {
  const lower = String(message).toLowerCase()
  return (
    lower.includes('currency') &&
    (lower.includes('not supported') ||
      lower.includes('unsupported') ||
      lower.includes('invalid') ||
      lower.includes('merchant') ||
      lower.includes('disabled'))
  )
}

const createPaystackClient = (http = axios) => {
  const requireSecretKey = () => {
    const { secretKey } = getPaystackConfig()
    if (!secretKey) {
      throw new PaystackError(
        'Paystack is not configured. Set PAYSTACK_SECRET_KEY in your server environment.',
        503,
        'PAYSTACK_NOT_CONFIGURED'
      )
    }
    return secretKey
  }

  const initializeTransaction = async ({
    email,
    amountMinor,
    currency,
    reference,
    callbackUrl,
    metadata
  }) => {
    const secretKey = requireSecretKey()
    const resolvedCallback =
      callbackUrl ||
      getPaystackConfig().callbackUrl ||
      `${(process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim().replace(/\/$/, '')}/checkout/callback`

    try {
      const response = await http.post(
        `${PAYSTACK_BASE_URL}/transaction/initialize`,
        {
          email,
          amount: String(amountMinor),
          currency,
          reference,
          callback_url: resolvedCallback,
          metadata
        },
        {
          headers: {
            Authorization: `Bearer ${secretKey}`,
            'Content-Type': 'application/json'
          },
          timeout: 15000
        }
      )

      const payload = response?.data
      if (!payload?.status || !payload?.data?.authorization_url) {
        throw new PaystackError(
          payload?.message || 'Paystack did not return a checkout URL.',
          502,
          'PAYSTACK_INIT_FAILED',
          payload
        )
      }

      return {
        authorizationUrl: payload.data.authorization_url,
        accessCode: payload.data.access_code || null,
        reference: payload.data.reference || reference
      }
    } catch (error) {
      if (error instanceof PaystackError) throw error

      const status = error.response?.status || 502
      const paystackMessage =
        error.response?.data?.message || error.message || 'Paystack error'

      if (currency === 'USD' && isCurrencyConfigurationError(paystackMessage)) {
        throw new PaystackError(
          `Paystack rejected USD collection (${paystackMessage}). Enable USD collection on your Paystack merchant account or set PAYSTACK_CURRENCY (e.g., NGN, GHS, ZAR, KES) and PAYSTACK_USD_EXCHANGE_RATE in your backend environment so checkout displays and charges the exact converted amount.`,
          422,
          'PAYSTACK_CURRENCY_UNSUPPORTED',
          error.response?.data || null
        )
      }

      throw new PaystackError(
        `Unable to initialize Paystack checkout: ${paystackMessage}`,
        status >= 400 && status < 500 ? 422 : 502,
        'PAYSTACK_INIT_FAILED',
        error.response?.data || null
      )
    }
  }

  const verifyTransaction = async reference => {
    const secretKey = requireSecretKey()
    try {
      const response = await http.get(
        `${PAYSTACK_BASE_URL}/transaction/verify/${encodeURIComponent(reference)}`,
        {
          headers: {
            Authorization: `Bearer ${secretKey}`
          },
          timeout: 15000
        }
      )

      const payload = response?.data
      if (!payload?.status || !payload?.data) {
        throw new PaystackError(
          payload?.message || 'Unable to verify transaction with Paystack.',
          422,
          'PAYSTACK_VERIFY_FAILED',
          payload
        )
      }

      return payload.data
    } catch (error) {
      if (error instanceof PaystackError) throw error
      const status = error.response?.status || 502
      const paystackMessage =
        error.response?.data?.message || error.message || 'Paystack verify error'
      throw new PaystackError(
        `Paystack verification failed: ${paystackMessage}`,
        status >= 400 && status < 500 ? 422 : 502,
        'PAYSTACK_VERIFY_FAILED',
        error.response?.data || null
      )
    }
  }

  const verifyWebhookSignature = (rawBody, signatureHeader) => {
    const { secretKey } = getPaystackConfig()
    if (!secretKey) {
      throw new PaystackError(
        'PAYSTACK_SECRET_KEY is not configured for webhook verification.',
        503,
        'PAYSTACK_NOT_CONFIGURED'
      )
    }
    if (!signatureHeader || typeof signatureHeader !== 'string') {
      return false
    }

    const bufferBody = Buffer.isBuffer(rawBody)
      ? rawBody
      : Buffer.from(
          typeof rawBody === 'string' ? rawBody : JSON.stringify(rawBody || {}),
          'utf8'
        )
    const expected = crypto
      .createHmac('sha512', secretKey)
      .update(bufferBody)
      .digest('hex')

    const expectedBuf = Buffer.from(expected, 'utf8')
    const providedBuf = Buffer.from(signatureHeader.trim(), 'utf8')
    if (expectedBuf.length !== providedBuf.length) {
      return false
    }
    return crypto.timingSafeEqual(expectedBuf, providedBuf)
  }

  return {
    getPaystackConfig,
    initializeTransaction,
    verifyTransaction,
    verifyWebhookSignature
  }
}

module.exports = {
  PaystackError,
  getPaystackConfig,
  createPaystackClient,
  ...createPaystackClient()
}
