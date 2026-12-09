import test from "node:test";
import assert from "node:assert/strict";
import worker, { fitPrompt, keAku, isSizeErr } from "../worker/worker.js";
import { ngobrolPersona, NGOBROL_PERSONA, pilihContoh, CONTOH_GAYA } from "../worker/persona.js";
process.on("unhandledRejection", () => {});

const PANJANG = "dea, jelasin dong panjang-panjang, kenapa sih tiap aku buka codespace tuh suka refresh ulang, terus aku harus deploy ulang ke github, terus aku pengennya di panel admin aja ada tombol deploy biar gak ribet, bisa gak sih? jelasin pake bahasa santai kayak lagi ngobrol sama aku, jangan kaku, jangan pake tebal sama ###, pake beb juga ya";

test("persona per permintaan: hanya 3 contoh, 12 contoh tetap utuh di NGOBROL_PERSONA", () => {
  const p = ngobrolPersona(PANJANG, 3);
  assert.equal((p.match(/\nUser: /g) || []).length, 3);
  assert.ok(p.length < NGOBROL_PERSONA.length - 2000);
  assert.ok(p.includes("Diri: \"aku\"") && p.includes("Aku Dea, AI-nya GoWithDME.") && p.includes("BAHASA\n"));
  assert.equal((NGOBROL_PERSONA.match(/\nUser: /g) || []).length, CONTOH_GAYA.length);
});
test("pilihContoh: yang nyambung dipilih, stabil, selalu n buah", () => {
  const a = pilihContoh("aku capek banget hari ini", 3);
  assert.equal(a.length, 3);
  assert.ok(a.some(([u]) => /capek/.test(u)));
  assert.deepEqual(pilihContoh("aku capek banget hari ini", 3), a);
  assert.equal(pilihContoh("", 3).length, 3);
  assert.equal(pilihContoh("xyzzy qqq", 3).length, 3);
});
test("fitPrompt: buang lapisan opsional dulu, lalu riwayat lama; pesan terakhir utuh", () => {
  const core = "PERSONA ".repeat(200), opt1 = "OPSI1 ".repeat(1500), opt2 = "OPSI2 ".repeat(1500);
  const sys = core + "\n\n" + opt1 + "\n\n" + opt2;
  const hist = [{ role: "user", content: "a".repeat(3000) }, { role: "assistant", content: "b".repeat(3000) }, { role: "user", content: "pesan terakhir" }];
  const r = fitPrompt(sys, hist, [opt1, opt2], 1200);
  assert.ok(r.system.includes(core) && !r.system.includes("OPSI1") && !r.system.includes("OPSI2"));
  assert.equal(r.history[r.history.length - 1].content, "pesan terakhir");
  assert.equal(r.history[0].role, "user");
  assert.ok(r.cutHistory >= 1);
  const kecil = fitPrompt("x", [{ role: "user", content: "hai" }], [opt1], 1200);
  assert.equal(kecil.dropped.length, 0);
});
test("keAku dan isSizeErr", () => {
  assert.equal(keAku("Eh, gue tetep bantu. Gue siap"), "Eh, aku tetep bantu. Aku siap");
  assert.equal(keAku("guest dan gue."), "guest dan aku.");
  assert.ok(isSizeErr({ status: 413 }) && isSizeErr({ status: 400, message: "Request too large for model" }));
  assert.ok(!isSizeErr({ status: 429, message: "rate limit" }) && !isSizeErr(null));
});

/* ---- uji ujung ke ujung dengan Groq tiruan yang menolak permintaan > 8000 token seperti aslinya ---- */
const realFetch = globalThis.fetch;
const enc = new TextEncoder();
let seen = [];
const groqMock = async (init) => {
  const b = JSON.parse(init.body);
  const inTok = Math.ceil(b.messages.reduce((a, m) => a + String(m.content).length, 0) / 3);
  seen.push({ model: b.model, inTok, max: b.max_tokens, system: b.messages[0].content, msgs: b.messages.slice(1).map((m) => m.content).join(' | ') });
  if (inTok + b.max_tokens > 8000) return new Response(JSON.stringify({ error: { message: "Request too large for model on tokens per minute (TPM): Limit 8000, Requested " + (inTok + b.max_tokens) } }), { status: 413 });
  return new Response(new ReadableStream({ start(c) { c.enqueue(enc.encode("data: " + JSON.stringify({ choices: [{ delta: { content: "Oke beb, gini ceritanya." }, finish_reason: "stop" }] }) + "\n\ndata: [DONE]\n\n")); c.close(); } }), { status: 200 });
};
const mockFetch = async (url, init) => (String(url).includes("api.groq.com") ? groqMock(init) : new Response("[]", { status: 200, headers: { "content-type": "application/json" } }));
let n = 0;
async function kirim(history, env = { GROQ_API_KEY: "k", GROQ_FIRST_MS: "500", STREAM_IDLE_MS: "800" }, extra = {}) {
  const ip = "10.7.0." + (n++ & 255);
  const res = await worker.fetch(new Request("https://x/", { method: "POST", headers: { Origin: "https://ai.gowithdme.com", "content-type": "application/json", "CF-Connecting-IP": ip }, body: JSON.stringify({ mode: "ngobrol", stream: true, web: false, history, ...extra }) }), env, { waitUntil() {} });
  return { res, text: await res.text() };
}
const silent = (fn) => async () => { const e = console.error, l = console.log; console.error = () => {}; console.log = () => {}; globalThis.fetch = mockFetch; seen = []; try { await fn(); } finally { console.error = e; console.log = l; globalThis.fetch = realFetch; } };

test("pertanyaan panjang (kasus screenshot) tetap terjawab, prompt muat anggaran, 3 contoh saja", silent(async () => {
  const hist = [
    { role: "user", content: "hi dea" },
    { role: "assistant", content: "Eh, kenalan dulu yuk, namamu siapa? Kalau nggak mau sebut, bilang \"lewati\" aja, gue tetep bantu kok." },
    { role: "user", content: "aku siapa ya, nanti dulu kamu dulu dong" },
    { role: "assistant", content: "Waduh, masa udah lupa nama diri sendiri? Kasih tau gue dulu deh." },
    { role: "user", content: PANJANG }
  ];
  const { res, text } = await kirim(hist);
  assert.equal(res.status, 200);
  assert.match(text, /gini ceritanya/);
  assert.ok(!/ramai banget/.test(text));
  const s = seen[0];
  assert.ok(s.inTok + s.max <= 8000, "masukan + max_tokens harus muat batas Groq: " + (s.inTok + s.max));
  assert.equal((s.system.match(/\nUser: /g) || []).length, 3);
  assert.ok(!/\bgue\b/i.test(s.msgs), "riwayat tidak boleh lagi membawa kata 'gue' ke model");
}));
test("kepanjangan yang tak bisa diselamatkan: pesan jelas, bukan 'server ramai', jatah kembali", silent(async () => {
  const env = { GROQ_API_KEY: "k", GROQ_FIRST_MS: "500", PROMPT_BUDGET_TOK: "999999", GROQ_TPM: "8000" };
  const g = globalThis.fetch;
  globalThis.fetch = async (u, i) => (String(u).includes("api.groq.com") ? new Response(JSON.stringify({ error: { message: "Request too large" } }), { status: 413 }) : g(u, i));
  const { res, text } = await kirim([{ role: "user", content: PANJANG }], env);
  assert.ok(res.status === 200 || res.status === 413); // pesan panjang = jalur Thinking (aliran 200); jalur biasa = 413
  assert.match(text, /kepanjangan/);
  assert.ok(!/ramai/.test(text));
}));
