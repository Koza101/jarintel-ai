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
