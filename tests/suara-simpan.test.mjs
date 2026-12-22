import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/worker.js";

const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const JWT = b({ alg: "HS256" }) + "." + b({ sub: "u1", exp: 4102444800 }) + "." + "s".repeat(30);
const ID = "11111111-1111-4111-8111-111111111111";
async function jalan(balas, env, body, token) {
  const asli = globalThis.fetch, log = [];
  globalThis.fetch = async (url, o = {}) => { log.push((o.method || "GET") + " " + url); return balas(String(url), o); };
  try {
    const res = await worker.fetch(new Request("https://w/", { method: "POST", headers: { Origin: "https://ai.gowithdme.com", ...(token ? { Authorization: "Bearer " + JWT } : {}) }, body: JSON.stringify({ voice: true, text: "halo", ...body }) }), env, { waitUntil() {} });
    return { res, log };
  } finally { globalThis.fetch = asli; }
}
const env = { SUPABASE_URL: "https://s.co", SUPABASE_SERVICE_KEY: "k", GEMINI_API_KEY: "g", GOOGLE_TTS_API_KEY: "c" };
const palsu = (suara, milik = true) => (u) => {
  if (u.includes("/auth/v1/user")) return Response.json({ id: "u1" });
  if (u.includes("/rest/v1/ai_messages?select")) return Response.json(milik ? [{ id: ID, suara }] : []);
  if (u.includes("generativelanguage")) return new Response("{}", { status: 429 });
  if (u.includes("texttospeech")) return Response.json({ audioContent: "UklGRg==" });
  if (u.includes("/_bersama/")) return new Response("", { status: 404 });
  return new Response("x");
};

test("Gemini gagal: Chirp dipakai, disimpan, dan dicatat", async () => {
  const { res, log } = await jalan(palsu(null), env, { msgId: ID }, true);
  assert.equal(res.headers.get("X-Suara-Mesin"), "chirp");
  assert.equal(res.headers.get("X-Suara-Simpan"), "1");
  assert.ok(log.some((l) => l.includes("/storage/v1/object/dea-suara/u1/" + ID + "/0-chirp.mp3")));
  assert.ok(log.some((l) => l.startsWith("PATCH")));
});

test("berkas tersimpan diputar tanpa memanggil TTS", async () => {
  const { res, log } = await jalan(palsu({ 0: "0-gemini.wav" }), env, { msgId: ID }, true);
  assert.equal(res.status, 200);
  assert.ok(!log.some((l) => /generativelanguage|texttospeech/.test(l)));
});

test("pesan orang lain dan tamu tidak menyentuh Storage", async () => {
  for (const token of [true, false]) {
    const { res, log } = await jalan(palsu({ 0: "0-gemini.wav" }, false), env, { msgId: ID }, token);
    assert.equal(res.headers.get("X-Suara-Simpan"), "0");
    assert.ok(!log.some((l) => l.includes("/storage/") && !l.includes("/_bersama/")));
  }
});

test("buat ulang: Gemini gagal, berkas Chirp lama tidak ditimpa", async () => {
  const { res, log } = await jalan(palsu({ 0: "0-chirp.mp3" }), env, { msgId: ID, ulang: true }, true);
  assert.equal(res.status, 503);
  assert.ok(!log.some((l) => /texttospeech/.test(l) || (l.startsWith("POST") && l.includes("/storage/"))));
});

test("suara yang pernah jadi dipakai ulang tanpa Gemini, juga untuk tamu", async () => {
  const gudang = new Map();
  const balas = (u, o) => {
    if (u.includes("generativelanguage")) return Response.json({ candidates: [{ content: { parts: [{ inlineData: { data: "UklGRg==" } }] } }] });
    if (o.method === "POST") { gudang.set(u, o.body); return new Response("{}"); }
    return gudang.has(u) ? new Response(gudang.get(u)) : new Response("", { status: 404 });
  };
  const satu = await jalan(balas, env, {}, false);
  assert.equal(satu.res.status, 200);
  const dua = await jalan(balas, { ...env, GEMINI_API_KEY: "", GOOGLE_TTS_API_KEY: "" }, {}, false);
  assert.equal(dua.res.status, 200);
  assert.equal((await dua.res.arrayBuffer()).byteLength, 4);
  assert.ok(!dua.log.some((l) => /generativelanguage|texttospeech/.test(l)));
});
