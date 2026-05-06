import { authenticateCookbookUser } from '../../../lib/cookbook-auth';
import { supabaseAdmin } from '../../../lib/supabase-admin';
import { MOCK_CALENDAR_EVENTS } from '../../../utils/mockData';

export default async function handler(req, res) {
  const { user, error } = await authenticateCookbookUser(req);
  if (error) {
    console.error('Calendar API auth error:', error);
    return res.status(403).json({ error });
  }

  if (req.method === 'GET') {
    // Fetch calendar subscriptions from DB
    const { data: subscriptions, error: subError } = await supabaseAdmin
      .from('cookbook_calendar_subscriptions')
      .select('*')
      .eq('user_email', user.email);

    if (subError) {
      console.error('Calendar subscriptions fetch error:', subError);
    }

    // TODO: Replace mock events with real Gmail Calendar API + iCal parsing
    const events = MOCK_CALENDAR_EVENTS;

    return res.status(200).json({
      events,
      subscriptions: subscriptions || [],
    });
  }

  if (req.method === 'POST') {
    const { calendar_name, calendar_url, calendar_type } = req.body;

    if (!calendar_name || !calendar_type) {
      return res.status(400).json({ error: 'calendar_name and calendar_type are required' });
    }

    const { data, error: insertError } = await supabaseAdmin
      .from('cookbook_calendar_subscriptions')
      .insert({
        user_email: user.email,
        calendar_name,
        calendar_url: calendar_url || null,
        calendar_type,
      })
      .select()
      .single();

    if (insertError) {
      console.error('Calendar subscription insert error:', insertError);
      return res.status(500).json({ error: insertError.message });
    }

    return res.status(201).json(data);
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
