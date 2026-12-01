const SESSION_COOKIE_NAME = 'investsmart_session'
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET
  if (!secret || secret === 'replace-with-secure-jwt-secret') {
    throw new Error('Set JWT_SECRET in the server environment.')
  }
  if (process.env.NODE_ENV === 'production' && secret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters in production.')
  }
  return secret
}

const sessionCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  path: '/',
  maxAge: SESSION_TTL_SECONDS * 1000
})

module.exports = {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  getJwtSecret,
  sessionCookieOptions
}
