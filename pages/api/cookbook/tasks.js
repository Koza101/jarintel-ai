import { supabaseAdmin } from '../../../lib/supabase-admin';

const ALLOWED_EMAILS = ['stearns.justin1@gmail.com', 'mason@jarintel.ai'];

export default async function handler(req, res) {
  const userEmail = req.method === 'GET' ? req.query.userEmail : req.body?.userEmail;

  if (!userEmail || !ALLOWED_EMAILS.includes(userEmail)) {
    console.log('[cookbook/tasks] Auth rejected, email:', userEmail);
    return res.status(403).json({ error: 'Forbidden' });
  }

  if (req.method === 'GET') {
    const { project_id } = req.query;

    if (!project_id) {
      return res.status(400).json({ error: 'project_id query param is required' });
    }

    const { data, error } = await supabaseAdmin
      .from('cookbook_tasks')
      .select('*')
      .eq('project_id', project_id)
      .order('created_at', { ascending: true });

    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json(data);
  }

  if (req.method === 'POST') {
    const { project_id, title, description, status, priority, assigned_to } = req.body;

    if (!project_id || !title) {
      return res.status(400).json({ error: 'project_id and title are required' });
    }

    const { data, error } = await supabaseAdmin
      .from('cookbook_tasks')
      .insert({
        project_id,
        title,
        description: description || null,
        status: status || 'todo',
        priority: priority || 'medium',
        assigned_to: assigned_to || userEmail,
        created_by: userEmail,
      })
      .select()
      .single();

    if (error) return res.status(500).json({ error: error.message });
    return res.status(201).json(data);
  }

  if (req.method === 'PATCH') {
    const { id, userEmail: _, ...updates } = req.body;

    if (!id) {
      return res.status(400).json({ error: 'id is required in body' });
    }

    const { data, error } = await supabaseAdmin
      .from('cookbook_tasks')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json(data);
  }

  if (req.method === 'DELETE') {
    const { id } = req.body;

    if (!id) {
      return res.status(400).json({ error: 'id is required in body' });
    }

    const { error } = await supabaseAdmin
      .from('cookbook_tasks')
      .delete()
      .eq('id', id);

    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ success: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
