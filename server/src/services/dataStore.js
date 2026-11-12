const bcrypt = require('bcryptjs')

const users = []
const lessons = [
  {
    id: 'lesson-intro-1',
    title: 'Introduction to Investing',
    slug: 'introduction-to-investing',
    description:
      'Build the foundation for understanding what investing is and why it matters.',
    difficulty: 'BEGINNER',
    estimatedMinutes: 8,
    content:
      'Investing means allocating money toward assets that may increase in value over time. The goal is not instant money but long-term wealth creation through compounding, patience, and informed decision-making.',
    keyTakeaways: [
      'Investing grows wealth over time',
      'Compounding rewards consistency',
      'Education reduces risk'
    ],
    category: 'Introduction to Investing'
  },
  {
    id: 'lesson-intro-2',
    title: 'Understanding the Stock Market',
    slug: 'understanding-the-stock-market',
    description:
      'Learn how companies raise capital and how stocks trade in public markets.',
    difficulty: 'BEGINNER',
    estimatedMinutes: 10,
    content:
      'Stock markets are places where investors buy ownership stakes in companies. Prices move based on supply, demand, earnings, and economic conditions.',
    keyTakeaways: [
      'Stocks represent ownership',
      'Prices move with company performance',
      'Markets can be volatile'
    ],
    category: 'Understanding the Stock Market'
  },
  {
    id: 'lesson-intro-3',
    title: 'Compound Interest',
    slug: 'compound-interest',
    description:
      'Understand how returns can accelerate when gains are reinvested over time.',
    difficulty: 'BEGINNER',
    estimatedMinutes: 7,
    content:
      'Compound interest means earning returns on both your original amount and prior gains. Time is a powerful ally because early savings can grow exponentially.',
    keyTakeaways: [
      'Time compounds returns',
      'Reinvestment matters',
      'Small consistent actions matter'
    ],
    category: 'Compound Interest'
  }
]

const quizQuestions = [
  {
    id: 'q1',
    category: 'Fundamentals',
    question: 'What does diversification help reduce?',
    options: [
      'Investment fees',
      'Company-specific risk',
      'Tax liability',
      'Inflation'
    ],
    correctIndex: 1,
    explanation:
      'Diversification spreads capital across different investments, reducing the impact of a single investment performing poorly.'
  },
  {
    id: 'q2',
    category: 'Fundamentals',
    question: 'Compound interest is best described as:',
    options: [
      'Simple yearly interest only',
      'Interest earned on both principal and prior interest',
      'A guaranteed investment return',
      'A stock market index'
    ],
    correctIndex: 1,
    explanation:
      'Compound interest allows gains to generate future gains, which grows wealth faster over time.'
  }
]

const news = [
  {
    id: 'news-1',
    title: 'Global markets steady as investors watch inflation data',
    summary:
      'Investors continue to assess macroeconomic signals and valuations.',
    source: 'Market Daily',
    category: 'Macro',
    publishedAt: '2026-11-09T10:00:00Z'
  },
  {
    id: 'news-2',
    title: 'Tech sector gains as earnings expectations improve',
    summary:
      'Large-cap technology companies attract attention due to resilient demand and margins.',
    source: 'Finance Brief',
    category: 'Technology',
    publishedAt: '2026-11-09T09:30:00Z'
  },
  {
    id: 'news-3',
    title: 'Bond yields fluctuate amid central bank commentary',
    summary:
      'Investors expect policy guidance to remain data dependent in the short term.',
    source: 'Capital Journal',
    category: 'Fixed Income',
    publishedAt: '2026-11-09T08:15:00Z'
  }
]

const articles = [
  {
    id: 'article-1',
    title: 'Budgeting basics for beginners',
    category: 'Budgeting',
    excerpt:
      'A simple framework to track income and expenses before investing.',
    content:
      'Start by creating a spending plan, separating needs from wants, and building a small emergency fund before increasing investments.'
  },
  {
    id: 'article-2',
    title: 'Emergency funds and cash safety',
    category: 'Saving',
    excerpt:
      'Keep liquidity available for unexpected events without abandoning long-term goals.',
    content:
      'An emergency fund reduces the need to sell investments in a bad market, which can damage long-term plans.'
  }
]

const marketAssets = [
  {
    id: 'asset-1',
    name: 'Apple Inc.',
    ticker: 'AAPL',
    price: 220.36,
    change: 1.25,
    percentChange: 0.57
  },
  {
    id: 'asset-2',
    name: 'Microsoft',
    ticker: 'MSFT',
    price: 440.78,
    change: 3.1,
    percentChange: 0.71
  },
  {
    id: 'asset-3',
    name: 'Vanguard S&P 500 ETF',
    ticker: 'VOO',
    price: 457.91,
    change: -1.8,
    percentChange: -0.39
  },
  {
    id: 'asset-4',
    name: 'US Treasury Bond ETF',
    ticker: 'BND',
    price: 70.64,
    change: 0.34,
    percentChange: 0.48
  }
]

const getSeedUser = async () => ({
  id: 'seed-user',
  fullName: 'Avery Stone',
  email: 'demo@investsmart.ai',
  role: 'USER',
  passwordHash: await bcrypt.hash('Password123!', 10),
  wallets: [{ id: 'wallet-1', startingBalance: 15000, currentBalance: 15000 }],
  holdings: [],
  lessonProgress: []
})

const seedDemoUser = async () => {
  const seedUser = await getSeedUser()
  if (!users.some(user => user.email === seedUser.email)) {
    users.push(seedUser)
  }
}

seedDemoUser()

const findUserByEmail = email =>
  users.find(user => user.email.toLowerCase() === email.toLowerCase())
const findUserById = id => users.find(user => user.id === id)

const createUser = async ({ fullName, email, password }) => {
  const passwordHash = await bcrypt.hash(password, 10)
  const newUser = {
    id: `user-${Date.now()}`,
    fullName,
    email,
    role: 'USER',
    passwordHash,
    wallets: [
      {
        id: `wallet-${Date.now()}`,
        startingBalance: 15000,
        currentBalance: 15000
      }
    ],
    holdings: [],
    lessonProgress: []
  }
  users.push(newUser)
  return newUser
}

const getUserDashboard = userId => {
  const user = findUserById(userId)
  if (!user) return null

  const totalValue =
    (user.wallets?.[0]?.currentBalance || 0) +
    (user.holdings || []).reduce(
      (sum, holding) => sum + holding.quantity * holding.avgCost,
      0
    )

  return {
    welcome: `Welcome back, ${user.fullName.split(' ')[0]}!`,
    stats: {
      lessonsCompleted: user.lessonProgress.filter(item => item.completed)
        .length,
      quizPerformance: 83,
      portfolioBalance: user.wallets?.[0]?.currentBalance || 0,
      learningStreak: 7,
      progress: 68
    },
    portfolio: {
      value: totalValue,
      pnl: 245.67,
      percent: 1.8,
      range: '1M'
    },
    marketNews: news,
    assets: marketAssets,
    lessons: lessons.map(lesson => ({
      ...lesson,
      completed: !!user.lessonProgress.find(
        p => p.lessonId === lesson.id && p.completed
      )
    }))
  }
}

const getLessons = userId => {
  const user = findUserById(userId)
  return lessons.map(lesson => ({
    ...lesson,
    completed: !!user?.lessonProgress.find(
      p => p.lessonId === lesson.id && p.completed
    )
  }))
}

const markLessonComplete = (userId, lessonId) => {
  const user = findUserById(userId)
  if (!user) return null

  const existing = user.lessonProgress.find(p => p.lessonId === lessonId)
  if (existing) {
    existing.completed = true
    existing.completedAt = new Date().toISOString()
    return existing
  }

  const progress = {
    lessonId,
    completed: true,
    startedAt: new Date().toISOString(),
    completedAt: new Date().toISOString()
  }
  user.lessonProgress.push(progress)
  return progress
}

const getQuizzes = () =>
  quizQuestions.map(question => ({
    ...question,
    options: question.options
  }))

const submitQuiz = (userId, payload) => {
  const user = findUserById(userId)
  if (!user) return null

  let correct = 0
  const results = quizQuestions.map(question => {
    const selectedIndex = payload.answers[question.id] ?? null
    const isCorrect = selectedIndex === question.correctIndex
    if (isCorrect) correct += 1
    return {
      questionId: question.id,
      correct,
      selectedIndex,
      explanation: question.explanation,
      isCorrect
    }
  })

  const percentage = (correct / quizQuestions.length) * 100

  return {
    totalQuestions: quizQuestions.length,
    correctAnswers: correct,
    incorrectAnswers: quizQuestions.length - correct,
    score: percentage,
    results
  }
}

const getNews = () => news

const getArticles = () => articles

const getSimulator = userId => {
  const user = findUserById(userId)
  return {
    wallet: user?.wallets?.[0] || { currentBalance: 15000 },
    assets: marketAssets,
    holdings: user?.holdings || []
  }
}

const executeTrade = (userId, trade) => {
  const user = findUserById(userId)
  if (!user) return null
  const asset = marketAssets.find(item => item.ticker === trade.ticker)
  if (!asset) return null

  const currentBalance = user.wallets[0].currentBalance
  const totalCost = asset.price * trade.quantity
  if (trade.type === 'BUY' && currentBalance < totalCost) {
    throw new Error('Insufficient virtual balance.')
  }

  const existing = user.holdings.find(
    holding => holding.ticker === trade.ticker
  )
  if (trade.type === 'BUY') {
    const nextQuantity = (existing?.quantity || 0) + trade.quantity
    const nextAvgCost = existing
      ? (existing.quantity * existing.avgCost + totalCost) / nextQuantity
      : totalCost / trade.quantity
    if (existing) {
      existing.quantity = nextQuantity
      existing.avgCost = nextAvgCost
    } else {
      user.holdings.push({
        ticker: trade.ticker,
        quantity: trade.quantity,
        avgCost: asset.price
      })
    }
    user.wallets[0].currentBalance = currentBalance - totalCost
  } else {
    if (!existing || existing.quantity < trade.quantity) {
      throw new Error('You do not own enough shares to sell.')
    }
    existing.quantity -= trade.quantity
    user.wallets[0].currentBalance = currentBalance + totalCost
  }

  return { success: true, balance: user.wallets[0].currentBalance }
}

const getAdminStats = () => ({
  totalUsers: users.length,
  activeLessons: lessons.length,
  quizCount: quizQuestions.length,
  marketNewsCount: news.length,
  revenue: '$0.00',
  conversions: 12
})

module.exports = {
  users,
  getSeedUser,
  findUserByEmail,
  findUserById,
  createUser,
  getUserDashboard,
  getLessons,
  markLessonComplete,
  getQuizzes,
  submitQuiz,
  getNews,
  getArticles,
  getSimulator,
  executeTrade,
  getAdminStats,
  marketAssets
}
