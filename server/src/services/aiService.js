const OpenAI = require('openai')

const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null

async function getTutorResponse (message, { advanced = false } = {}) {
  if (!openai) {
    const depthSuffix = advanced
      ? ' Advanced breakdown: compare risk-adjusted return, valuation multiples, diversification impact, and downside scenarios before allocating capital.'
      : ''
    return {
      assistantName: 'Finley AI',
      mode: advanced ? 'ADVANCED' : 'STANDARD',
      answer: `Finley AI (demo educational mode — no OpenAI API key configured): Regarding "${message}", focus on the underlying fundamentals, diversification, time horizon, and risk tolerance before making any decision.${depthSuffix} Educational guidance only, not personalized financial advice.`
    }
  }

  const systemPrompt = advanced
    ? 'You are Finley AI, the advanced financial education assistant for InvestSmart AI. Provide structured, thorough educational breakdowns covering core concepts, risk/reward trade-offs, portfolio context, and common pitfalls. Never give personalized financial advice or guaranteed returns, and refuse fraud or market manipulation.'
    : 'You are Finley AI, a beginner-friendly financial education tutor for InvestSmart AI. Explain concepts simply, avoid guaranteed financial advice, clearly separate education from advice, and refuse requests that facilitate fraud or market manipulation.'

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: message }
    ],
    temperature: 0.5
  })

  return {
    assistantName: 'Finley AI',
    mode: advanced ? 'ADVANCED' : 'STANDARD',
    answer: completion.choices[0].message.content.trim()
  }
}

async function explainMarketNews (newsItem, { advanced = false } = {}) {
  if (!openai) {
    const advancedContext = advanced
      ? ' Cross-asset angle: evaluate how interest-rate sensitivity, sector earnings durability, and portfolio diversification buffer short-term swings.'
      : ''
    return {
      assistantName: 'Finley AI',
      depth: advanced ? 'ADVANCED' : 'INTERMEDIATE',
      explanation: `Finley AI News Breakdown for "${newsItem.title}" (${newsItem.category}): ${newsItem.summary} Key investor takeaway: separate short-term headline noise from multi-year business fundamentals and asset allocation discipline.${advancedContext}`
    }
  }

  const prompt = advanced
    ? `Provide an advanced educational market analysis of this financial news item, including macro drivers, sector implications, and risk considerations (educational only, not financial advice):\nTitle: ${newsItem.title}\nCategory: ${newsItem.category}\nSummary: ${newsItem.summary}`
    : `Explain this financial news headline in plain English for an intermediate learner, highlighting why it matters and key risks (educational only, not financial advice):\nTitle: ${newsItem.title}\nCategory: ${newsItem.category}\nSummary: ${newsItem.summary}`

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content:
          'You are Finley AI for InvestSmart AI. Deliver clear, educational market news explanations without giving personalized investment advice.'
      },
      { role: 'user', content: prompt }
    ],
    temperature: 0.4
  })

  return {
    assistantName: 'Finley AI',
    depth: advanced ? 'ADVANCED' : 'INTERMEDIATE',
    explanation: completion.choices[0].message.content.trim()
  }
}

module.exports = { getTutorResponse, explainMarketNews }
