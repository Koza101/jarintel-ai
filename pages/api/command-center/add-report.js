import Anthropic from '@anthropic-ai/sdk'
import { supabaseAdmin } from '../../../lib/supabase-admin'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()

  const { report_type, subject_name, submitted_by, report_date, phase, notes } = req.body
  if (!report_type || !subject_name || !report_date || !notes) {
    return res.status(400).json({ error: 'Missing required fields.' })
  }

  const isEval = report_type === 'Performance Evaluation'

  const systemPrompt = isEval
    ? `You are an expert law enforcement HR analyst. Given supervisor notes about a deputy's performance, generate a structured performance evaluation.

Return ONLY valid JSON with this shape:
{
  "scores": {
    "Professional Knowledge": 3,
    "Accepts Supervision": 3,
    "Professional Growth": 3,
    "Grooming and Dress": 3,
    "Care of Vehicle/Equipment": 3,
    "Problem Solving": 3,
    "Performance during Stressful Situations": 3,
    "Written Communications": 3,
    "Interpersonal Communication Agency": 3,
    "Interpersonal Communication Public": 3,
    "Work Quality": 3,
    "Self-Motivation": 3,
    "Safety and Tactical Proficiency": 3,
    "Investigative Skills": 3
  },
  "narrative": "2-3 sentence professional narrative summarizing the evaluation",
  "summary": "One-line summary for quick reference",
  "flags": ["array of concerning items, empty if none"]
}

Score each category 1-5 based on the notes. If a category isn't mentioned, default to 3.
Flag any scores of 2 or below, sustained complaints, IA reviews, safety concerns, or declining trends.
No markdown, no code fences — just JSON.`
    : `You are an expert FTO program evaluator. Given FTO shift notes about a trainee, generate a structured Daily Observation Report.

Return ONLY valid JSON with this shape:
{
  "scores": {
    "Report Writing": 3,
    "Officer Safety": 3,
    "Radio Communications": 3,
    "Driving Skills": 3,
    "Field Performance": 3,
    "Problem Solving": 3,
    "Interpersonal Skills": 3,
    "Self-Initiated Activity": 3,
    "Knowledge of Law": 3,
    "Department Policy": 3
  },
  "narrative": "2-3 sentence professional narrative summarizing the shift",
  "summary": "One-line summary for quick reference",
  "flags": ["array of concerning items, empty if none"]
}

Score each category 1-5 based on the notes. If a category isn't mentioned, default to 3.
Flag any scores of 2 or below, officer safety concerns, regressions, or items needing supervisor review.
No markdown, no code fences — just JSON.`

  try {
    const message = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 2048,
      system: systemPrompt,
      messages: [{
        role: 'user',
        content: `Process these notes into a structured ${report_type}.\n\nSubject: ${subject_name}\nDate: ${report_date}${phase ? `\nPhase: ${phase}` : ''}${submitted_by ? `\nSubmitted by: ${submitted_by}` : ''}\n\nNotes:\n${notes}`,
      }],
    })

    let raw = message.content[0].text.trim()
    raw = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()

    let parsed
    try {
      parsed = JSON.parse(raw)
    } catch {
      return res.status(500).json({ error: 'Failed to parse AI response.' })
    }

    const record = {
      report_type,
      subject_name,
      report_date,
      submitted_by: submitted_by || null,
      phase: phase || null,
      content: {
        type: isEval ? 'performance_evaluation' : 'fto_dor',
        ...(isEval ? {} : { trainee: subject_name, fto: submitted_by, phase, shift_date: report_date }),
        scores: parsed.scores,
        narrative: parsed.narrative,
      },
      summary: parsed.summary,
      flags: parsed.flags || [],
    }

    const { data, error } = await supabaseAdmin
      .from('command_center_reports')
      .insert(record)
      .select()
      .single()

    if (error) throw error
    res.status(200).json({ report: data })
  } catch (err) {
    console.error('[command-center/add-report] error:', err)
    res.status(500).json({ error: 'Failed to process report.' })
  }
}
