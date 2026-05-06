import { supabaseAdmin } from '../../../lib/supabase-admin';

const ALLOWED_EMAILS = ['stearns.justin1@gmail.com', 'mason@jarintel.ai'];

export default async function handler(req, res) {
  const userEmail = req.method === 'GET' ? req.query.userEmail : req.body?.userEmail;

  if (!userEmail || !ALLOWED_EMAILS.includes(userEmail)) {
    console.log('[cookbook/projects] Auth rejected, email:', userEmail);
    return res.status(403).json({ error: 'Forbidden' });
  }

  if (req.method === 'GET') {
    const { data: projects, error } = await supabaseAdmin
      .from('cookbook_projects')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) return res.status(500).json({ error: error.message });

    // Fetch task counts per project
    const projectIds = projects.map((p) => p.id);

    if (projectIds.length === 0) {
      return res.status(200).json(projects.map((p) => ({ ...p, total_tasks: 0, done_tasks: 0 })));
    }

    const { data: tasks, error: tasksError } = await supabaseAdmin
      .from('cookbook_tasks')
      .select('id, project_id, status')
      .in('project_id', projectIds);

    if (tasksError) return res.status(500).json({ error: tasksError.message });

    const taskCounts = {};
    for (const task of tasks || []) {
      if (!taskCounts[task.project_id]) {
        taskCounts[task.project_id] = { total: 0, done: 0 };
      }
      taskCounts[task.project_id].total++;
      if (task.status === 'done') {
        taskCounts[task.project_id].done++;
      }
    }

    const enriched = projects.map((p) => ({
      ...p,
      total_tasks: taskCounts[p.id]?.total || 0,
      done_tasks: taskCounts[p.id]?.done || 0,
    }));

    return res.status(200).json(enriched);
  }

  if (req.method === 'POST') {
    const { name, description, status } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'name is required' });
    }

    const { data, error } = await supabaseAdmin
      .from('cookbook_projects')
      .insert({ name, description: description || null, status: status || 'active', created_by: userEmail })
      .select()
      .single();

    if (error) return res.status(500).json({ error: error.message });
    return res.status(201).json(data);
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
