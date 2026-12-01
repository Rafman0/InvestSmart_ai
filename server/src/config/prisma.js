const { PrismaClient } = require('@prisma/client')

const getDatabaseUrl = () => {
  const url = process.env.DATABASE_URL
  if (!url) return undefined
  // On Windows, localhost can resolve to IPv6 (::1) which PostgreSQL might not listen on.
  // Normalizing @localhost: to @127.0.0.1: ensures reliable connection.
  if (url.includes('@localhost:')) {
    return url.replace('@localhost:', '@127.0.0.1:')
  }
  return url
}

const dbUrl = getDatabaseUrl()
const prisma = new PrismaClient(
  dbUrl ? { datasources: { db: { url: dbUrl } } } : undefined
)

module.exports = prisma
