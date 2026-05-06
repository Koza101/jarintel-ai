import { supabaseAdmin } from '../../../lib/supabase-admin';

const ALLOWED_EMAILS = ['stearns.justin1@gmail.com', 'mason@jarintel.ai'];

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { fileName, fileContent, userEmail } = req.body;

  if (!userEmail || !ALLOWED_EMAILS.includes(userEmail)) {
    console.log('[cookbook/upload] Auth rejected, email:', userEmail);
    return res.status(403).json({ error: 'Forbidden' });
  }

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
    console.error('Upload error:', error);
    return res.status(500).json({ error: error.message || 'Upload failed' });
  }
}
