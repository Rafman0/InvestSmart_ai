require('dotenv').config({ path: './server/.env' });
const prisma = require('./server/src/config/prisma');

async function check() {
  try {
    const users = await prisma.user.findMany({
      select: { id: true, email: true, fullName: true, role: true, createdAt: true }
    });
    console.log('Database connected! Found users:', JSON.stringify(users, null, 2));
  } catch (err) {
    console.error('Database connection failed:', err);
  } finally {
    await prisma.$disconnect();
  }
}

check();
