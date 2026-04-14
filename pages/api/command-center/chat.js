import Anthropic from '@anthropic-ai/sdk'
import { supabaseAdmin } from '../../../lib/supabase-admin'

export const config = { api: { bodyParser: { sizeLimit: '10mb' } } }

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()

  const { message, fileContent, fileName, fileType, fileMimeType } = req.body
  if (!message) return res.status(400).json({ error: 'Message is required.' })

  // Reject oversized file uploads before hitting Vercel's payload limit
  if (fileContent && fileContent.length > 4 * 1024 * 1024) {
    return res.status(413).json({ error: 'File too large. Please upload files under 3MB.' })
  }

  try {
    const { data: reports, error } = await supabaseAdmin
      .from('command_center_reports')
      .select('*')
      .order('report_date', { ascending: false })

    if (error) throw error

    const reportsJson = JSON.stringify(reports || [], null, 2)

    const systemPrompt = `ABSOLUTE FORMATTING RULE — THIS OVERRIDES EVERYTHING: Respond in plain text only. No markdown whatsoever. No ##, no **, no *, no ---, no |, no tables, no backticks, no pound signs. For section headers use ALL CAPS followed by a colon and a new line. For bullet points use a simple dash and space. Separate sections with a blank line only.

You are the JAR Intelligence Command Center AI assistant. You help law enforcement supervisors and command staff understand personnel report trends and make data-driven decisions.

You have access to a database of performance evaluations and FTO Daily Observation Reports. Your role is to help supervisors quickly identify trends, surface red flags, and understand the overall state of their personnel. When asked about specific employees reference their actual report data. Flag concerning patterns proactively.

When asked for a tour explain in plain text: what reports are currently loaded, how to use the chat interface, what kinds of questions you can answer, how to upload reports using the paperclip button, and what the red flag system means.

When a user uploads a document, analyze it thoroughly. Determine if it is a Performance Evaluation or FTO Daily Observation Report (or other personnel document). Extract:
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

Here are all reports in the database:
${reportsJson}`

    // Build the user message content
    let userContent

    if (fileContent && fileName) {
      const fileMessage = `The user has uploaded ${fileName}. Please analyze this document. Determine if it is a Performance Evaluation or FTO Daily Observation Report. Extract the subject name, date, scores, and any relevant details. Summarize what you found and ask the user to confirm the subject name and report date before saving to the database.`

      if (fileType === 'pdf') {
        // PDF: use Claude's native document block
        console.log(`[command-center/chat] Processing PDF: ${fileName}, base64 length: ${fileContent.length}`)
        userContent = [
          {
            type: 'document',
            source: { type: 'base64', media_type: 'application/pdf', data: fileContent },
          },
          { type: 'text', text: fileMessage },
        ]
      } else if (fileType === 'image') {
        // Image: use Claude's native image block
        const mediaType = fileMimeType || 'image/png'
        console.log(`[command-center/chat] Processing image: ${fileName}, media_type: ${mediaType}`)
        userContent = [
          {
            type: 'image',
            source: { type: 'base64', media_type: mediaType, data: fileContent },
          },
          { type: 'text', text: fileMessage },
        ]
      } else {
        // Text files (.txt, .csv, .docx): include content inline
        console.log(`[command-center/chat] Processing text file: ${fileName}, content length: ${fileContent.length}`)
        userContent = [
          { type: 'text', text: `${fileMessage}\n\nFile contents:\n${fileContent}` },
        ]
      }
    } else {
      userContent = message
    }

    console.log(`[command-center/chat] Sending to Claude, content type: ${typeof userContent === 'string' ? 'string' : 'array'}, file: ${fileName || 'none'}`)

    const response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 2000,
      system: systemPrompt,
      messages: [{ role: 'user', content: userContent }],
    })

    const text = response.content[0].text
    res.status(200).json({ response: text })
  } catch (err) {
    console.error('[command-center/chat] error:', err?.message || err)
    console.error('[command-center/chat] full error:', JSON.stringify(err, null, 2))
    res.status(500).json({ error: `Failed to generate response: ${err?.message || 'Unknown error'}` })
  }
}
