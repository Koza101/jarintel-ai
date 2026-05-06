import { supabaseAdmin } from './supabase-admin';

const ALLOWED_EMAILS = ['stearns.justin1@gmail.com', 'mason@jarintel.ai'];

export async function authenticateCookbookUser(req) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.replace('Bearer ', '');

  if (!token) {
    return { user: null, error: 'No authorization token' };
  }

  const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);

  if (error || !user) {
    return { user: null, error: error?.message || 'Invalid token' };
  }

  if (!ALLOWED_EMAILS.includes(user.email)) {
    return { user: null, error: `Email not allowed: ${user.email}` };
  }

  return { user, error: null };
}
