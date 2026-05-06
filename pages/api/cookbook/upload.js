import { supabaseAdmin } from '../../../lib/supabase-admin';
import { authenticateCookbookUser } from '../../../lib/cookbook-auth';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { user, error: authError } = await authenticateCookbookUser(req);
  if (!user) {
    console.log('[cookbook/upload] Auth rejected:', authError);
    return res.status(403).json({ error: 'Forbidden' });
  }

  const { fileName, fileContent } = req.body;

  if (!fileName || !fileContent) {
    return res.status(400).json({ error: 'fileName and fileContent (base64) are required' });
  }

  try {
    const buffer = Buffer.from(fileContent, 'base64');
    const filePath = `${Date.now()}-${fileName}`;

    const { data, error } = await supabaseAdmin.storage
      .from('cookbook-files')
      .upload(filePath, buffer, {
        upsert: false,
      });

    if (error) return res.status(500).json({ error: error.message });

    const { data: urlData } = supabaseAdmin.storage
      .from('cookbook-files')
      .getPublicUrl(filePath);

    return res.status(200).json({ url: urlData.publicUrl });
  } catch (error) {
    console.error('[cookbook/upload] error:', error);
    return res.status(500).json({ error: error.message || 'Upload failed' });
  }
}
