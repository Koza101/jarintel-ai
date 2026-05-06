import { supabaseAdmin } from '../../../lib/supabase-admin';
import { authenticateCookbookUser } from '../../../lib/cookbook-auth';

export default async function handler(req, res) {
  const { user, error: authError } = await authenticateCookbookUser(req);
  if (!user) {
    console.log('[cookbook/messages] Auth rejected:', authError);
    return res.status(403).json({ error: 'Forbidden' });
  }

  if (req.method === 'GET') {
    const { data, error } = await supabaseAdmin
      .from('cookbook_messages')
      .select('*')
      .order('created_at', { ascending: true });

    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json(data);
  }

  if (req.method === 'POST') {
    const { role, content } = req.body;

    if (!role || !content) {
      return res.status(400).json({ error: 'role and content are required' });
    }

    const { data, error } = await supabaseAdmin
      .from('cookbook_messages')
      .insert({ user_email: user.email, role, content })
      .select()
      .single();

    if (error) return res.status(500).json({ error: error.message });
    return res.status(201).json(data);
  }

  if (req.method === 'DELETE') {
    const { error } = await supabaseAdmin
      .from('cookbook_messages')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000');

    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ success: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
