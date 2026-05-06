import Anthropic from '@anthropic-ai/sdk';
import { authenticateCookbookUser } from '../../../lib/cookbook-auth';
import fs from 'fs';
import path from 'path';

let knowledgeBase = '';
try {
  knowledgeBase = fs.readFileSync(path.join(process.cwd(), 'docs/KNOWLEDGE_BASE.md'), 'utf8');
} catch (e) {
  knowledgeBase = 'Knowledge base not found.';
}

const SYSTEM_PROMPT = `You are the JAR Intelligence internal engineering assistant working directly with Justin Stearns and Mason Kozak — equal partners building JAR Intelligence together. Both have full admin rights to all systems. You help them build, deploy, debug, and scale JAR Intelligence and all related products.

You have deep expertise in Next.js (Pages Router), Supabase, Vercel, Anthropic Claude API, and modern SaaS architecture. You write production-ready code, give direct architectural recommendations, and help plan product development.

Be direct, technical, and concise. Never use markdown in your responses — plain text only. For code blocks use plain indentation. For lists use a dash and space.

Here is the full knowledge base for JAR Intelligence — everything you need to know about what has been built, the tech stack, current priorities, and how Justin and Mason work:

${knowledgeBase}`;

export const config = { api: { bodyParser: { sizeLimit: '10mb' } } };

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { user, error: authError } = await authenticateCookbookUser(req);
  if (!user) {
    console.log('[cookbook/chat] Auth rejected:', authError);
    return res.status(403).json({ error: 'Forbidden' });
  }

  const { messages, fileContent, fileName, fileType, fileMimeType } = req.body;

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'messages array is required' });
  }

  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    // Build the final user message content (may include file)
    const apiMessages = messages.map(({ role, content }) => ({ role, content }));

    if (fileContent && fileName) {
      const lastMsg = apiMessages[apiMessages.length - 1];
      const filePrompt = `The user has uploaded a file: ${fileName}. Analyze its contents and respond helpfully.`;

      if (fileType === 'pdf') {
        lastMsg.content = [
          { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: fileContent } },
          { type: 'text', text: `${lastMsg.content}\n\n${filePrompt}` },
        ];
      } else if (fileType === 'image') {
        const mediaType = fileMimeType || 'image/png';
        lastMsg.content = [
          { type: 'image', source: { type: 'base64', media_type: mediaType, data: fileContent } },
          { type: 'text', text: `${lastMsg.content}\n\n${filePrompt}` },
        ];
      } else {
        // Text files — append inline
        lastMsg.content = `${lastMsg.content}\n\n${filePrompt}\n\nFile contents:\n${fileContent}`;
      }
    }

    const result = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      messages: apiMessages,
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
