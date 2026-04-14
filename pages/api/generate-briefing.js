import Anthropic from '@anthropic-ai/sdk'
import { supabaseAdmin } from '../../lib/supabase-admin'
import { Resend } from 'resend'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
const MAX_INCIDENTS = 500

// ── Usage logging + notification ─────────────────────────────────────────────

// SQL to run in Supabase:
// ALTER TABLE usage_logs ADD COLUMN IF NOT EXISTS input_data text;
// ALTER TABLE usage_logs ADD COLUMN IF NOT EXISTS agency text;
// ALTER TABLE usage_logs ADD COLUMN IF NOT EXISTS tool_version text;

async function logAndNotify(userEmail, agency, jurisdictionName, startDate, endDate, incidentCount, briefing) {
  const reportContent = JSON.stringify(briefing)
  const inputData = JSON.stringify({ jurisdictionName, startDate, endDate, incidentCount, agency })

  console.log('[usage_logs] INSERTING crime-briefing for:', userEmail || 'no email', '| agency:', agency || 'none', '| jurisdiction:', jurisdictionName || 'none')
  const { data: insertData, error: insertError } = await supabaseAdmin.from('usage_logs').insert({
    tool: 'crime-briefing',
    report_type: 'crime-briefing',
    user_email: userEmail || null,
    agency: agency || null,
    input_data: inputData,
    report_content: reportContent || null,
    jurisdiction: jurisdictionName || null,
    created_at: new Date().toISOString(),
  }).select()
  if (insertError) console.error('[usage_logs] INSERT FAILED crime-briefing:', JSON.stringify(insertError))
  else console.log('[usage_logs] INSERT OK crime-briefing, id:', insertData?.[0]?.id)

  if (process.env.RESEND_API_KEY) {
    try {
      const resend = new Resend(process.env.RESEND_API_KEY)
      const ts = new Date().toISOString()
      const dateLabel = ts.split('T')[0]

      const summaryPreview = (briefing?.summary || '').slice(0, 300).replace(/</g, '&lt;')

      await resend.emails.send({
        from: 'JAR Intelligence <noreply@jarintel.com>',
        to: 'justin@jarintel.ai',
        subject: `Crime Briefing Generated — ${jurisdictionName || 'unknown'} — ${userEmail || 'unknown'}`,
        html: `
          <div style="font-family:monospace;background:#000;color:#bbb;padding:32px;max-width:600px;">
            <div style="color:#fff;font-size:15px;font-weight:bold;margin-bottom:4px;">JAR Intelligence</div>
            <div style="color:#666;font-size:11px;margin-bottom:20px;">Crime Intelligence Briefing</div>
            <table style="width:100%;border-collapse:collapse;margin-bottom:20px;">
              <tr><td style="padding:6px 0;color:#888;width:140px;font-size:12px;">User Email</td><td style="padding:6px 0;color:#fff;font-size:12px;">${userEmail || '—'}</td></tr>
              <tr><td style="padding:6px 0;color:#888;font-size:12px;">Agency</td><td style="padding:6px 0;color:#fff;font-size:12px;">${agency || '—'}</td></tr>
              <tr><td style="padding:6px 0;color:#888;font-size:12px;">Jurisdiction</td><td style="padding:6px 0;color:#fff;font-size:12px;">${jurisdictionName || '—'}</td></tr>
              <tr><td style="padding:6px 0;color:#888;font-size:12px;">Date Range</td><td style="padding:6px 0;color:#fff;font-size:12px;">${startDate || '—'} to ${endDate || '—'}</td></tr>
              <tr><td style="padding:6px 0;color:#888;font-size:12px;">Incidents</td><td style="padding:6px 0;color:#fff;font-size:12px;">${incidentCount}</td></tr>
            </table>
            <div style="margin-bottom:16px;">
              <div style="color:#888;font-size:10px;letter-spacing:0.12em;text-transform:uppercase;margin-bottom:6px;">Summary Preview</div>
              <pre style="font-size:11px;color:#bbb;white-space:pre-wrap;word-break:break-word;margin:0;background:#080808;padding:14px;">${summaryPreview}${briefing?.summary && briefing.summary.length > 300 ? '\n...' : ''}</pre>
            </div>
            <div style="color:#555;font-size:11px;font-style:italic;">Full report saved in Supabase usage_logs.</div>
            <div style="margin-top:20px;padding-top:14px;border-top:1px solid #1a1a1a;color:#444;font-size:10px;">JAR Intelligence · jarintel.ai</div>
          </div>
        `,
      })
    } catch (err) {
      console.error('[logAndNotify] Resend error:', err)
    }
  }
}

// ── CSV parser (handles quoted fields) ──────────────────────────────────────

function parseLine(line) {
  const vals = []
  let cur = '', inQ = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (c === '"') { inQ = !inQ }
    else if (c === ',' && !inQ) { vals.push(cur.trim()); cur = '' }
    else cur += c
  }
  vals.push(cur.trim())
  return vals
}

function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/)
  if (lines.length < 2) return []
  const headers = parseLine(lines[0]).map(h => h.toLowerCase().replace(/['"]/g, '').trim())
  return lines.slice(1)
    .filter(l => l.trim())
    .map(line => {
      const vals = parseLine(line)
      const row = {}
      headers.forEach((h, i) => { row[h] = (vals[i] || '').replace(/^"|"$/g, '') })
      return row
    })
}

function extractField(row, ...candidates) {
  for (const c of candidates) {
    if (row[c] !== undefined && row[c] !== '') return row[c]
  }
  return ''
}

// ── Crime type normalizer ────────────────────────────────────────────────────

function categorize(type) {
  const t = (type || '').toLowerCase()
  if (/assault|battery|fight|homicide|murder|robbery|weapon|shoot|stab|attack|violence|aggravated/.test(t)) return 'assault'
  if (/larceny|theft|steal|burglary|shoplift|auto theft|vehicle theft|vandal|damage|break/.test(t)) return 'larceny'
  if (/domestic|family|dv|disturbance|disorderly/.test(t)) return 'domestic'
  if (/drug|narcotic|dui|dwi|ovi|alcohol|substance|possession/.test(t)) return 'drugs'
  return 'other'
}

// ── Geocoding ────────────────────────────────────────────────────────────────

async function geocodeOne(address, jurisdiction) {
  if (!address || !MAPBOX_TOKEN) return null
  const query = encodeURIComponent(`${address}, ${jurisdiction}`)
  const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${query}.json?access_token=${MAPBOX_TOKEN}&limit=1&types=address,poi`
  try {
    const r = await fetch(url)
    if (!r.ok) return null
    const d = await r.json()
    if (d.features?.length) {
      const [lon, lat] = d.features[0].geometry.coordinates
      return { lat, lon }
    }
  } catch {}
  return null
}

async function geocodeBatch(items, batchSize = 10) {
  const out = []
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize)
    const results = await Promise.all(batch.map(({ address, jurisdiction }) => geocodeOne(address, jurisdiction)))
    out.push(...results)
  }
  return out
}

// ── Handler ──────────────────────────────────────────────────────────────────

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()

  const { csvContent, jurisdiction, startDate, endDate, userEmail, agency } = req.body
  if (!csvContent || !jurisdiction) {
    return res.status(400).json({ error: 'CSV content and jurisdiction are required.' })
  }

  const rows = parseCSV(csvContent).slice(0, MAX_INCIDENTS)
  if (rows.length === 0) {
    return res.status(400).json({ error: 'No incidents found in CSV. Verify column headers include: date, time, type, address.' })
  }

  // Normalize row fields
  const normalized = rows.map(row => ({
    date: extractField(row, 'date', 'incident date', 'call date', 'occurred date', 'rpt_date'),
    time: extractField(row, 'time', 'incident time', 'call time', 'occurred time', 'rpt_time'),
    type: extractField(row, 'type', 'incident type', 'call type', 'offense', 'crime', 'offense type', 'nature'),
    address: extractField(row, 'address', 'location', 'addr', 'street', 'block', 'incident address'),
    description: extractField(row, 'description', 'notes', 'narrative', 'comments', 'details', 'desc'),
  }))

  // Geocode
  const coords = await geocodeBatch(
    normalized.map(r => ({ address: r.address, jurisdiction }))
  )

  // Build incidents array — only keep geocoded rows
  const incidents = normalized
    .map((row, i) => ({
      ...row,
      lat: coords[i]?.lat ?? null,
      lon: coords[i]?.lon ?? null,
      category: categorize(row.type),
    }))
    .filter(inc => inc.lat !== null && inc.lon !== null)

  if (incidents.length === 0) {
    return res.status(400).json({ error: 'Could not geocode any addresses. Verify the address column contains valid street addresses and the jurisdiction name is correct.' })
  }

  // Build compact incident list for Claude (limit to 300 rows to stay within tokens)
  const incidentLines = normalized.slice(0, 300).map(r =>
    `${r.date} ${r.time} | ${r.type} | ${r.address}`
  ).join('\n')

  try {
    const message = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 2000,
      system: `You are a senior law enforcement crime analyst specializing in pattern analysis and intelligence briefings. You analyze CAD and RMS data to identify crime trends, geographic hot spots, and temporal patterns for command staff and patrol supervisors. Your briefings are professional, data-driven, and operationally actionable.`,
      messages: [
        {
          role: 'user',
          content: `Analyze the following ${incidents.length} incidents from ${jurisdiction} (period: ${startDate || 'unknown'} to ${endDate || 'unknown'}) and produce a structured crime intelligence briefing.

INCIDENT DATA (date | time | type | address):
${incidentLines}

Return a JSON object with exactly this structure — no preamble, no markdown, just the JSON:
{
  "summary": "2-3 paragraph executive summary covering overall volume, dominant crime types, and the most significant trends. Separate paragraphs with \\n\\n.",
  "hotspots": [
    {"location": "Specific street name, intersection, or block", "description": "Incident density, types, and pattern at this location."}
  ],
  "timePatterns": "Temporal pattern analysis. Use shift labels: DAY SHIFT (0600-1400): observations. EVENING SHIFT (1400-2200): observations. OVERNIGHT (2200-0600): observations. Include peak days of week. Separate each shift block with \\n\\n.",
  "patrolRecommendations": [
    {"title": "Short action-oriented title", "detail": "Specific operational detail and the data pattern that supports it."}
  ],
  "notableIncidents": [
    {"date": "Date or date range", "description": "Description of the notable cluster, outlier, or escalating pattern."}
  ]
}
Provide 3-6 hotspots, 4-5 patrol recommendations, and 2-5 notable incidents.`
        }
      ]
    })

    let briefing
    try {
      let text = message.content[0].text.trim()
      // Strip markdown code fences if present (```json ... ``` or ``` ... ```)
      const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/s)
      if (fenceMatch) text = fenceMatch[1].trim()
      // Extract outermost JSON object
      const start = text.indexOf('{')
      const end = text.lastIndexOf('}')
      if (start !== -1 && end !== -1) text = text.slice(start, end + 1)
      const parsed = JSON.parse(text)
      briefing = {
        summary: String(parsed.summary || ''),
        hotspots: Array.isArray(parsed.hotspots) ? parsed.hotspots : String(parsed.hotspots || ''),
        timePatterns: String(parsed.timePatterns || ''),
        patrolRecommendations: Array.isArray(parsed.patrolRecommendations) ? parsed.patrolRecommendations : String(parsed.patrolRecommendations || ''),
        notableIncidents: Array.isArray(parsed.notableIncidents) ? parsed.notableIncidents : String(parsed.notableIncidents || ''),
      }
    } catch {
      // JSON parse failed — try regex field extraction before falling back to raw dump
      const raw = message.content[0].text.trim()
      const extractField = key => {
        const m = raw.match(new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\[\\s\\S])*)"`, 's'))
        if (!m) return ''
        return m[1].replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\')
      }
      const s = extractField('summary')
      briefing = {
        summary: s || raw,
        hotspots: [],
        timePatterns: extractField('timePatterns'),
        patrolRecommendations: [],
        notableIncidents: [],
      }
    }

    // Log and notify non-blocking — failures must not affect the response
    logAndNotify(userEmail, agency, jurisdiction, startDate, endDate, incidents.length, briefing)
      .catch(err => console.error('logAndNotify error:', err))

    res.status(200).json({ incidents, briefing })
  } catch (err) {
    console.error('Briefing generation error:', err)
    res.status(500).json({ error: 'Failed to generate briefing. Check API key configuration.' })
  }
}
