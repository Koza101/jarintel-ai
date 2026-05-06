import { supabaseAdmin } from '../../../lib/supabase-admin';

const ALLOWED_EMAILS = ['stearns.justin1@gmail.com', 'mason@jarintel.ai'];

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { userEmail } = req.query;

  if (!userEmail || !ALLOWED_EMAILS.includes(userEmail)) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  try {
    const [tasksResult, notesResult, messagesResult] = await Promise.all([
      supabaseAdmin
        .from('cookbook_tasks')
        .select('id, title, created_by, created_at')
        .order('created_at', { ascending: false })
        .limit(10),
      supabaseAdmin
        .from('cookbook_notes')
        .select('id, content, created_by, created_at')
        .order('created_at', { ascending: false })
        .limit(10),
      supabaseAdmin
        .from('cookbook_messages')
        .select('id, user_email, role, content, created_at')
        .eq('role', 'user')
        .order('created_at', { ascending: false })
        .limit(10),
    ]);

    if (tasksResult.error) return res.status(500).json({ error: tasksResult.error.message });
    if (notesResult.error) return res.status(500).json({ error: notesResult.error.message });
    if (messagesResult.error) return res.status(500).json({ error: messagesResult.error.message });

    const activities = [];

    for (const task of tasksResult.data || []) {
      activities.push({
        type: 'task_created',
        description: `Created task: ${task.title}`,
        user: task.created_by,
        created_at: task.created_at,
      });
    }

    for (const note of notesResult.data || []) {
      activities.push({
        type: 'note_added',
        description: `Added note: ${note.content.substring(0, 80)}${note.content.length > 80 ? '...' : ''}`,
        user: note.created_by,
        created_at: note.created_at,
      });
    }

    for (const msg of messagesResult.data || []) {
      activities.push({
        type: 'message_sent',
        description: `Sent message: ${msg.content.substring(0, 80)}${msg.content.length > 80 ? '...' : ''}`,
        user: msg.user_email,
        created_at: msg.created_at,
      });
    }

    activities.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    return res.status(200).json(activities.slice(0, 10));
  } catch (error) {
    console.error('Activity fetch error:', error);
    return res.status(500).json({ error: error.message || 'Failed to fetch activity' });
  }
}
