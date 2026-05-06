import { supabaseAdmin } from '../../../lib/supabase-admin';

const ALLOWED_EMAILS = ['stearns.justin1@gmail.com', 'mason@jarintel.ai'];

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { userEmail } = req.query;

  if (!userEmail || !ALLOWED_EMAILS.includes(userEmail)) {
    console.log('[cookbook/activity] Auth rejected, email:', userEmail);
    return res.status(403).json({ error: 'Forbidden' });
  }

  try {
    const [tasksResult, notesResult, messagesResult] = await Promise.all([
      supabaseAdmin
        .from('cookbook_tasks')
        .select('id, title, assignee, created_at')
        .order('created_at', { ascending: false })
        .limit(10),
      supabaseAdmin
        .from('cookbook_notes')
        .select('id, title, author, created_at')
        .order('created_at', { ascending: false })
        .limit(10),
      supabaseAdmin
        .from('cookbook_messages')
        .select('id, user_email, role, content, created_at')
        .eq('role', 'user')
        .order('created_at', { ascending: false })
        .limit(10),
    ]);

    if (tasksResult.error) {
      console.error('[cookbook/activity] tasks query error:', tasksResult.error);
      return res.status(500).json({ error: tasksResult.error.message });
    }
    if (notesResult.error) {
      console.error('[cookbook/activity] notes query error:', notesResult.error);
      return res.status(500).json({ error: notesResult.error.message });
    }
    if (messagesResult.error) {
      console.error('[cookbook/activity] messages query error:', messagesResult.error);
      return res.status(500).json({ error: messagesResult.error.message });
    }

    const activities = [];

    for (const task of tasksResult.data || []) {
      activities.push({
        type: 'task',
        description: `Task: ${task.title}`,
        user_email: task.assignee,
        created_at: task.created_at,
      });
    }

    for (const note of notesResult.data || []) {
      const preview = (note.title || '').substring(0, 80);
      activities.push({
        type: 'file',
        description: `Note: ${preview}${preview.length >= 80 ? '...' : ''}`,
        user_email: note.author,
        created_at: note.created_at,
      });
    }

    for (const msg of messagesResult.data || []) {
      const preview = (msg.content || '').substring(0, 80);
      activities.push({
        type: 'message',
        description: `Message: ${preview}${preview.length >= 80 ? '...' : ''}`,
        user_email: msg.user_email,
        created_at: msg.created_at,
      });
    }

    activities.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    return res.status(200).json(activities.slice(0, 10));
  } catch (error) {
    console.error('[cookbook/activity] error:', error?.message || error);
    return res.status(500).json({ error: error.message || 'Failed to fetch activity' });
  }
}
