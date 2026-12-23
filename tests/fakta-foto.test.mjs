import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/worker.js';

test('foto + tanya makna lagu: judul dibaca, dicari, hasilnya masuk ke prompt', async () => {
  const asli = globalThis.fetch, log = console.log, err = console.error;
  const cari = [], model = [];
  globalThis.fetch = async (url, init) => {
    const u = String(url), body = String((init && init.body) || '');
    if (u.includes('tavily')) {
      cari.push(JSON.parse(body).query);
      return new Response(JSON.stringify({ results: [{ title: 'Makna Expensive', url: 'https://example.com/a', content: 'Soal hubungan yang menguras tenaga.' }] }), { status: 200 });
    }
    if (u.includes('generativelanguage')) {
      model.push(body);
      const t = body.includes('Balas satu baris saja') ? 'Expensive - Rence, Noah Cyrus' : 'ok';
      const j = { candidates: [{ content: { parts: [{ text: t }] }, finishReason: 'STOP' }] };
      return new Response(u.includes('stream') ? 'data: ' + JSON.stringify(j) + '\n\n' : JSON.stringify(j), { status: 200 });
    }
    return new Response('[]', { status: 200 });
  };
  console.log = console.error = () => {};
  try {
    const req = new Request('https://x/', { method: 'POST', headers: { Origin: 'https://ai.gowithdme.com', 'content-type': 'application/json', 'CF-Connecting-IP': '10.9.9.9' },
      body: JSON.stringify({ mode: 'ngobrol', stream: true, history: [{ role: 'user', content: 'km paham dan tau makna lagu itu ga?' }], attachments: [{ type: 'image', mime: 'image/png', data: 'iVBORw0KGgoAAAANSUhEUg==', name: 'a.png' }] }) });
    const res = await worker.fetch(req, { GEMINI_API_KEY: 'k', TAVILY_API_KEY: 't' }, { waitUntil() {} });
    await res.text();
  } finally { globalThis.fetch = asli; console.log = log; console.error = err; }
  assert.match(cari[0] || '', /Expensive - Rence/);
  assert.ok(model.some((b) => b.includes('HASIL PENCARIAN INTERNET') && b.includes('JUJUR SOAL FAKTA')));
});
