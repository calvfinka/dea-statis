import test from 'node:test';
import assert from 'node:assert/strict';
import { panggilanDariUser } from '../worker/persona.js';
import w, { makeTidy } from '../worker/worker.js';

const u = (...t) => t.map((content) => ({ role: 'user', content }));

test('panggilan mesra hanya dihitung bila pengguna memanggil Dea', () => {
  for (const t of ['Gue lagi capek banget hari ini, boleh curhat?', 'tiketnya habis, sayang banget', 'aku sayang kucingku', 'buang tiketnya kan sayang', 'dia manggil aku beb', 'apa arti beb?', 'kamu sayang aku gak?']) assert.deepEqual(panggilanDariUser(u(t)), [], t);
  assert.deepEqual(panggilanDariUser(u('beb aku capek')), ['beb']);
  assert.deepEqual(panggilanDariUser(u('hai sayang')), ['sayang']);
  assert.deepEqual(panggilanDariUser(u('aku capek banget, sayang')), ['sayang']);
  assert.deepEqual(panggilanDariUser(u('beb aku capek', 'jangan panggil aku beb ya')), []);
});

test('sapaan sayang/beb dibuang, arti lain dibiarkan, juga saat streaming', () => {
  const kasus = { 'ehhh, sayang, capek banget ya 😔': 'ehhh, capek banget ya 😔', 'haii sayang! sini cerita': 'haii! sini cerita', 'capek ya, beb? cerita aja': 'capek ya? cerita aja', 'wah sayang banget tiketnya habis': 'wah sayang banget tiketnya habis', 'aku sayang kok sama kucingmu.': 'aku sayang kok sama kucingmu.' };
  for (const [masuk, keluar] of Object.entries(kasus)) {
    assert.equal(makeTidy(0, 2, true).all(masuk), keluar);
    for (const n of [1, 3, 7]) {
      const t = makeTidy(0, 2, true); let out = '';
      for (let i = 0; i < masuk.length; i += n) out += t.push(masuk.slice(i, i + n));
      assert.equal(out + t.flush(), keluar, n + ' ' + masuk);
    }
  }
});

async function jawab(isi) {
  const asli = globalThis.fetch;
  globalThis.fetch = async (url) => (String(url).includes('generateContent')
    ? Response.json({ candidates: [{ content: { parts: [{ text: 'ehhh, sayang, capek ya' }] }, finishReason: 'STOP' }] })
    : new Response('[]', { status: 404 }));
  try {
    const r = await w.fetch(new Request('https://x/', { method: 'POST', headers: { Origin: 'https://ai.gowithdme.com', 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'ngobrol', history: u(isi) }) }), { GEMINI_API_KEY: 'k' }, { waitUntil() {} });
    return (await r.json()).text;
  } finally { globalThis.fetch = asli; }
}

test('jawaban Worker: pengguna biasa tidak dipanggil sayang; yang memulai boleh', async () => {
  assert.equal(await jawab('gue lagi capek'), 'ehhh, capek ya');
  assert.equal(await jawab('hai sayang, aku capek'), 'ehhh, sayang, capek ya');
});
