import Anthropic from '@anthropic-ai/sdk'
import { supabaseAdmin } from '../../../lib/supabase-admin'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()

  const { message, fileContent, fileName } = req.body
  if (!message) return res.status(400).json({ error: 'Message is required.' })

  try {
    const { data: reports, error } = await supabaseAdmin
      .from('command_center_reports')
      .select('*')
      .order('report_date', { ascending: false })

    if (error) throw error

    const reportsJson = JSON.stringify(reports || [], null, 2)

    let systemPrompt = `ABSOLUTE FORMATTING RULE — THIS OVERRIDES EVERYTHING: Respond in plain text only. No markdown whatsoever. No ##, no **, no *, no ---, no |, no tables, no backticks, no pound signs. For section headers use ALL CAPS followed by a colon and a new line. For bullet points use a simple dash and space. Separate sections with a blank line only.

You are the JAR Intelligence Command Center AI assistant. You help law enforcement supervisors and command staff understand personnel report trends and make data-driven decisions.

You have access to a database of performance evaluations and FTO Daily Observation Reports. Your role is to help supervisors quickly identify trends, surface red flags, and understand the overall state of their personnel. When asked about specific employees reference their actual report data. Flag concerning patterns proactively.

When asked for a tour explain in plain text: what reports are currently loaded, how to use the chat interface, what kinds of questions you can answer, how to upload reports using the paperclip button, and what the red flag system means.

Here are all reports in the database:
${reportsJson}`

    // If a file was uploaded, add file analysis instructions
    if (fileContent && fileName) {
      systemPrompt += `

IMPORTANT: The user has uploaded a file named "${fileName}". The file contents are provided below. Analyze this document thoroughly. Determine if it is a Performance Evaluation or FTO Daily Observation Report (or other personnel document). Extract:
- Subject name (the person being evaluated)
- Report date
- Submitted by (supervisor/FTO name)
- Phase (if FTO DOR)
- Category scores if present
- Key observations, narrative content, and any flags/concerns

After analyzing, present a clear summary of what you extracted and ask the user to confirm:
1. The subject name
2. The report date
3. The report type (Performance Evaluation or FTO Daily Observation Report)

Tell the user: "Once you confirm these details, I'll process this into a structured report and save it to the database."

When the user confirms (says yes, correct, confirm, save it, looks good, etc.), respond with a JSON block that the frontend can parse to save the report. Format it EXACTLY like this on its own line:

SAVE_REPORT:{"report_type":"Performance Evaluation","subject_name":"Deputy Name","submitted_by":"Supervisor Name","report_date":"2026-01-15","phase":"","notes":"Full extracted text and observations from the document"}

Use "Performance Evaluation" or "FTO Daily Observation Report" for report_type. Include all relevant extracted content in the notes field.

File contents:
${fileContent}`
    }

    const response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 2000,
      system: systemPrompt,
      messages: [{ role: 'user', content: message }],
    })

    const text = response.content[0].text
    res.status(200).json({ response: text })
  } catch (err) {
    console.error('[command-center/chat] error:', err)
    res.status(500).json({ error: 'Failed to generate response.' })
  }
}
