// functions/test-gemini.js — buka https://dea-web.pages.dev/test-gemini
// Tes: env, Gemini (tiap model), Supabase (baca, tulis, hapus). Key tidak pernah ditampilkan.

const MODELS = ['gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-3.5-flash-lite'];

export async function onRequestGet(context) {
  const { env } = context;
  const out = [];

  const names = ['GEMINI_API_KEY', 'DISCORD_PUBLIC_KEY', 'DISCORD_APPLICATION_ID', 'DISCORD_BOT_TOKEN', 'SUPABASE_URL'];
  for (const n of names) out.push(`ENV ${n}: ${env[n] ? 'ada' : 'KOSONG'}`);
  out.push(`ENV SUPABASE_SERVICE_ROLE_KEY: ${env.SUPABASE_SERVICE_ROLE_KEY ? 'ada' : 'kosong'}`);
  out.push(`ENV SUPABASE_ANON_KEY: ${env.SUPABASE_ANON_KEY ? 'ada' : 'kosong'}`);

  out.push('\n=== GEMINI ===');
  for (const model of env.GEMINI_MODEL ? [env.GEMINI_MODEL] : MODELS) {
    try {
      const gc = { maxOutputTokens: 50 };
      if (model.startsWith('gemini-2.5')) gc.thinkingConfig = { thinkingBudget: 0 };
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY || '' },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'say hi' }] }], generationConfig: gc }),
        signal: AbortSignal.timeout(15000),
      });
      const t = await r.text();
      out.push(`[${model}] ${r.status} ${t.slice(0, 400).replace(/\s+/g, ' ')}`);
    } catch (e) {
      out.push(`[${model}] FETCH ERROR: ${e.message}`);
    }
  }

  out.push('\n=== SUPABASE ===');
  const key = env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_ANON_KEY;
  if (!env.SUPABASE_URL || !key) {
    out.push('SUPABASE_URL / key belum diset.');
  } else {
    const base = env.SUPABASE_URL.replace(/\/$/, '') + '/rest/v1/dea_memory';
    const h = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
    try {
      let r = await fetch(`${base}?select=id&limit=1`, { headers: h, signal: AbortSignal.timeout(5000) });
      out.push(`READ: ${r.status} ${(await r.text()).slice(0, 300)}`);

      r = await fetch(base, {
        method: 'POST',
        headers: { ...h, Prefer: 'return=minimal' },
        body: JSON.stringify({ user_id: 'test-gemini', username: 'tester', question: 'ping', answer: 'pong' }),
        signal: AbortSignal.timeout(5000),
      });
      out.push(`WRITE: ${r.status} ${(await r.text()).slice(0, 300)}`);

      r = await fetch(`${base}?user_id=eq.test-gemini`, { method: 'DELETE', headers: h, signal: AbortSignal.timeout(5000) });
      out.push(`CLEANUP: ${r.status}`);
    } catch (e) {
      out.push(`SUPABASE FETCH ERROR: ${e.message}`);
    }
  }

  return new Response(out.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
