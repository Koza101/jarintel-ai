import { authenticateCookbookUser } from '../../../lib/cookbook-auth';
import { MOCK_EMAILS } from '../../../utils/mockData';

export default async function handler(req, res) {
  const { user, error } = await authenticateCookbookUser(req);
  if (error) {
    console.error('Gmail API auth error:', error);
    return res.status(403).json({ error });
  }

  if (req.method === 'GET') {
    const { account } = req.query;

    // TODO: Replace with real Gmail API integration
    let emails = MOCK_EMAILS;
    if (account) {
      emails = emails.filter((e) => e.account === account);
    }

    emails.sort((a, b) => new Date(b.date) - new Date(a.date));
    return res.status(200).json(emails);
  }

  if (req.method === 'POST') {
    const { action, emailId, data } = req.body;

    // TODO: Replace with real Gmail API calls
    switch (action) {
      case 'archive':
        console.log(`[Gmail] Archive email ${emailId} by ${user.email}`);
        return res.status(200).json({ success: true, action: 'archived', emailId });

      case 'delete':
        console.log(`[Gmail] Delete email ${emailId} by ${user.email}`);
        return res.status(200).json({ success: true, action: 'deleted', emailId });

      case 'star':
        console.log(`[Gmail] Star email ${emailId} by ${user.email}`);
        return res.status(200).json({ success: true, action: 'starred', emailId });

      case 'send':
        console.log(`[Gmail] Send email by ${user.email}:`, data);
        return res.status(200).json({ success: true, action: 'sent' });

      case 'draft':
        console.log(`[Gmail] Save draft by ${user.email}:`, data);
        return res.status(200).json({ success: true, action: 'drafted' });

      default:
        return res.status(400).json({ error: `Unknown action: ${action}` });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
