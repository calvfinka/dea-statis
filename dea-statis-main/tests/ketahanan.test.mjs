import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/worker.js";
/* Uji ketahanan obrolan: Worker asli + provider AI tiruan yang sengaja gagal (503, timeout, putus di tengah, macet, kosong, kena safety). */
process.on("unhandledRejection", () => {});
const realFetch = globalThis.fetch;
const enc = new TextEncoder();
const sse = (parts, { stallAfter, errAfter } = {}) => {
  let i = 0;
  return new Response(new ReadableStream({
    async pull(c) {
      if (errAfter != null && i === errAfter) { c.close(); return; }
      if (stallAfter != null && i === stallAfter) { await new Promise(() => {}); }
      if (i >= parts.length) { c.enqueue(enc.encode('data: [DONE]\n\n')); c.close(); return; }
      c.enqueue(enc.encode('data: ' + JSON.stringify({ choices: [{ delta: { content: parts[i++] } }] }) + '\n\n'));
    }
  }), { status: 200, headers: { 'content-type': 'text/event-stream' } });
};
const gemSse = (parts) => new Response(parts.map((t, i) => 'data: ' + JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] }, ...(i === parts.length - 1 ? { finishReason: 'STOP' } : {}) }] }) + '\n\n').join(''), { status: 200 });
let behave = {};
const mockFetch = async (url, init) => {
  const u = String(url);
  if (u.includes('api.x.ai')) return behave.grok(init);
  if (u.includes('generativelanguage')) return behave.gemini(init);
  if (u.includes('api.groq.com')) return behave.groq(init);
  return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });
};
const env = { GROK_API_KEY: 'k', GEMINI_API_KEY: 'k', GROQ_API_KEY: 'k', GROK_FIRST_MS: '300', GEMINI_FIRST_MS: '300', GROQ_FIRST_MS: '300', STREAM_IDLE_MS: "500" };
let ipn = 0;
async function chat(msg = 'halo dea, apa kabar hari ini?', extra = {}) {
  const ip = '10.0.' + (ipn++ >> 8) + '.' + (ipn & 255);
  const req = new Request('https://x/', { method: 'POST', headers: { Origin: 'https://ai.gowithdme.com', 'content-type': 'application/json', 'CF-Connecting-IP': ip }, body: JSON.stringify({ mode: 'ngobrol', stream: true, web: false, history: [{ role: 'user', content: msg }], ...extra }) });
  const res = await worker.fetch(req, env, { waitUntil() {} });
  let text = '', t0 = Date.now(), timedOut = false;
  if (res.body) {
    const rd = res.body.getReader(), dec = new TextDecoder();
    try {
      for (;;) {
        const r = await Promise.race([rd.read(), new Promise(r => setTimeout(() => r('TO'), 4000))]);
        if (r === 'TO') { timedOut = true; break; }
        if (r.done) break; text += dec.decode(r.value, { stream: true });
      }
    } catch (e) { text += '[[ERR ' + e.message + ']]'; }
  }
  return { status: res.status, text, timedOut, rem: res.headers.get('x-quota-remaining'), ms: Date.now() - t0 };
}
const bad = (s) => () => new Response('{"error":"x"}', { status: s });
const hang = (init) => new Promise((_, rej) => init.signal && init.signal.addEventListener('abort', () => rej(Object.assign(new Error('abort'), { name: 'AbortError' }))));

const silent = (fn) => async () => { const e = console.error, l = console.log; console.error = () => {}; console.log = () => {}; globalThis.fetch = mockFetch; try { await fn(); } finally { console.error = e; console.log = l; globalThis.fetch = realFetch; } };
test("model utama 503 -> cadangan menjawab", silent(async () => {
  behave = { grok: bad(503), gemini: () => gemSse(["Halo ", "dari gemini"]), groq: bad(500) };
  const r = await chat(); assert.equal(r.status, 200); assert.match(r.text, /dari gemini/);
}));
test("model utama timeout -> cadangan menjawab", silent(async () => {
  behave = { grok: hang, gemini: bad(500), groq: () => sse(["dari groq ok"]) };
  const r = await chat(); assert.match(r.text, /groq ok/);
}));
test("semua mati -> 503 ramah dan jatah dikembalikan", silent(async () => {
  const ip = "10.99.0.1";
  const call = () => worker.fetch(new Request("https://x/", { method: "POST", headers: { Origin: "https://ai.gowithdme.com", "content-type": "application/json", "CF-Connecting-IP": ip }, body: JSON.stringify({ mode: "ngobrol", stream: true, web: false, history: [{ role: "user", content: "halo dea" }] }) }), env, { waitUntil() {} });
  behave = { grok: bad(503), gemini: bad(503), groq: bad(503) };
  for (let i = 0; i < 3; i++) { const r = await call(); assert.equal(r.status, 503); }
  behave = { grok: bad(503), gemini: () => gemSse(["ok"]), groq: bad(503) };
  const r = await call(); await r.text();
  assert.equal(r.headers.get("x-quota-remaining"), "19");
}));
test("putus di tengah jawaban -> dilanjutkan model berikutnya, tidak terpotong diam-diam", silent(async () => {
  behave = { grok: () => sse(["Jawaban awal ", "yang terpotong ", "di sini ", "x"], { errAfter: 2 }), gemini: () => gemSse(["lanjutan lengkap."]), groq: () => sse(["Q"]) };
  const r = await chat(); assert.match(r.text, /Jawaban awal yang terpotong/); assert.match(r.text, /lanjutan lengkap/);
}));
test("aliran macet di tengah -> tidak menggantung, pindah model", silent(async () => {
  behave = { grok: () => sse(["Awal ", "jawaban "], { stallAfter: 2 }), gemini: () => gemSse(["selesai."]), groq: () => sse(["Q"]) };
  const r = await chat(); assert.equal(r.timedOut, false); assert.match(r.text, /selesai/);
}));
test("putus tanpa ada yang bisa melanjutkan -> penanda terpotong dikirim", silent(async () => {
  behave = { grok: () => sse(["Awal ", "jawaban ", "panjang "], { errAfter: 2 }), gemini: bad(503), groq: bad(503) };
  const r = await chat(); assert.match(r.text, /<!--cut-->/);
}));
test("200 tapi isi galat / kosong / kena safety -> pindah model", silent(async () => {
  behave = { grok: () => new Response('data: {"error":{"message":"overloaded"}}\n\n', { status: 200 }), gemini: () => new Response('data: {"candidates":[{"finishReason":"SAFETY"}]}\n\n', { status: 200 }), groq: () => sse(["groq nolong"]) };
  assert.match((await chat()).text, /groq nolong/);
  behave = { grok: () => new Response("", { status: 200 }), gemini: () => gemSse(["G ok"]), groq: () => sse(["Q"]) };
  assert.match((await chat()).text, /G ok/);
}));
test("hitungan dikirim ke model sebagai hasil mesin (pasti benar)", silent(async () => {
  let sys = "";
  const cap = (init) => { try { sys = JSON.parse(init.body).messages[0].content; } catch (e) {} return sse(["ok"]); };
  behave = { grok: cap, gemini: bad(500), groq: bad(500) };
  const r = await chat("berapa 1.250.000 x 12 ?");
  assert.equal(r.status, 200);
  assert.match(sys, /HASIL HITUNG/); assert.match(sys, /= 15\.000\.000/);
}));
