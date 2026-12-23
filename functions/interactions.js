// functions/interactions.js — DEA AI (Discord slash command /dea)
// Env: GEMINI_API_KEY, DISCORD_PUBLIC_KEY
// Sengaja tanpa ingatan: balasan tampil di channel umum, jadi tanya-jawab tidak disimpan dan riwayat lama tidak dibaca.
// Opsional: GEMINI_MODEL (paksa 1 model)

const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash'];

const PERSONA =
  'Kamu adalah Dea, AI assistant komunitas GoWithDME. Gaya: friendly, gaul, bahasa Indonesia santai, ' +
  'jangan kaku. Jawab maksimal 3 kalimat.';

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });

const hexToBytes = (hex) => {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
};

async function verifyDiscord(request, rawBody, publicKey) {
  try {
    const sig = request.headers.get('X-Signature-Ed25519');
    const ts = request.headers.get('X-Signature-Timestamp');
    if (!sig || !ts || !publicKey) return false;
    const data = new TextEncoder().encode(ts + rawBody);
    for (const name of ['Ed25519', 'NODE-ED25519']) {
      try {
        const key = await crypto.subtle.importKey(
          'raw', hexToBytes(publicKey),
          name === 'Ed25519' ? { name } : { name, namedCurve: 'NODE-ED25519' },
          false, ['verify']
        );
        return await crypto.subtle.verify(name, key, hexToBytes(sig), data);
      } catch (_) { /* coba algoritma berikutnya */ }
    }
    return false;
  } catch (_) {
    return false;
  }
}

// ---------- Gemini ----------
async function askGemini(env, question) {
  const contents = [];
  contents.push({ role: 'user', parts: [{ text: question }] });

  const models = env.GEMINI_MODEL ? [env.GEMINI_MODEL] : MODELS;
  let lastErr = '';

  for (const model of models) {
    const generationConfig = { maxOutputTokens: 600, temperature: 0.9 };
    if (model.startsWith('gemini-2.5')) generationConfig.thinkingConfig = { thinkingBudget: 0 };

    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: PERSONA }] },
        contents,
        generationConfig,
      }),
      signal: AbortSignal.timeout(20000),
    });
    const raw = await res.text();

    if (res.ok) {
      let data;
      try { data = JSON.parse(raw); } catch (_) { data = null; }
      const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
      if (text) return text;
      lastErr = `[${model}] 200 tapi kosong: ${raw}`;
      continue;
    }
    lastErr = `[${model}] HTTP ${res.status}: ${raw}`;
    if (![400, 404, 429, 500, 503].includes(res.status)) break; // 401/403 dll: ganti model tidak membantu
  }
  throw new Error(lastErr);
}

async function patchDiscord(appId, token, content) {
  const r = await fetch(`https://discord.com/api/v10/webhooks/${appId}/${token}/messages/@original`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: content.slice(0, 1900) || '(kosong)' }),
  });
  return r;
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const rawBody = await request.text();

  if (!(await verifyDiscord(request, rawBody, env.DISCORD_PUBLIC_KEY))) {
    return new Response('invalid request signature', { status: 401 });
  }

  let body;
  try { body = JSON.parse(rawBody); } catch (_) { return new Response('bad json', { status: 400 }); }

  // 1. PING
  if (body.type === 1) return json({ type: 1 });

  // 2. Slash command
  if (body.type === 2) {
    const question = String(body.data?.options?.[0]?.value || 'halo').slice(0, 1500);
    const appId = body.application_id || env.DISCORD_APPLICATION_ID;
    const token = body.token;
    context.waitUntil((async () => {
      let answer;
      try {
        answer = await askGemini(env, question);
      } catch (e) {
        console.error('DISCORD_GEMINI_FAIL ' + String(e?.message).slice(0, 200));
        answer = 'Dea lagi gangguan nih, coba lagi sebentar ya.';
      }
      try {
        await patchDiscord(appId, token, answer);
      } catch (_) { /* tidak ada yang bisa dilakukan lagi */ }
    })());

    // 3. Deferred
    return json({ type: 5 });
  }

  return new Response('ok');
}
