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

import { pickLinks, subjek, saringTautan, mbSources, buildDraft } from "../worker/artis.js";
test("halaman artis lain yang hanya menyebut nama ditolak", () => {
  assert.deepEqual(pickLinks("Sal Priadi", [{ url: AM, title: "Sal Priadi & Reality Club on Apple Music" }, { url: "https://open.spotify.com/artist/aaaaaaaaaaaaaaaaaaaaaa", title: "Reality Club feat. Sal Priadi | Spotify" }]), []);
  for (const t of ["Sal Priadi", "\u200eSal Priadi on Apple Music", "Sal Priadi | Spotify", "Sal Priadi (@salpriadi) • Instagram", "Sal Priadi - YouTube"]) assert.ok(subjek(t, "Sal Priadi"), t);
});
test("calon salah dibuang, yang cocok dipilih", async () => {
  const c = ["a", "b", "c"].map((x) => ({ platform: "spotify", url: x }));
  const r = await saringTautan("N", c, async (p, u) => ({ status: { a: "salah", b: "ragu", c: "cocok" }[u] }));
  assert.deepEqual([r.links.map((l) => l.url), r.salah], [["c"], ["a"]]);
});
const ID = "11111111-1111-1111-1111-111111111111";
const mbFetch = (arts) => async (u) => new Response(JSON.stringify(u.includes("query=") ? { artists: arts } : { type: "Person", "life-span": { begin: "1992-01-01" }, "begin-area": { name: "Malang" }, relations: [{ url: { resource: "https://www.instagram.com/salpriadi/" } }] }));
test("MusicBrainz: hanya bila tunggal; tahun lahir tidak dipakai", async () => {
  const a = { id: ID, name: "Sal Priadi", country: "ID" };
  const r = await mbSources("Sal Priadi", mbFetch([a]), 0);
  assert.equal(r.sources[0].snippet, "Sal Priadi. Asal: Malang.");
  assert.equal((await mbSources("Sal Priadi", mbFetch([a, a]), 0)).sources.length, 0);
  const d = await buildDraft("Sal Priadi", "", {}, { search: async () => ({ ok: true, results: [] }), wiki: () => [], mb: () => r, llm: async () => "{}" });
  assert.equal(d.draft[0].field, "links");
});

import { dukungan } from "../worker/artis.js";
test("dukungan: dihitung per situs berbeda", () => {
  const s = (url) => ({ url, title: "Dewa 19", snippet: "band rock" });
  assert.equal(dukungan("Dewa 19", "rock", [s("https://id.wikipedia.org/wiki/a"), s("https://en.wikipedia.org/wiki/a")]), 1);
  assert.equal(dukungan("Dewa 19", "rock", [s("https://id.wikipedia.org/wiki/a"), s("https://musik.kompas.com/a")]), 2);
});
