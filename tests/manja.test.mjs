import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTOH_MANJA, BLOK_MANJA, NGOBROL_PERSONA } from '../worker/persona.js';
import w from '../worker/worker.js';

test('contoh manja: 3 buah, panjang bervariasi, maksimal satu emoji', () => {
  assert.equal(CONTOH_MANJA.length, 3);
  const panjang = CONTOH_MANJA.map(([, d]) => d.length);
  assert.ok(Math.max(...panjang) > 3 * Math.min(...panjang), String(panjang));
  for (const [, d] of CONTOH_MANJA) assert.ok((d.match(/\p{Extended_Pictographic}/gu) || []).length <= 1, d);
});

test('aturan anti-robot ada di persona', () => {
  for (const s of ['DILARANG poin-poin', 'DILARANG menutup balasan', 'paling banyak satu per balasan', 'CONTOH RITME', 'TANPA REM']) assert.ok(NGOBROL_PERSONA.includes(s), s);
});

async function prompt(isi) {
  const asli = globalThis.fetch;
  let kirim = '';
  globalThis.fetch = async (u, o) => {
    if (!String(u).includes('generateContent')) return new Response('[]', { status: 404 });
    kirim = JSON.parse(o.body).systemInstruction.parts.map((p) => p.text).join('');
    return Response.json({ candidates: [{ content: { parts: [{ text: 'haii' }] }, finishReason: 'STOP' }] });
  };
  try {
    const messages = isi.map((content, i) => ({ role: i % 2 ? 'assistant' : 'user', content }));
    await w.fetch(new Request('https://x/', { method: 'POST', headers: { Origin: 'https://ai.gowithdme.com', 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'ngobrol', history: messages }) }), { GEMINI_API_KEY: 'k' }, { waitUntil() {} });
    return kirim;
  } finally { globalThis.fetch = asli; }
}

test('contoh manja hanya dikirim saat digoda dan bukan di bawah 18', async () => {
  assert.ok((await prompt(['godain aku dong'])).includes(BLOK_MANJA));
  assert.ok(!(await prompt(['cara ke Bromo gimana?'])).includes(BLOK_MANJA));
  const anak = await prompt(['aku masih smp kak', 'oke', 'godain aku dong']);
  assert.ok(anak && !anak.includes(BLOK_MANJA));
});
