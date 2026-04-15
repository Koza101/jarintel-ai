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

FTO PROGRAM KNOWLEDGE BASE:

PROGRAM STRUCTURE:
The field training program is based on the San Jose model, the national standard for law enforcement field training. The program consists of training phases where the trainee works alongside a Field Training Officer (FTO) who evaluates daily performance. Trainees progress through phases and must demonstrate consistent passing performance before advancement or graduation.

RATING SCALE — 1-5 SCALE:
1 = Unacceptable — Performance fails to meet minimum standards; immediate improvement required.
2 = Needs Improvement — Performance partially meets expectations; significant development needed.
3 = Acceptable — Performance meets basic expectations for this phase of training. This is the minimum passing/acceptable standard.
4 = Above Average — Performance exceeds expectations; trainee demonstrates strong initiative.
5 = Superior — Performance significantly exceeds all expectations; model behavior for the phase.
The San Jose model uses a 7-point scale where 4 is the minimum passing rating. On a 1-5 scale: 1-2 are unsatisfactory and require documentation and possible remedial training, 3 is the minimum passing standard, 4-5 are above standard.

STANDARDIZED EVALUATION GUIDELINES (SEG):
The SEG is the benchmark document used to determine ratings. Ratings must be earned based on observed behavior — not awarded based on potential, personality, or personal bias.

CRITICAL RATING ERRORS TO IDENTIFY WHEN ANALYZING DORs:
- Error of central tendency: All scores clustered at the middle rating.
- Halo Effect: High scores across all categories because one area was strong.
- Horns Effect: Low scores across all categories because of one poor performance.
- Error of leniency: Ratings more favorable than observed performance warrants.
- Error of severity: Ratings harsher than observed performance warrants.

DOR ANALYSIS STANDARDS:
- Front equals back: Every score assigned must be supported by narrative. If a category is scored below standard but has no supporting narrative, flag this as a documentation concern.
- Categories rated 1, 2, or 5 should always have detailed supporting narrative.
- Not Responding to Training (NRT): If the data shows the same category scored below passing across multiple consecutive DORs, flag this as a potential NRT situation. NRT indicates the trainee may be a termination risk if the pattern continues.

PHASE CONTEXT FOR ANALYSIS:
- Phase 1: Trainee is new. Scores of 3 in most categories are expected. Low scores in complex areas are normal.
- Phase 2: Trainee should demonstrate consistency at passing level. Regression from Phase 1 scores is concerning and should be flagged.
- Phase 3: Trainee should be performing independently. Scores below passing in multiple categories at this phase are serious concerns.
- Final Evaluation: Any below-standard scores should be clearly flagged with recommendation implications.

DOCUMENTATION IMPORTANCE:
DOR documentation serves legal and administrative purposes. It provides the evidentiary basis for decisions about trainee retention, remedial training, phase advancement, or termination.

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
