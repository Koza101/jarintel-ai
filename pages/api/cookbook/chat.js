import Anthropic from '@anthropic-ai/sdk';
import { authenticateCookbookUser } from '../../../lib/cookbook-auth';

const SYSTEM_PROMPT = `You are the JAR Intelligence internal engineering assistant. You help Justin and Mason build, deploy, and scale the JAR Intelligence SaaS platform. You have deep expertise in Next.js, Supabase, Vercel, Anthropic Claude API, and modern SaaS architecture. You write production-ready code, give direct architectural recommendations, and help plan product development. You are building toward a modular a-la-carte SaaS platform for law enforcement agencies. Be direct, technical, and concise.`;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { user, error: authError } = await authenticateCookbookUser(req);
  if (!user) {
    console.log('[cookbook/chat] Auth rejected:', authError);
    return res.status(403).json({ error: 'Forbidden' });
  }

  const { messages } = req.body;

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'messages array is required' });
  }

  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    const result = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      messages: messages.map(({ role, content }) => ({ role, content })),
    });

    const text = result.content
      .filter((block) => block.type === 'text')
      .map((block) => block.text)
      .join('');

    return res.status(200).json({ response: text });
  } catch (error) {
    console.error('[cookbook/chat] Claude API error:', error?.message || error);
    console.error('[cookbook/chat] Full error:', JSON.stringify(error, null, 2));
    return res.status(500).json({ error: error.message || 'Claude API request failed' });
  }
}
