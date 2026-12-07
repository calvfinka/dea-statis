import test from "node:test";
import assert from "node:assert/strict";
import { discordHandler, verifikasi, ambilPertanyaan, bersihkanBalasan } from "../worker/discord.js";

const kp = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
const pub = Buffer.from(await crypto.subtle.exportKey("raw", kp.publicKey)).toString("hex");
const NOW = 1_800_000_000;
async function req(obj, { ts = String(NOW), bad = false, method = "POST" } = {}) {
  const body = JSON.stringify(obj);
  let sig = Buffer.from(await crypto.subtle.sign({ name: "Ed25519" }, kp.privateKey, new TextEncoder().encode(ts + body))).toString("hex");
  if (bad) sig = "00".repeat(64);
  return new Request("https://x.test/discord", { method, headers: { "X-Signature-Ed25519": sig, "X-Signature-Timestamp": ts }, body: method === "POST" ? body : undefined });
}
const env = { DISCORD_PUBLIC_KEY: pub };
const slash = (q, extra = {}) => ({ type: 2, application_id: "111", token: "tok", channel_id: "C1", member: { user: { id: "42" } }, data: { name: "dea", options: [{ type: 1, name: "tanya", options: [{ type: 3, name: "pertanyaan", value: q }] }] }, ...extra });
function bikin(chatImpl) {
  const log = { waits: [], patch: null, chatReq: null };
  const deps = { now: () => NOW, fetch: async (u, o) => { log.patch = { u, body: JSON.parse(o.body) }; return { ok: true, status: 200 }; },
    chat: async (r) => { log.chatReq = { headers: Object.fromEntries(r.headers), body: await r.json() }; return chatImpl(); } };
  return { log, deps, ctx: { waitUntil: (p) => log.waits.push(p) } };
}

test("verifikasi: tanda tangan benar lolos, salah ditolak", async () => {
  const body = "{}", sig = Buffer.from(await crypto.subtle.sign({ name: "Ed25519" }, kp.privateKey, new TextEncoder().encode("123" + body))).toString("hex");
  assert.equal(await verifikasi(body, sig, "123", pub), true);
  assert.equal(await verifikasi(body, sig, "124", pub), false);
  assert.equal(await verifikasi(body, "zz", "123", pub), false);
});
test("tanda tangan salah / kedaluwarsa / tanpa kunci ditolak", async () => {
  const { deps, ctx } = bikin(() => null);
  assert.equal((await discordHandler(await req({ type: 1 }, { bad: true }), env, ctx, deps)).status, 401);
  assert.equal((await discordHandler(await req({ type: 1 }, { ts: String(NOW - 4000) }), env, ctx, deps)).status, 401);
  assert.equal((await discordHandler(await req({ type: 1 }), {}, ctx, deps)).status, 503);
  assert.equal((await discordHandler(await req({ type: 1 }, { method: "GET" }), env, ctx, deps)).status, 405);
});
test("PING dijawab PONG", async () => {
  const { deps, ctx } = bikin(() => null);
  assert.deepEqual(await (await discordHandler(await req({ type: 1 }), env, ctx, deps)).json(), { type: 1 });
});
test("/dea tanya: jawab cepat 'mikir', lalu Dea menjawab lewat mesin yang sama dengan jatah tamu per pengguna Discord", async () => {
  const { log, deps, ctx } = bikin(() => new Response(JSON.stringify({ text: "Halo! @everyone ini jawaban Dea." }), { status: 200 }));
  const r = await discordHandler(await req(slash("ada konser apa di bandung?")), env, ctx, deps);
  assert.deepEqual(await r.json(), { type: 5 });
  await Promise.all(log.waits);
  assert.equal(log.chatReq.body.mode, "ngobrol");
  assert.equal(log.chatReq.body.stream, false);
  assert.equal(log.chatReq.headers["cf-connecting-ip"], "dc-42");
  assert.ok(!("authorization" in log.chatReq.headers));
  assert.equal(log.chatReq.headers.origin, "https://ai.gowithdme.com");
  assert.ok(log.patch.u.endsWith("/webhooks/111/tok/messages/@original"));
  assert.deepEqual(log.patch.body.allowed_mentions, { parse: [] });
  assert.ok(log.patch.body.content.includes("ini jawaban Dea") && !/@everyone/.test(log.patch.body.content));
});
test("batas pemakaian dan gangguan: pesan ramah, tidak bocor error", async () => {
  let m = bikin(() => new Response(JSON.stringify({ code: "quota", message: "Jatah chat tamu hari ini sudah habis." }), { status: 429 }));
  await discordHandler(await req(slash("halo")), env, m.ctx, m.deps); await Promise.all(m.log.waits);
  assert.ok(m.log.patch.body.content.includes("Jatah chat tamu"));
  m = bikin(() => { throw new Error("rahasia-internal"); });
  await discordHandler(await req(slash("halo")), env, m.ctx, m.deps); await Promise.all(m.log.waits);
  assert.ok(m.log.patch.body.content.includes("gangguan") && !m.log.patch.body.content.includes("rahasia"));
});
test("channel dibatasi, pertanyaan kosong atau terlalu panjang ditolak pribadi (tanpa memanggil Dea)", async () => {
  const m = bikin(() => new Response("{}"));
  const salah = await (await discordHandler(await req(slash("halo", { channel_id: "C9" })), { ...env, DISCORD_CHANNEL_IDS: "C1,C2" }, m.ctx, m.deps)).json();
  assert.equal(salah.data.flags, 64);
  assert.ok(salah.data.content.includes("<#C1>") === false && salah.data.content.includes("Dea AI"));
  const salah2 = await (await discordHandler(await req(slash("halo", { channel_id: "C9" })), { ...env, DISCORD_CHANNEL_IDS: "123456789" }, m.ctx, m.deps)).json();
  assert.ok(salah2.data.content.includes("<#123456789>"));
  assert.equal((await (await discordHandler(await req(slash("   ")), env, m.ctx, m.deps)).json()).data.flags, 64);
  assert.equal((await (await discordHandler(await req(slash("x".repeat(501))), env, m.ctx, m.deps)).json()).data.flags, 64);
  assert.equal(m.log.chatReq, null);
  assert.equal((await (await discordHandler(await req(slash("halo", { channel_id: "C2" })), { ...env, DISCORD_CHANNEL_IDS: "C1,C2" }, m.ctx, m.deps)).json()).type, 5);
});
test("ambilPertanyaan dan bersihkanBalasan", () => {
  assert.equal(ambilPertanyaan(slash("hai").data), "hai");
  assert.equal(ambilPertanyaan({ options: [{ type: 3, value: "langsung" }] }), "langsung");
  assert.ok(bersihkanBalasan("a ".repeat(2000)).length <= 1901);
  assert.equal(bersihkanBalasan(""), "Dea lagi bengong, coba tanya lagi ya.");
});

test("terpasang di Worker: POST /discord dijawab (PING) lewat default export, tanpa melewati rute chat", async () => {
  const w = (await import("../worker/worker.js")).default;
  const r = await w.fetch(await req({ type: 1 }, { ts: String(Math.floor(Date.now() / 1000)) }), env, { waitUntil() {} });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { type: 1 });
  assert.equal((await w.fetch(await req({ type: 1 }, { bad: true, ts: String(Math.floor(Date.now() / 1000)) }), env, { waitUntil() {} })).status, 401);
});
