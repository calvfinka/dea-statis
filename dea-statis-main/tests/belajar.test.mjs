/* Uji pelajaran dari keputusan Pemilik: node --test tests/belajar.test.mjs */
import test from "node:test";
import assert from "node:assert/strict";
import { domainInduk, bersihBelajar, terapkanSumber, ambilBelajarLayanan } from "../worker/belajar.js";
import { buildLengkapi } from "../worker/event-lengkapi.js";
import { buildDraft, artisDraft } from "../worker/artis.js";
import { prosesAntrean } from "../worker/artis-antrean.js";

test("domainInduk sama aturannya dengan SQL (www/m dibuang, co.id tiga bagian)", () => {
  assert.equal(domainInduk("https://www.Loket.com/x?y=1"), "loket.com");
  assert.equal(domainInduk("https://m.kompas.com/a"), "kompas.com");
  assert.equal(domainInduk("https://a.b.tiket.co.id/z"), "tiket.co.id");
  assert.equal(domainInduk("https://id.wikipedia.org/wiki/A"), "wikipedia.org");
  assert.equal(domainInduk("bukan domain"), "");
  assert.equal(domainInduk(""), "");
});
test("bersihBelajar: membuang sampah, domain dilindungi, dan membatasi jumlah", () => {
  const b = bersihBelajar({ blokir: ["spam.com", "https://www.blog.co.id/x", "instagram.com", "id.wikipedia.org", "x y", 5, null, "musicbrainz.org"], andalan: ["spam.com", "kompas.com"] });
  assert.deepEqual([...b.blokir].sort(), ["blog.co.id", "spam.com"]);
  assert.deepEqual([...b.andalan], ["kompas.com"]); // yang diblokir tidak boleh andalan
  assert.equal(bersihBelajar(undefined).blokir.size, 0);
  assert.equal(bersihBelajar("rusak").andalan.size, 0);
  assert.equal(bersihBelajar({ blokir: Array.from({ length: 500 }, (_, i) => "d" + i + ".com") }).blokir.size, 60);
  const lagi = bersihBelajar(b); // idempoten: menerima hasilnya sendiri (Set)
  assert.deepEqual([...lagi.blokir].sort(), ["blog.co.id", "spam.com"]);
});
test("terapkanSumber: blokir dibuang, andalan naik, urutan lain dijaga", () => {
  const l = [{ url: "https://a.com/1" }, { url: "https://spam.com/2" }, { url: "https://kompas.com/3" }, { url: "https://b.com/4" }, { url: "https://www.spam.com/5" }];
  const r = terapkanSumber(l, { blokir: ["spam.com"], andalan: ["kompas.com"] });
  assert.deepEqual(r.daftar.map((x) => x.url), ["https://kompas.com/3", "https://a.com/1", "https://b.com/4"]);
  assert.equal(r.dibuang, 2);
  const k = terapkanSumber(l, null);
  assert.equal(k.daftar.length, 5); assert.equal(k.dibuang, 0);
  assert.notEqual(k.daftar, l); // salinan, bukan array yang sama
});

const TEKS = "Bandung Night Market 12 Desember 2026 Lapangan Gasibu Bandung HTM Rp 25.000 Penyelenggara Komunitas Kota Hits";
const ev = { id: 7, title: "Bandung Night Market", city: "Bandung", category: "festival", event_date: "2026-12-12", organizer: "", price_label: "", lineup: "", genre: "", description: "", ticket_url: "", source_ig: "" };
const hasilCari = [{ title: "BNM", url: "https://spam.com/bnm", snippet: TEKS }, { title: "BNM resmi", url: "https://loket.com/bnm", snippet: TEKS }];
test("Lengkapi: sumber dari domain terblokir tidak pernah dibaca model", async () => {
  const dibaca = [];
  const deps = { search: async () => ({ ok: true, results: hasilCari }), page: async () => null, llm: async (_s, user) => { dibaca.push(user); return JSON.stringify({ s: 1, organizer: "Komunitas Kota Hits" }); } };
  const r = await buildLengkapi({ today: "2026-12-02", events: [ev], belajar: { blokir: ["spam.com"] } }, {}, deps);
  assert.equal(r.ok, true);
  assert.ok(dibaca[0].includes("loket.com") && !dibaca[0].includes("spam.com"));
  assert.ok(r.hasil[0].catatan.some((c) => /1 sumber dilewati/.test(c)));
  dibaca.length = 0;
  const tanpa = await buildLengkapi({ today: "2026-12-02", events: [ev] }, {}, deps);
  assert.ok(dibaca[0].includes("spam.com")); // tanpa pelajaran: perilaku lama
  assert.equal(tanpa.ok, true);
});
test("Lengkapi: bila semua sumber terblokir, tidak ada isian dan alasan dicatat", async () => {
  const deps = { search: async () => ({ ok: true, results: [hasilCari[0]] }), page: async () => null, llm: async () => { throw new Error("tidak boleh dipanggil"); } };
  const r = await buildLengkapi({ today: "2026-12-02", events: [ev], belajar: { blokir: ["spam.com"] } }, {}, deps);
  assert.deepEqual(r.hasil[0].fields, {});
  assert.ok(r.hasil[0].catatan.some((c) => /sering kamu tolak/.test(c)));
});
test("Draf artis: sumber terblokir dibuang, tetapi Wikipedia dan platform tidak bisa diblokir", async () => {
  let dilihat = "";
  const S = [{ title: "Hindia profil", url: "https://spam.com/h", snippet: "Hindia penyanyi Indonesia." }, { title: "Hindia", url: "https://id.wikipedia.org/wiki/Hindia", snippet: "Hindia penyanyi Indonesia asal Jakarta." }, { title: "Hindia ig", url: "https://www.instagram.com/hindia", snippet: "Hindia" }];
  const deps = { wiki: async () => [], search: async () => ({ ok: true, results: S }), llm: async (_s, user) => { dilihat = user; return '{"ragu":true,"fields":{}}'; }, belajar: { blokir: ["spam.com", "wikipedia.org", "instagram.com"] } };
  await buildDraft("Hindia", "", {}, deps);
  assert.ok(!dilihat.includes("spam.com")); assert.ok(dilihat.includes("wikipedia.org"));
});
test("artisDraft membaca belajar dari badan permintaan (batas badan 8000)", async () => {
  let dilihat = "";
  const deps = { owner: async () => true, wiki: async () => [], search: async () => ({ ok: true, results: [{ title: "Hindia", url: "https://spam.com/h", snippet: "Hindia penyanyi." }, { title: "Hindia kompas", url: "https://kompas.com/h", snippet: "Hindia penyanyi." }] }), llm: async (_s, u) => { dilihat = u; return '{"ragu":true,"fields":{}}'; } };
  const req = new Request("https://x/artis-draft", { method: "POST", headers: { Origin: "https://admin.gowithdme.com", Authorization: "Bearer " + "a".repeat(30) }, body: JSON.stringify({ name: "Hindia", belajar: { blokir: ["spam.com", ...Array.from({ length: 60 }, (_, i) => "domain-panjang-" + i + ".example.com")] } }) });
  const res = await artisDraft(req, {}, deps);
  assert.equal(res.status, 200);
  assert.ok(!dilihat.includes("spam.com") && dilihat.includes("kompas.com"));
});
test("ambilBelajarLayanan: galat apa pun -> pelajaran kosong", async () => {
  const b = await ambilBelajarLayanan({ rpc: async () => { throw new Error("db 500"); } });
  assert.equal(b.blokir.size, 0);
  const c = await ambilBelajarLayanan({ rpc: async (n, a) => { assert.equal(n, "dea_belajar_hitung"); assert.equal(a.p_hari, 180); return { blokir: ["spam.com"], andalan: [] }; } });
  assert.ok(c.blokir.has("spam.com"));
});
test("Antrean cron: pelajaran dibaca lewat RPC layanan dan diteruskan ke buildDraft", async () => {
  const f = async (url) => {
    const p = url.split("/rest/v1/")[1]; let body = [];
    if (p === "rpc/artist_draft_claim") body = [{ id: "q1", nama: "Hindia" }];
    else if (p === "rpc/dea_belajar_hitung") body = { blokir: ["spam.com"], andalan: ["kompas.com"] };
    else if (p.startsWith("artist_draft_queue?id=eq.q1&select=artist_id")) body = [{ artist_id: "a1" }];
    else if (p.startsWith("artists?")) body = [{ name: "Hindia", nama_panggung: "Hindia" }];
    return { ok: true, text: async () => JSON.stringify(body) };
  };
  let diterima = null;
  await prosesAntrean({ SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_KEY: "eyJabc" }, { fetch: f, build: async (_n, _h, _e, d) => { diterima = d.belajar; return { ok: true, ragu: true }; } });
  assert.ok(diterima && diterima.blokir.has("spam.com") && diterima.andalan.has("kompas.com"));
});
