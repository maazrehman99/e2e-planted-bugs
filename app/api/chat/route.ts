import type { ModelMessage } from 'ai';
import { runAssistant } from '@/lib/assistant';
import { activeFault } from '@/lib/faults';

// POST { messages: [{ role, content }], fault?: string } -> { reply, toolCalls, usage, model }
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const messages = Array.isArray(body?.messages) ? (body.messages as ModelMessage[]).slice(-20) : null;
  if (!messages?.length) return Response.json({ error: 'messages is required' }, { status: 400 });
  try {
    const out = await runAssistant(messages, activeFault(body?.fault));
    return Response.json(out);
  } catch (e) {
    console.error('chat failed:', e);
    return Response.json({ error: 'The assistant is unavailable. Try again.' }, { status: 502 });
  }
}
