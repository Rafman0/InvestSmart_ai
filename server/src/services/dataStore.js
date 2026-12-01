const prisma = require('../config/prisma')
const tradingService = require('./tradingService')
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
  },
  {
    id: 'lesson-int-1',
    title: 'Portfolio Diversification & Asset Allocation',
    slug: 'portfolio-diversification-asset-allocation',
    description:
      'Design balanced allocations across equities, ETFs, and fixed income to manage volatility.',
    difficulty: 'INTERMEDIATE',
    estimatedMinutes: 12,
    content:
      'Asset allocation determines how your capital is split across uncorrelated asset classes. Combining broad equity ETFs with defensive bond exposure helps smooth drawdowns without abandoning long-term growth.',
    keyTakeaways: [
      'Correlation drives diversification benefit',
      'Rebalancing enforces buy-low, sell-high discipline',
      'Risk tolerance should match time horizon'
    ],
    category: 'Portfolio Strategy'
  },
  {
    id: 'lesson-int-2',
    title: 'Reading Financial Statements & Valuation Multiples',
    slug: 'reading-financial-statements-valuation-multiples',
    description:
      'Evaluate revenue quality, operating margins, cash flow, and P/E ratios with confidence.',
    difficulty: 'INTERMEDIATE',
    estimatedMinutes: 15,
    content:
      'Price alone never tells you if a stock is cheap or expensive. Comparing enterprise value, free cash flow conversion, and earnings growth against sector peers reveals whether expectations are realistic.',
    keyTakeaways: [
      'Free cash flow validates accounting profit',
      'Valuation multiples depend on growth and risk',
      'Compare margins across industry peers'
    ],
    category: 'Fundamental Analysis'
  },
  {
    id: 'lesson-adv-1',
    title: 'Macro Cycles, Yield Curves & Risk-Adjusted Returns',
    slug: 'macro-cycles-yield-curves-risk-adjusted-returns',
    description:
      'Analyze interest-rate regimes, Sharpe ratios, and drawdown control across market cycles.',
    difficulty: 'ADVANCED',
    estimatedMinutes: 18,
    content:
      'Interest-rate expectations reprice long-duration assets first. Measuring Sharpe ratio, maximum drawdown, and sector cyclicality helps serious learners understand why two portfolios with identical returns carry very different risks.',
    keyTakeaways: [
      'Yield curve shifts signal changing growth expectations',
      'Risk-adjusted return matters more than raw return',
      'Position sizing protects capital during regime shifts'
    ],
    category: 'Macro & Portfolio Risk'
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

const ensureLessons = async () =>
  prisma.$transaction(async tx => {
    const savedIds = new Map()
    for (const lesson of lessons) {
      const category = await tx.lessonCategory.upsert({
        where: { name: lesson.category },
        create: { name: lesson.category },
        update: {}
      })
      const savedLesson = await tx.lesson.upsert({
        where: { slug: lesson.slug },
        create: {
          id: lesson.id,
          title: lesson.title,
          slug: lesson.slug,
          description: lesson.description,
          difficulty: lesson.difficulty,
          estimatedMinutes: lesson.estimatedMinutes,
          content: lesson.content,
          keyTakeaways: lesson.keyTakeaways,
          categoryId: category.id
        },
        update: {
          title: lesson.title,
          description: lesson.description,
          difficulty: lesson.difficulty,
          estimatedMinutes: lesson.estimatedMinutes,
          content: lesson.content,
          keyTakeaways: lesson.keyTakeaways,
          categoryId: category.id
        }
      })
      savedIds.set(lesson.id, savedLesson.id)
    }
    return savedIds
  })

const ensureQuizQuestions = async () =>
  prisma.$transaction(async tx => {
    const category = await tx.quizCategory.upsert({
      where: { name: 'Fundamentals' },
      create: { name: 'Fundamentals' },
      update: {}
    })
    for (const question of quizQuestions) {
      await tx.quizQuestion.upsert({
        where: { id: question.id },
        create: {
          id: question.id,
          categoryId: category.id,
          question: question.question,
          difficulty: 'BEGINNER',
          explanation: question.explanation
        },
        update: {
          categoryId: category.id,
          question: question.question,
          difficulty: 'BEGINNER',
          explanation: question.explanation
        }
      })
      for (const [index, text] of question.options.entries()) {
        await tx.quizOption.upsert({
          where: { id: `${question.id}-option-${index}` },
          create: {
            id: `${question.id}-option-${index}`,
            questionId: question.id,
            text,
            isCorrect: index === question.correctIndex
          },
          update: {
            questionId: question.id,
            text,
            isCorrect: index === question.correctIndex
          }
        })
      }
    }
  })

const getLessons = async (userId, activePlanCode = 'STARTER') => {
  const savedIds = await ensureLessons()
  const completedLessons = await prisma.lessonProgress.findMany({
    where: { userId, completed: true },
    select: { lessonId: true }
  })
  const completedIds = new Set(
    completedLessons.map(progress => progress.lessonId)
  )
  const canAccessAdvancedLessons =
    activePlanCode === 'INTERMEDIATE' || activePlanCode === 'ADVANCED'

  return lessons.map(lesson => {
    const id = savedIds.get(lesson.id)
    const requiresIntermediate = lesson.difficulty !== 'BEGINNER'
    const locked = requiresIntermediate && !canAccessAdvancedLessons

    if (locked) {
      return {
        id,
        title: lesson.title,
        slug: lesson.slug,
        description: lesson.description,
        difficulty: lesson.difficulty,
        estimatedMinutes: lesson.estimatedMinutes,
        category: lesson.category,
        completed: false,
        locked: true,
        requiredPlan: 'INTERMEDIATE',
        content: null,
        keyTakeaways: []
      }
    }

    return {
      ...lesson,
      id,
      completed: completedIds.has(id),
      locked: false,
      requiredPlan: requiresIntermediate ? 'INTERMEDIATE' : 'STARTER'
    }
  })
}

const markLessonComplete = async (userId, lessonId, activePlanCode = 'STARTER') => {
  const savedIds = await ensureLessons()
  const matchedLesson = lessons.find(
    l => l.id === lessonId || savedIds.get(l.id) === lessonId
  )
  const savedLessonId = matchedLesson ? savedIds.get(matchedLesson.id) : null
  if (!savedLessonId || !matchedLesson) return null

  const canAccessAdvancedLessons =
    activePlanCode === 'INTERMEDIATE' || activePlanCode === 'ADVANCED'
  if (matchedLesson.difficulty !== 'BEGINNER' && !canAccessAdvancedLessons) {
    const error = new Error(
      'Upgrade to Intermediate or Advanced to access and complete intermediate/advanced lessons.'
    )
    error.status = 403
    error.code = 'PLAN_UPGRADE_REQUIRED'
    error.requiredPlan = 'INTERMEDIATE'
    throw error
  }

  return prisma.lessonProgress.upsert({
    where: {
      userId_lessonId: { userId, lessonId: savedLessonId }
    },
    create: {
      userId,
      lessonId: savedLessonId,
      completed: true,
      completedAt: new Date()
    },
    update: { completed: true, completedAt: new Date() }
  })
}

const getQuizzes = async () => {
  await ensureQuizQuestions()
  return quizQuestions.map(question => ({
    ...question,
    options: question.options
  }))
}

const submitQuiz = async (userId, payload) => {
  await ensureQuizQuestions()

  let correct = 0
  const results = quizQuestions.map(question => {
    const rawIndex = payload.answers?.[question.id]
    const selectedIndex =
      Number.isInteger(rawIndex) &&
      rawIndex >= 0 &&
      rawIndex < question.options.length
        ? rawIndex
        : null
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
  await prisma.quizAttempt.create({
    data: {
      userId,
      score: correct,
      total: quizQuestions.length,
      percentage,
      answers: {
        create: results.map(result => ({
          questionId: result.questionId,
          selectedOptionId:
            result.selectedIndex === null
              ? null
              : `${result.questionId}-option-${result.selectedIndex}`,
          isCorrect: result.isCorrect
        }))
      }
    }
  })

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

const getUserDashboard = async (user, activePlanCode = 'NONE') => {
  const account = await tradingService.getAccount(user)
  const [userLessons, attempts, snapshots, completedProgress] =
    await Promise.all([
      getLessons(user.id, activePlanCode),
      prisma.quizAttempt.findMany({
        where: { userId: user.id },
        select: { percentage: true }
      }),
      prisma.portfolioSnapshot.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'asc' },
        take: 100
      }),
      prisma.lessonProgress.findMany({
        where: {
          userId: user.id,
          completed: true,
          completedAt: { not: null }
        },
        select: { completedAt: true },
        orderBy: { completedAt: 'desc' }
      })
    ])
  const averageQuizScore = attempts.length
    ? attempts.reduce((sum, attempt) => sum + attempt.percentage, 0) /
      attempts.length
    : 0
  const completedDates = new Set(
    completedProgress.map(progress =>
      progress.completedAt.toISOString().slice(0, 10)
    )
  )
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setUTCDate(yesterday.getUTCDate() - 1)
  let streakDate = completedDates.has(today.toISOString().slice(0, 10))
    ? today
    : completedDates.has(yesterday.toISOString().slice(0, 10))
      ? yesterday
      : null
  let learningStreak = 0
  while (
    streakDate &&
    completedDates.has(streakDate.toISOString().slice(0, 10))
  ) {
    learningStreak += 1
    streakDate = new Date(streakDate)
    streakDate.setUTCDate(streakDate.getUTCDate() - 1)
  }
  const portfolioPercent = account.startingBalance
    ? Number(
        ((account.totalPnl / account.startingBalance) * 100).toFixed(2)
      )
    : 0
  const completedCount = userLessons.filter(lesson => lesson.completed).length

  return {
    welcome: `Welcome back, ${user.fullName.split(' ')[0]}!`,
    stats: {
      lessonsCompleted: completedCount,
      quizPerformance: Number(averageQuizScore.toFixed(0)),
      portfolioBalance: account.availableCash,
      learningStreak,
      progress: userLessons.length
        ? Math.round((completedCount / userLessons.length) * 100)
        : 0
    },
    portfolio: {
      value: account.totalValue,
      pnl: account.totalPnl,
      percent: portfolioPercent,
      range: '1M',
      history: snapshots.map(snapshot => ({
        name: snapshot.createdAt.toLocaleDateString(),
        value: Number(snapshot.value)
      }))
    },
    marketNews: news,
    assets: marketAssets,
    lessons: userLessons
  }
}

const getAdminStats = async () => ({
  totalUsers: await prisma.user.count(),
  activeLessons: lessons.length,
  quizCount: quizQuestions.length,
  marketNewsCount: news.length,
  revenue: '$0.00',
  conversions: 12
})

module.exports = {
  getUserDashboard,
  getLessons,
  markLessonComplete,
  getQuizzes,
  submitQuiz,
  getNews,
  getArticles,
  getAdminStats,
  marketAssets
}
