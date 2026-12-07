import test from "node:test";
import assert from "node:assert/strict";
import { buildIg, miripEvent, eventIg, ambilPostingan } from "../worker/event-ig.js";

const kota = [{ id: 1, name: "Bandung" }];
const today = "2026-12-02";
const env = { IG_ACCESS_TOKEN: "SECRET_TOKEN_123", IG_USER_ID: "1789" };
const TEKS = "BANDUNG NIGHT MARKET 12 DESEMBER 2026 Lapangan Gasibu Bandung HTM Rp 25.000 Oleh Komunitas Kota Hits Live music Hindia";
const ev = { title: "Bandung Night Market", category: "festival", city: "Bandung", start: "2026-12-12", end: "", venue: "Lapangan Gasibu", price: "Rp 25.000", organizer: "Komunitas Kota Hits", lineup: "Hindia", description: "Pasar malam kreatif dengan jajanan, produk lokal, dan hiburan musik langsung yang seru untuk dinikmati bareng teman di akhir pekan.", ticket_url: "" };
const vision = async () => JSON.stringify({ teks: TEKS, event: ev });
const jpg = new Uint8Array(3000); jpg[0] = 0xff; jpg[1] = 0xd8; jpg[2] = 0xff;
const gambar = async () => ({ type: "image/jpeg", buf: jpg });
const post = (n, o = {}) => ({ id: "m" + n, caption: "Night Market 12 Desember! Tiket HTM Rp 25.000", media_type: "IMAGE", media_url: "https://cdn.ig/" + n + ".jpg", permalink: "https://www.instagram.com/p/P" + n + "/", timestamp: "2026-11-30T10:00:00+0000", ...o });
const mkFetch = (data, log = []) => async (url) => {
  log.push(url);
  if (/business_discovery/.test(decodeURIComponent(url))) { const u = /username\(([^)]+)\)/.exec(decodeURIComponent(url))[1]; const d = data[u]; if (d === "ERR") return new Response(JSON.stringify({ error: { message: "Cannot find user (token SECRET_TOKEN_123)", code: 110 } }), { status: 400 }); return new Response(JSON.stringify({ business_discovery: { username: u, media: { data: d || [] } } })); }
  if (/\/tags/.test(url)) return new Response(JSON.stringify({ data: data.__tags || [] }));
  return new Response("{}", { status: 404 });
};
const body = (o = {}) => ({ today, cities: kota, existing: [], style: [], accounts: ["kotahits"], tags: false, seen: [], ...o });

test("miripEvent: butuh kata acara + tanggal", () => {
  assert.ok(miripEvent("Festival musik 12-14 Desember, tiket di bio"));
  assert.ok(!miripEvent("Selamat pagi semuanya, semangat ya!"));
  assert.ok(!miripEvent("Promo tiket hari ini"));
});
test("alur: akun penyelenggara -> poster dibaca -> draf, source_ig = akun, selalu draft", async () => {
  const r = await buildIg(body(), env, { fetch: mkFetch({ kotahits: [post(1)] }), gambar, vision });
  assert.ok(r.ok); assert.equal(r.hasil.length, 1);
  const h = r.hasil[0];
  assert.equal(h.event.status, "draft"); assert.equal(h.event.source_ig, "kotahits");
  assert.match(h.event.catatan.join(" "), /instagram\.com\/p\/P1/);
  assert.equal(h.poster_url, "https://cdn.ig/1.jpg");
});
test("tanpa rahasia Worker -> galat config yang jelas, tanpa memanggil Graph", async () => {
  const f = async () => { throw new Error("tidak boleh"); };
  const r = await buildIg(body(), {}, { fetch: f, gambar, vision });
  assert.equal(r.code, "config");
});
test("token tidak pernah bocor ke pesan galat; akun gagal dilaporkan", async () => {
  const r = await buildIg(body({ accounts: ["bagus", "rusak"] }), env, { fetch: mkFetch({ bagus: [post(1)], rusak: "ERR" }), gambar, vision });
  const s = JSON.stringify(r);
  assert.ok(!s.includes("SECRET_TOKEN_123")); assert.equal(r.gagalAkun.length, 1);
});
test("token dikirim hanya ke graph.facebook.com", async () => {
  const log = []; await buildIg(body(), env, { fetch: mkFetch({ kotahits: [] }, log), gambar, vision });
  assert.ok(log.length && log.every((u) => u.startsWith("https://graph.facebook.com/")));
});
test("video, postingan lama, non-event, dan yang sudah pernah dibaca dilewati (hemat kuota model)", async () => {
  let n = 0; const v = async () => { n++; return vision(); };
  const data = { kotahits: [post(1, { media_type: "VIDEO" }), post(2, { timestamp: "2026-09-01T00:00:00+0000" }), post(3, { caption: "Selamat pagi!" }), post(4), post(5)] };
  const r = await buildIg(body({ seen: ["https://www.instagram.com/p/P4/"] }), env, { fetch: mkFetch(data), gambar, vision: v });
  assert.equal(n, 1); assert.equal(r.hasil.length, 1); assert.equal(r.hasil[0].permalink, "https://www.instagram.com/p/P5/");
  assert.ok(r.dilewati.some((x) => /sudah pernah/.test(x.alasan)));
});
test("batas 6 postingan dibaca per permintaan", async () => {
  let n = 0; const v = async () => { n++; return vision(); };
  const data = { kotahits: Array.from({ length: 8 }, (_, i) => post(i + 10)) };
  await buildIg(body(), env, { fetch: mkFetch(data), gambar, vision: v });
  assert.equal(n, 6);
});
test("event yang sama dari akun penyelenggara dan dari tag tidak ditampilkan dobel", async () => {
  const data = { kotahits: [post(1)], __tags: [post(2, { username: "temanku" })] };
  const r = await buildIg(body({ tags: true }), env, { fetch: mkFetch(data), gambar, vision });
  assert.equal(r.hasil.length, 1);
});
test("duplikat dengan postingan yang sudah ada ditandai", async () => {
  const r = await buildIg(body({ existing: [{ title: "Bandung Night Market", city_id: 1, event_date: "2026-12-12" }] }), env, { fetch: mkFetch({ kotahits: [post(1)] }), gambar, vision });
  assert.ok(r.hasil[0].duplikat);
});
test("nama akun tidak valid (injeksi path/query) dibuang", async () => {
  const log = []; await buildIg(body({ accounts: ["a)}&x=1", "../etc", "ok.akun"] }), env, { fetch: mkFetch({ "ok.akun": [] }, log), gambar, vision });
  assert.equal(log.length, 1); assert.match(decodeURIComponent(log[0]), /username\(ok\.akun\)/);
});
test("gambar gagal diambil / Dea gagal membaca -> dilewati dengan alasan, tidak menjatuhkan semuanya", async () => {
  const data = { kotahits: [post(1), post(2)] }; let i = 0;
  const g = async () => (i++ ? null : { type: "image/jpeg", buf: jpg });
  const r = await buildIg(body(), env, { fetch: mkFetch(data), gambar: g, vision });
  assert.equal(r.hasil.length, 1); assert.ok(r.dilewati.some((x) => /gambar/.test(x.alasan)));
});
const req = (b, origin = "https://admin.gowithdme.com") => new Request("https://w/event-ig", { method: "POST", headers: { Origin: origin }, body: JSON.stringify(b) });
test("hanya origin admin + Pemilik; config kosong -> 503", async () => {
  const d = { fetch: mkFetch({}), gambar, vision, owner: async () => true };
  assert.equal((await eventIg(req(body(), "https://evil.com"), env, d)).status, 403);
  assert.equal((await eventIg(req(body()), env, { ...d, owner: async () => false })).status, 403);
  assert.equal((await eventIg(req(body()), {}, d)).status, 503);
  assert.equal((await eventIg(req(body()), env, d)).status, 200);
});
