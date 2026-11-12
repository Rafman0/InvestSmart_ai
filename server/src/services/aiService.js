const OpenAI = require('openai')

const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null

async function getTutorResponse (message) {
  if (!openai) {
    return {
      answer: `This is a demo educational response because no OpenAI API key is configured yet. Educational note: ${message} is best understood by focusing on the core idea, the risks, and the long-term context before acting on any investment decision.`
    }
  }

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content:
          'You are a beginner-friendly financial education tutor for an app called InvestSmart AI. Explain concepts simply, avoid guaranteed financial advice, clearly separate education from advice, and refuse requests that facilitate fraud or market manipulation.'
      },
      { role: 'user', content: message }
    ],
    temperature: 0.5
  })

  return { answer: completion.choices[0].message.content.trim() }
}

module.exports = { getTutorResponse }
