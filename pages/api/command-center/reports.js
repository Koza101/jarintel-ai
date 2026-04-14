import { supabaseAdmin } from '../../../lib/supabase-admin'

// SQL to run in Supabase before using this endpoint:
//
// CREATE TABLE IF NOT EXISTS command_center_reports (
//   id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
//   agency text DEFAULT 'Hernando County Sheriff''s Office',
//   report_type text NOT NULL,
//   subject_name text NOT NULL,
//   report_date date NOT NULL,
//   period_start date,
//   period_end date,
//   phase text,
//   submitted_by text,
//   content jsonb NOT NULL,
//   summary text,
//   flags text[],
//   created_at timestamptz DEFAULT now()
// );

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end()

  try {
    const { data, error } = await supabaseAdmin
      .from('command_center_reports')
      .select('*')
      .order('report_date', { ascending: false })

    if (error) throw error
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate')
    res.setHeader('Pragma', 'no-cache')
    res.setHeader('Expires', '0')
    res.status(200).json({ reports: data })
  } catch (err) {
    console.error('[command-center/reports] error:', err)
    res.status(500).json({ error: 'Failed to fetch reports.' })
  }
}
