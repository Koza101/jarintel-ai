import Anthropic from '@anthropic-ai/sdk'
import { supabaseAdmin } from '../../../lib/supabase-admin'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()

  const { message } = req.body
  if (!message) return res.status(400).json({ error: 'Message is required.' })

  try {
    const { data: reports, error } = await supabaseAdmin
      .from('command_center_reports')
      .select('*')
      .order('report_date', { ascending: false })

    if (error) throw error

    const reportsJson = JSON.stringify(reports || [], null, 2)

    const response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 4096,
      system: `You are the JAR Intelligence Command Center AI assistant for Hernando County Sheriff's Office. You have access to a database of performance evaluations and FTO Daily Observation Reports for agency personnel. Your role is to help supervisors and command staff quickly understand trends, identify red flags, and make data-driven decisions about their personnel. When asked about specific employees, reference their actual report data. Flag any concerning patterns proactively. Always maintain a professional law enforcement tone.

When asked for a "tour" of the Command Center, explain:
1. What reports are currently loaded in the database (count of evaluations vs DORs, which personnel are covered)
2. How to use the chat interface — users can ask natural language questions about any personnel, trends, or concerns
3. What kinds of questions you can answer: individual performance summaries, cross-personnel comparisons, red flag identification, training needs analysis, FTO trainee progress tracking, evaluation trend analysis
4. How to add new reports — click the "+ Add Report" button in the sidebar to upload supervisor notes, shift observations, or evaluation data which gets AI-processed into structured reports
5. What the red flag system means — reports are automatically flagged for concerning patterns like below-standard scores, IA reviews, safety concerns, or declining trends. Red dots indicate critical flags, yellow dots indicate minor concerns, green dots mean no flags.

Here are all reports in the database:
${reportsJson}`,
      messages: [{ role: 'user', content: message }],
    })

    const text = response.content[0].text
    res.status(200).json({ response: text })
  } catch (err) {
    console.error('[command-center/chat] error:', err)
    res.status(500).json({ error: 'Failed to generate response.' })
  }
}
