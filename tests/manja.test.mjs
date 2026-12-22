import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTOH_MANJA, BLOK_MANJA, NGOBROL_PERSONA } from '../worker/persona.js';
import w from '../worker/worker.js';

test('contoh manja: 3 buah, 4-6 kalimat, dua paragraf, ditutup tanya/godaan', () => {
  assert.equal(CONTOH_MANJA.length, 3);
  for (const [, d] of CONTOH_MANJA) {
    assert.equal(d.split('\n\n').length, 2, d);
    const n = d.split(/(?<=[.?!])(?:\s|$)|\n\n/).filter((x) => /[a-z]/i.test(x)).length;
    assert.ok(n >= 4 && n <= 6, n + ' ' + d);
    assert.match(d, /\? ?\S{0,3}$/u);
  }
});

test('aturan sapaan 3-4 kalimat', () => {
  assert.ok(NGOBROL_PERSONA.includes('dibales 3-4 kalimat'));
  assert.ok(!NGOBROL_PERSONA.includes('dibales 1-2 kalimat'));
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
