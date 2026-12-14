// PL Book assistant: passes questions to Grok (xAI) so the API key never sits in the app.
// Deploy in Supabase: Edge Functions > Deploy a new function > Via editor > name it plbook-ai > paste this file > Deploy.
// Then Edge Functions > Secrets: add XAI_API_KEY (from console.x.ai). Optional: XAI_MODEL (default below).
// Only signed-in members of a platoon can use it, so strangers cannot spend your credits.
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply({ error: 'POST only' }, 405);
  try {
    const auth = req.headers.get('Authorization') ?? '';
    const anon = Deno.env.get('SUPABASE_ANON_KEY') ?? req.headers.get('apikey') ?? '';
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, anon, { global: { headers: { Authorization: auth } } });
    const { data: who } = await sb.auth.getUser(auth.replace(/^Bearer\s+/i, ''));
    if (!who?.user) return reply({ error: 'Sign in to use the assistant.' }, 401);
    const { data: m } = await sb.from('members').select('unit_id').eq('user_id', who.user.id).limit(1);
    if (!m?.length) return reply({ error: 'Only members of a platoon can use the assistant.' }, 403);

    const key = Deno.env.get('XAI_API_KEY');
    if (!key) return reply({ error: 'The AI key is not set yet. Add XAI_API_KEY under Edge Functions > Secrets.' }, 503);

    const body = await req.json().catch(() => ({}));
    const system = String(body.system ?? '').slice(0, 60000);
    const messages = (Array.isArray(body.messages) ? body.messages : []).slice(-12).map((x: { role?: string; content?: unknown }) => ({
      role: x.role === 'assistant' ? 'assistant' : 'user',
      content: String(x.content ?? '').slice(0, 8000),
    }));
    if (!messages.length) return reply({ error: 'Empty question.' }, 400);

    const r = await fetch(`${Deno.env.get('XAI_BASE_URL') ?? 'https://api.x.ai/v1'}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: Deno.env.get('XAI_MODEL') ?? 'grok-4', messages: [{ role: 'system', content: system }, ...messages], temperature: 0.3, max_tokens: 1800 }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return reply({ error: j?.error?.message ?? j?.error ?? `The AI service said ${r.status}.` }, 502);
    return reply({ reply: j?.choices?.[0]?.message?.content ?? '', model: j?.model });
  } catch (e) {
    return reply({ error: String((e as Error)?.message ?? e) }, 500);
  }
});
