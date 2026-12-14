// PL Book assistant: passes questions to an AI provider so the API key never sits in the app.
// Works with any provider that speaks the OpenAI chat format (Google Gemini free tier, Groq, xAI Grok, ...).
// Deploy in Supabase: Edge Functions > Deploy a new function > Via editor > name it plbook-ai > paste this file > Deploy.
// Then Edge Functions > Secrets:
//   AI_API_KEY    your key (Gemini: aistudio.google.com/apikey). You type this yourself.
//   AI_BASE_URL   Gemini: https://generativelanguage.googleapis.com/v1beta/openai
//   AI_MODEL      Gemini: gemini-3.8-flash
//   AI_REASONING  optional: low / medium / high (how hard the model thinks before answering)
// Only signed-in members of a platoon can use it, so strangers cannot spend your quota.
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const env = (...names: string[]) => names.map((n) => Deno.env.get(n)).find((v) => v);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply({ error: 'POST only' }, 405);
  try {
    const auth = req.headers.get('Authorization') ?? '';
    const anon = env('SUPABASE_ANON_KEY') ?? req.headers.get('apikey') ?? '';
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, anon, { global: { headers: { Authorization: auth } } });
    const { data: who } = await sb.auth.getUser(auth.replace(/^Bearer\s+/i, ''));
    if (!who?.user) return reply({ error: 'Sign in to use the assistant.' }, 401);
    const { data: m } = await sb.from('members').select('unit_id').eq('user_id', who.user.id).limit(1);
    if (!m?.length) return reply({ error: 'Only members of a platoon can use the assistant.' }, 403);

    const key = env('AI_API_KEY', 'XAI_API_KEY');
    if (!key) return reply({ error: 'The AI key is not set yet. Add AI_API_KEY under Edge Functions > Secrets.' }, 503);
    const base = (env('AI_BASE_URL', 'XAI_BASE_URL') ?? 'https://generativelanguage.googleapis.com/v1beta/openai').replace(/\/+$/, '');
    const model = env('AI_MODEL', 'XAI_MODEL') ?? 'gemini-3.8-flash';
    const effort = env('AI_REASONING');

    const body = await req.json().catch(() => ({}));
    const system = String(body.system ?? '').slice(0, 60000);
    const messages = (Array.isArray(body.messages) ? body.messages : []).slice(-12).map((x: { role?: string; content?: unknown }) => ({
      role: x.role === 'assistant' ? 'assistant' : 'user',
      content: String(x.content ?? '').slice(0, 8000),
    }));
    if (!messages.length) return reply({ error: 'Empty question.' }, 400);

    const r = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model, messages: [{ role: 'system', content: system }, ...messages], temperature: 0.3, max_tokens: 8000,
        ...(effort ? { reasoning_effort: effort } : {}),
      }),
    });
    const raw = await r.json().catch(() => ({}));
    const j = Array.isArray(raw) ? raw[0] ?? {} : raw;   // Gemini sends errors as a one-item list
    if (!r.ok) return reply({ error: j?.error?.message ?? j?.error ?? `The AI service said ${r.status}.` }, 502);
    const text = j?.choices?.[0]?.message?.content ?? '';
    return reply({ reply: text || '(The AI sent back an empty answer. Try asking again.)', model: j?.model ?? model });
  } catch (e) {
    return reply({ error: String((e as Error)?.message ?? e) }, 500);
  }
});
