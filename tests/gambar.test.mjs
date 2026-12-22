/* node --test tests/gambar.test.mjs */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker from "../worker/worker.js";
import { susunPrompt, ditolak, buatGambar, GAYA_ANATOMI } from "../worker/gambar.js";

const window = {};
new Function("window", readFileSync(new URL("../js/gambar.js", import.meta.url), "utf8"))(window);
const G = window.DeaGambar;
const llm = (o) => async () => JSON.stringify(o);

test("niat gambar terdeteksi", () => {
  for (const t of ["buatin gambar kucing astronot", "Buatin gambar...  gunung", "gambar anatomi jantung", "ilustrasi orang naik gunung", "Dea, tolong buatkan aku ilustrasi konser", "gambarin naga dong", "bikin gambar sunset di Bromo", "can you draw a cat", "generate an image of Bali"])
    assert.equal(G.niat(t), true, t);
});
test("obrolan biasa tidak dibelokkan", () => {
  for (const t of ["gambaran biaya trip ke Jogja dong", "gambar ini bagus ga?", "gambarnya mana", "cara bikin gambar di canva gimana?", "cari gambar gunung Prau", "gambarkan situasi ekonomi sekarang", "aku lagi suka gambar", "bikin jokes receh", "gambar"])
    assert.equal(G.niat(t), false, t);
});
test("penanda riwayat akun bolak-balik", () => {
  const img = { url: "https://image.pollinations.ai/prompt/a%20cat?seed=1", anatomi: true };
  assert.deepEqual(G.bongkar({ content: G.kemas("Ini gambarnya.", img) }), { content: "Ini gambarnya.", img });
});
test("anatomi: gaya textbook, slang hilang", async () => {
  let dikirim = "";
  const r = await susunPrompt("gambar titit buat belajar", {}, async (_s, u) => { dikirim = u; return '{"anatomy":false,"prompt":"side view of the male reproductive system, titit"}'; });
  assert.doesNotMatch(dikirim + r.prompt, /titit/);
  assert.ok(r.anatomi && r.prompt.endsWith(GAYA_ANATOMI));
});
test("konten seksual dan anak ditolak; LLM gagal tidak memakai teks mentah", async () => {
  for (const q of ["gambar cewek bugil", "gambar titit anak sd", "draw a nude woman"]) assert.equal(ditolak(q), true, q);
  for (const q of ["gambar bakteri yang tidak terlihat mata telanjang", "gambar anak kucing", "gambar anatomi jantung untuk anak sd"]) assert.equal(ditolak(q), false, q);
  assert.deepEqual(await susunPrompt("gambar x", {}, llm({ refuse: true })), { gagal: "tolak" });
  assert.deepEqual(await susunPrompt("gambar kucing", {}, async () => { throw new Error("mati"); }), { gagal: "llm" });
});
test("penyedia: bawaan pollinations; fal tanpa key = galat config", async () => {
  const r = await buatGambar("gambar kucing", {}, llm({ prompt: "a cat" }));
  assert.match(r.url, /^https:\/\/image\.pollinations\.ai\/prompt\/a%20cat\?width=1024&height=1024&nologo=true&safe=true&seed=\d+$/);
  assert.deepEqual(await buatGambar("gambar kucing", { IMAGE_PROVIDER: "fal" }, llm({ prompt: "a cat" })), { gagal: "server" });
});
test("rute Worker { gambar:true }", async () => {
  const asli = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ choices: [{ message: { content: '{"prompt":"a cat"}' } }] }), { headers: { "Content-Type": "application/json" } });
  try {
    const req = new Request("https://w/", { method: "POST", headers: { Origin: "https://ai.gowithdme.com", "Content-Type": "application/json" }, body: JSON.stringify({ gambar: true, q: "gambar kucing" }) });
    const res = await worker.fetch(req, { GROQ_API_KEY: "x" }, { waitUntil() {} });
    assert.equal(res.status, 200);
    assert.match((await res.json()).gambar.url, /pollinations/);
  } finally { globalThis.fetch = asli; }
});
