import { supabaseAdmin } from '../../../../lib/supabase-admin';

const ALLOWED_EMAILS = ['stearns.justin1@gmail.com', 'mason@jarintel.ai'];

export default async function handler(req, res) {
  const { id } = req.query;
  const userEmail = req.method === 'GET' ? req.query.userEmail : req.body?.userEmail;

  if (!userEmail || !ALLOWED_EMAILS.includes(userEmail)) {
    console.log('[cookbook/projects/id] Auth rejected, email:', userEmail);
    return res.status(403).json({ error: 'Forbidden' });
  }

  if (req.method === 'GET') {
    const { data: project, error } = await supabaseAdmin
      .from('cookbook_projects')
      .select('*')
      .eq('id', id)
      .single();

    if (error) return res.status(404).json({ error: 'Project not found' });

    const [tasksResult, notesResult] = await Promise.all([
      supabaseAdmin
        .from('cookbook_tasks')
        .select('*')
        .eq('project_id', id)
        .order('created_at', { ascending: true }),
      supabaseAdmin
        .from('cookbook_notes')
        .select('*')
        .eq('project_id', id)
        .order('created_at', { ascending: false }),
    ]);

    if (tasksResult.error) return res.status(500).json({ error: tasksResult.error.message });
    if (notesResult.error) return res.status(500).json({ error: notesResult.error.message });

    return res.status(200).json({
      ...project,
      tasks: tasksResult.data,
      notes: notesResult.data,
    });
  }

  if (req.method === 'PATCH') {
    const { userEmail: _, ...updates } = req.body;

    const { data, error } = await supabaseAdmin
      .from('cookbook_projects')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json(data);
  }

  if (req.method === 'DELETE') {
    const { error } = await supabaseAdmin
      .from('cookbook_projects')
      .delete()
      .eq('id', id);

    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ success: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
