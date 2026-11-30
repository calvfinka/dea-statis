import test from "node:test";
import assert from "node:assert/strict";
import { cekSatu, artisCek, aman, judul } from "../worker/cek.js";
import { ADMIN_ORIGIN } from "../worker/artis.js";

const res = (body, status = 200) => async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
const AM = "https://music.apple.com/es/artist/reality-club/1468177977";

test("Apple Music: nama dari API menentukan", async () => {
  assert.equal((await cekSatu("applemusic", AM, "Sal Priadi", res({ results: [{ artistName: "Reality Club" }] }))).status, "salah");
  assert.equal((await cekSatu("applemusic", AM, "Reality Club", res({ results: [{ artistName: "Reality Club" }] }))).status, "cocok");
  assert.equal((await cekSatu("applemusic", AM, "Reality Club", res({ results: [] }))).dibaca, false);
});
test("404 salah; diblokir atau judul generik tidak terbaca", async () => {
  const ig = "https://www.instagram.com/salpriadi/";
  assert.equal((await cekSatu("instagram", ig, "Sal Priadi", res("", 404))).status, "salah");
  for (const f of [res("", 429), res("<title>Instagram</title>"), async () => { throw new Error("x"); }]) assert.equal((await cekSatu("instagram", ig, "Sal Priadi", f)).dibaca, false);
  assert.equal((await cekSatu("instagram", ig, "Sal Priadi", res('<meta property="og:title" content="Toko Baju (&#064;salpriadi)">'))).status, "ragu");
});
test("hanya host platform yang dibuka", async () => {
  for (const u of ["http://instagram.com/a", "https://evil.com/a", "https://instagram.com.evil.com/a", "https://a@instagram.com/a"]) assert.equal(aman("instagram", u), null);
  assert.equal(aman("toString", "https://instagram.com/a"), null);
  assert.equal(judul("<title>Halo &amp; Dunia</title>"), "Halo & Dunia");
});
test("rute: asal dan pemilik diperiksa", async () => {
  const req = (origin) => new Request("https://w/artis-cek", { method: "POST", headers: { Origin: origin }, body: JSON.stringify({ name: "Sal Priadi", links: [{ platform: "applemusic", url: AM }] }) });
  assert.equal((await artisCek(req("https://evil.com"), {})).status, 403);
  assert.equal((await artisCek(req(ADMIN_ORIGIN), {}, { owner: async () => false })).status, 403);
  const j = await (await artisCek(req(ADMIN_ORIGIN), {}, { owner: async () => true, fetch: res({ results: [{ artistName: "Reality Club" }] }) })).json();
  assert.equal(j.hasil[0].status, "salah");
});
