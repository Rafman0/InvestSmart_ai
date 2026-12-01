# InvestSmart AI

InvestSmart AI is a beginner-friendly financial education platform built with React, Vite, Express, Prisma, and PostgreSQL-ready architecture. It includes a landing page, authentication, dashboard, lessons, quizzes, AI tutor, market news section, simulator, personal finance education, and admin dashboard scaffolding.

## Tech stack

- Frontend: React 19, Vite, Bootstrap 5, Recharts, Lucide icons
- Backend: Node.js, Express, JWT, bcryptjs, Helmet, rate limiting
- Database: Prisma schema prepared for PostgreSQL
- AI: OpenAI integration with safe educational fallback

## Quick start

### 1) Frontend

```bash
cd client
npm install
npm run dev
```

### 2) Backend

```bash
cd server
npm install
cp .env.example .env
npm run prisma:generate
npm run prisma:deploy
node src/server.js
```

Configure `DATABASE_URL` to point to a running PostgreSQL database before applying migrations. Set `VIRTUAL_STARTING_BALANCE` to choose the starting paper-trading balance for new accounts. Virtual orders, positions, trade history, simulated quotes, and OHLCV candles are stored with Prisma. The simulator updates persisted prices every 10 seconds by default; `MARKET_SIMULATION_INTERVAL_MS` can change the interval (minimum 1000 ms), and `MARKET_SIMULATION_SEED` can make a run reproducible. These are generated demo prices, not live market data or brokerage orders.

## Demo login

- Email: demo@investsmart.ai
- Password: Password123!

## Important notes

- The backend uses JWT-based auth and bcrypt password hashing.
- AI responses are educational only and avoid personalized financial advice.
- The simulator is clearly a virtual environment with no real trading.
- The project is structured to support Render deployment and PostgreSQL hosting when configured.
