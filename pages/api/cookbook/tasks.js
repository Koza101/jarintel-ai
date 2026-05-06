import { supabaseAdmin } from '../../../lib/supabase-admin';
import { authenticateCookbookUser } from '../../../lib/cookbook-auth';

export default async function handler(req, res) {
  const { user, error: authError } = await authenticateCookbookUser(req);
  if (!user) {
    console.log('[cookbook/tasks] Auth rejected:', authError);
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
    const { project_id, title, description, status, priority, assignee } = req.body;

    if (!project_id || !title) {
      return res.status(400).json({ error: 'project_id and title are required' });
    }

    const { data, error } = await supabaseAdmin
      .from('cookbook_tasks')
      .insert({
        project_id,
        title,
        notes: description || null,
        status: status || 'To Do',
        priority: priority || 'Medium',
        assignee: assignee || user.email,
      })
      .select()
      .single();

    if (error) return res.status(500).json({ error: error.message });
    return res.status(201).json(data);
  }

  if (req.method === 'PATCH') {
    const { id, ...updates } = req.body;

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
