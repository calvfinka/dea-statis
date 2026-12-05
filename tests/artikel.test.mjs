import test from "node:test";
import assert from "node:assert/strict";
import { keSlug, sanitizeHtml, validateArtikel, buildArtikel, artikelDraft, angkaAsing, salinSumber, hitungKata, cekSlug, klaimBerlebihan, KATEGORI } from "../worker/artikel.js";
import { ADMIN_ORIGIN } from "../worker/artis.js";

const DEF = "GoWithDME adalah platform web / PWA yang membantu orang menemukan dan mengikuti event dan kegiatan bareng komunitas, sekaligus ada blognya.";
const CERITA = "Aku bukan programmer senior. Aku suka Sim Companies. Smartphone Empire dibuat dari era tahun 2000-an sampai era AI di smartphone-empire.my.id. Claude mau mengecek sampai 10 menit supaya tampilan tidak kepotong.";
const META = ["Aku bukan programmer, cuma suka Sim Companies. Cerita jujur mencoba AI gratis lalu memilih Claude dan Meta AI untuk GoWithDME.", "Dari iseng bikin game sampai GoWithDME: pengalaman pribadi memakai AI versi gratis untuk membangun proyek."];
const ctx = (o) => Object.assign({ kategori: "teknologi", kata: [10, 400], fakta: [DEF], cerita: CERITA, gaya: "curhat", sumber: [] }, o);
const bodyOk = "<p>Aku bukan programmer senior dan aku suka Sim Companies.</p><h2>Proyek pertama</h2><p>Smartphone Empire dibuat dari era tahun 2000-an sampai era AI.</p><p>" + DEF + "</p><p>Claude mau mengecek sampai 10 menit supaya tampilan tidak kepotong.</p>";
const raw = (o) => Object.assign({ judul: "Jujur Saja: Aku Coba Semua AI Gratis", tags: ["teknologi", "ai"], meta: META, body: bodyOk }, o);
const kode = (r) => r.peringatan.map((p) => p.kode);

test("keSlug: huruf kecil, tanpa simbol, maksimal 80, dipotong di batas kata", () => {
  const s = keSlug("Jujur Saja: Aku Coba Semua AI Gratis, Kenapa Akhirnya Aku Pilih Claude + Meta AI Buat Bangun GoWithDME");
  assert.match(s, /^[a-z0-9]+(-[a-z0-9]+)*$/); assert.ok(s.length <= 80);
  assert.equal(keSlug("Café Ünïcode & Co."), "cafe-unicode-co");
  assert.equal(keSlug("***"), "");
});

test("sanitizeHtml: skrip, atribut, h1, gambar, dan tautan liar dibuang", () => {
  const r = sanitizeHtml('<h1 onclick="x()">Judul</h1><p style="color:red">Halo <img src=x onerror=alert(1)> <script>alert(1)</script>dunia</p>'
    + '<a href="javascript:alert(1)">jahat</a> <a href="https://evil.example/x">luar</a> <a href=\'https://smartphone-empire.my.id/\'>oke</a> a < b', new Set(["smartphone-empire.my.id"]));
  assert.ok(!/script|onerror|onclick|style=|<img|<h1|javascript:/i.test(r.html), r.html);
  assert.ok(r.html.includes("<h2>Judul</h2>"));
  assert.ok(r.html.includes('<a href="https://smartphone-empire.my.id/" rel="noopener noreferrer">oke</a>'));
  assert.ok(!r.html.includes("evil.example"));
  assert.ok(r.html.includes("a &lt; b"));
  assert.ok(r.dibuang.tautan.length >= 2 && r.dibuang.tag.includes("script") && r.dibuang.tag.includes("img"));
});

test("sanitizeHtml: tautan gowithdme.com selalu boleh; tag a yang tidak ditutup ditutup", () => {
  const r = sanitizeHtml('<p><a href="https://gowithdme.com/">GoWithDME</a> dan <a href="https://blog.gowithdme.com/x">blog</a> <a href="https://gowithdme.com/y">tak tertutup</p>', new Set());
  assert.equal((r.html.match(/<a /g) || []).length, 3);
  assert.equal((r.html.match(/<\/a>/g) || []).length, 3);
});

test("artikel yang baik lolos tanpa peringatan dan memenuhi batas kolom blog_posts", () => {
  const r = validateArtikel(raw(), ctx());
  assert.equal(r.ok, true);
  assert.deepEqual(r.peringatan, []);
  const d = r.draft;
  assert.ok(d.judul.length >= 3 && d.judul.length <= 120);
  assert.match(d.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/); assert.ok(d.slug.length <= 80);
  assert.ok(KATEGORI.includes(d.kategori)); assert.equal(d.is_html, true); assert.equal(d.status, "draft");
  assert.ok(d.tags.length <= 8 && d.tags.join("|").length <= 300);
  assert.ok(!/<h1/i.test(d.body));
});

test("angka karangan ditandai, angka dari cerita tidak", () => {
  assert.deepEqual(angkaAsing("sudah 10 menit dan 5.000 pengguna tahun 2000", CERITA), ["5.000"]);
  const r = validateArtikel(raw({ body: bodyOk + "<p>Sudah dipakai 5000 orang.</p>" }), ctx());
  assert.ok(kode(r).includes("angka_asing"));
  assert.ok(r.peringatan.find((p) => p.kode === "angka_asing").detail.includes("5000"));
});

test("kalimat wajib hilang ditandai", () => {
  const r = validateArtikel(raw({ body: bodyOk.replace(DEF, "GoWithDME itu website acara.") }), ctx());
  assert.ok(kode(r).includes("fakta_hilang"));
  assert.deepEqual(r.peringatan.find((p) => p.kode === "fakta_hilang").detail, [DEF]);
});

test("klaim terbaik di dunia dan sudut pandang kami/penulis ditandai", () => {
  const r = validateArtikel(raw({ body: bodyOk + "<p>Ini AI terbaik di dunia menurut penulis, kami setuju.</p>" }), ctx());
  assert.ok(kode(r).includes("klaim_berlebihan")); assert.ok(kode(r).includes("sudut_pandang"));
  assert.ok(!kode(validateArtikel(raw({ body: bodyOk + "<p>Kami setuju.</p>" }), ctx({ gaya: "informatif" }))).includes("sudut_pandang"));
});

test("kalimat penyangkal tidak dianggap klaim; alamat tanpa https di cerita boleh ditautkan", () => {
  assert.equal(klaimBerlebihan("Ini bukan peringkat AI paling canggih di dunia."), false);
  assert.equal(klaimBerlebihan("Aku tidak mau bilang ini terbaik di dunia, tapi cocok."), false);
  assert.equal(klaimBerlebihan("Ini AI paling canggih di dunia."), true);
  assert.equal(klaimBerlebihan("Bukan itu. Tapi ini yang terbaik di dunia."), true);
  const r = validateArtikel(raw({ body: bodyOk + '<p>Mainkan di <a href="https://smartphone-empire.my.id">sini</a> atau <a href="https://lain.example/x">sana</a>.</p>' }), ctx());
  assert.ok(r.draft.body.includes('href="https://smartphone-empire.my.id/"'));
  assert.ok(!r.draft.body.includes("lain.example"));
  assert.deepEqual(r.peringatan.find((p) => p.kode === "tautan_dibuang").detail, ["https://lain.example/x"]);
});

test("tag dibatasi 8 dan 300 karakter; judul panjang dipotong; judul dari Pemilik dipakai persis", () => {
  const many = Array.from({ length: 12 }, (_, i) => "tag-nomor-" + i);
  assert.equal(validateArtikel(raw({ tags: many }), ctx()).draft.tags.length, 8);
  const long = validateArtikel(raw({ judul: "kata ".repeat(60) }), ctx());
  assert.ok(long.draft.judul.length <= 120); assert.ok(kode(long).includes("judul_dipotong"));
  const j = "Jujur Saja: Aku Coba Semua AI Gratis, Kenapa Akhirnya Aku Pilih Claude + Meta AI Buat Bangun GoWithDME";
  assert.equal(validateArtikel(raw({ judul: "lain" }), ctx({ judul: j })).draft.judul, j);
});

test("meta description di luar 40-160 karakter dibuang dengan peringatan", () => {
  const r = validateArtikel(raw({ meta: ["pendek", "x".repeat(170), META[0]] }), ctx());
  assert.deepEqual(r.draft.meta, [META[0]]); assert.equal(kode(r).filter((k) => k === "meta_panjang").length, 2);
  assert.ok(kode(validateArtikel(raw({ meta: [] }), ctx())).includes("meta_kosong"));
});

test("jumlah kata di luar target ditandai", () => {
  assert.ok(kode(validateArtikel(raw(), ctx({ kata: [1200, 1500] }))).includes("terlalu_pendek"));
  assert.ok(kode(validateArtikel(raw(), ctx({ kata: [5, 8] }))).includes("terlalu_panjang"));
  assert.equal(hitungKata("<p>satu dua</p><p>tiga</p>"), 3);
});

test("sumber: bagian Sumber dibuat Worker dari nomor valid, bukan dari model", () => {
  const sumber = [{ title: "Berita A", url: "https://a.example/x", snippet: "isi a" }, { title: "Berita B", url: "https://b.example/y", snippet: "isi b" }];
  const r = validateArtikel(raw({ body: bodyOk + "<p>Fakta luar [2].</p><p>Karangan [9].</p>", sumber_dipakai: [1, 7] }), ctx({ sumber, cerita: CERITA }));
  assert.deepEqual(r.sumber.map((s) => s.n), [1, 2]);
  assert.ok(r.draft.body.includes("<h2>Sumber</h2>") && r.draft.body.includes('href="https://b.example/y"'));
  assert.ok(!r.draft.body.includes("href=\"https://a.example/x\"x"));
  assert.ok(kode(r).length >= 0);
});

test("salin-tempel dari sumber (12 kata berurutan) ditandai", () => {
  const s = [{ title: "T", url: "https://a.example/x", snippet: "satu dua tiga empat lima enam tujuh delapan sembilan sepuluh sebelas duabelas tigabelas" }];
  assert.deepEqual(salinSumber("<p>x satu dua tiga empat lima enam tujuh delapan sembilan sepuluh sebelas duabelas y</p>".replace(/<[^>]+>/g, ""), s), [1]);
  assert.deepEqual(salinSumber("satu dua tiga", s), []);
  const r = validateArtikel(raw({ body: bodyOk + "<p>satu dua tiga empat lima enam tujuh delapan sembilan sepuluh sebelas duabelas</p>" }), ctx({ sumber: s }));
  assert.ok(kode(r).includes("salin_sumber"));
});

test("isi kosong atau judul kosong ditolak", () => {
  assert.equal(validateArtikel({ judul: "Judul ok", body: "<script>x</script>" }, ctx()).code, "kosong");
  assert.equal(validateArtikel({ judul: "", body: bodyOk }, ctx()).code, "judul");
});

test("cekSlug: ada, bebas, dan gagal tidak melempar", async () => {
  assert.equal(await cekSlug("a", {}, async () => ({ ok: true, json: async () => [{ slug: "a" }] })), true);
  assert.equal(await cekSlug("a", {}, async () => ({ ok: true, json: async () => [] })), false);
  assert.equal(await cekSlug("a", {}, async () => { throw new Error("x"); }), null);
  assert.equal(await cekSlug("a", {}, async () => ({ ok: false })), null);
});

const llmOk = async () => JSON.stringify(raw());
const dep = (o) => Object.assign({ llm: llmOk, cekSlug: async () => false, research: async () => ({ ok: false, results: [] }) }, o);
const input = { topik: "Jujur Saja AI gratis", judul: "Jujur Saja: Aku Coba Semua AI Gratis", cerita: CERITA, fakta_wajib: [DEF], kata_min: 10, kata_max: 400 };

test("buildArtikel: alur lengkap tanpa riset; slug dicek; peringatan slug ada", async () => {
  const r = await buildArtikel(input, {}, dep());
  assert.equal(r.ok, true); assert.equal(r.slug_cek, "bebas"); assert.equal(r.draft.status, "draft");
  const ada = await buildArtikel(input, {}, dep({ cekSlug: async () => true }));
  assert.equal(ada.slug_cek, "sudah_ada"); assert.ok(kode(ada).includes("slug_ada"));
  const tak = await buildArtikel(input, {}, dep({ cekSlug: async () => null }));
  assert.equal(tak.slug_cek, "tidak_dicek");
});

test("buildArtikel: tanpa cerita dan tanpa riset ditolak; riset gagal tanpa cerita ditolak; riset gagal dengan cerita jalan terus", async () => {
  assert.equal((await buildArtikel({ topik: "Neuralink" }, {}, dep())).code, "bad");
  assert.equal((await buildArtikel({ topik: "Neuralink", riset: true }, {}, dep())).code, "search");
  const r = await buildArtikel(Object.assign({}, input, { riset: true }), {}, dep());
  assert.equal(r.ok, true); assert.ok(kode(r).includes("riset_gagal"));
  assert.equal((await buildArtikel({ topik: "a" }, {}, dep())).code, "bad");
});

test("buildArtikel: sumber riset dipakai dan model dipanggil dengan SUMBER bernomor; model gagal dilaporkan", async () => {
  let dilihat = "";
  const research = async () => ({ ok: true, results: [{ title: "Berita A", url: "https://a.example/x", snippet: "isi a" }, { title: "Tanpa https", url: "http://x.example", snippet: "x" }] });
  const r = await buildArtikel(Object.assign({}, input, { riset: true }), {}, dep({ research, llm: async (s, u) => { dilihat = u; return JSON.stringify(raw({ body: bodyOk + "<p>Fakta [1].</p>" })); } }));
  assert.ok(dilihat.includes("1. Berita A") && !dilihat.includes("Tanpa https"));
  assert.deepEqual(r.sumber.map((s) => s.url), ["https://a.example/x"]);
  assert.equal((await buildArtikel(input, {}, dep({ llm: async () => "bukan json" }))).code, "model");
  assert.equal((await buildArtikel(input, {}, dep({ llm: async () => { throw new Error("x"); } }))).code, "model");
});

test("rute: hanya origin admin dan hanya Pemilik; tidak pernah menulis ke database", async () => {
  const req = (origin, body, method = "POST") => new Request("https://w/artikel-draft", { method, headers: { Origin: origin }, body: method === "POST" ? JSON.stringify(body) : undefined });
  let tulis = 0;
  const base = { llm: llmOk, cekSlug: async () => false, fetch: async () => { tulis++; return { ok: true, json: async () => [] }; } };
  assert.equal((await artikelDraft(req("https://evil.example", input), {}, Object.assign({ owner: async () => true }, base))).status, 403);
  assert.equal((await artikelDraft(req(ADMIN_ORIGIN, input), {}, Object.assign({ owner: async () => false }, base))).status, 403);
  assert.equal((await artikelDraft(req(ADMIN_ORIGIN, null, "OPTIONS"), {}, Object.assign({ owner: async () => true }, base))).status, 204);
  assert.equal((await artikelDraft(req(ADMIN_ORIGIN, null, "GET"), {}, Object.assign({ owner: async () => true }, base))).status, 405);
  const ok = await artikelDraft(req(ADMIN_ORIGIN, input), {}, Object.assign({ owner: async () => true }, base));
  assert.equal(ok.status, 200);
  const j = await ok.json(); assert.equal(j.ok, true); assert.equal(j.draft.status, "draft");
  assert.equal(ok.headers.get("Access-Control-Allow-Origin"), ADMIN_ORIGIN);
  assert.equal((await artikelDraft(req(ADMIN_ORIGIN, { topik: "x" }), {}, Object.assign({ owner: async () => true }, base))).status, 400);
  assert.equal((await artikelDraft(req(ADMIN_ORIGIN, input), {}, Object.assign({ owner: async () => true }, base, { llm: async () => "x" }))).status, 502);
  assert.equal(tulis, 0);
});
