import test from "node:test";
import assert from "node:assert/strict";
import { validate, pickLinks, artisDraft, buildDraft, ADMIN_ORIGIN, weakSource, rankSource, SYSTEM } from "../worker/artis.js";

const S = [
  { title: ".Feast - profil", url: "https://contoh.id/feast", snippet: ".Feast adalah band rock asal Jakarta yang dibentuk 2012. Anggotanya Baskara Putra (vokal). Lagu: Peradaban." },
  { title: "Band lain", url: "https://contoh.id/lain", snippet: "Band dari Bandung genre pop." },
  { title: ".Feast (@feast_) Instagram", url: "https://www.instagram.com/dotfeast/?hl=id", snippet: ".Feast" },
];
const get = (r, f) => r.draft.find((d) => d.field === f);

test("isian yang tertulis di sumber diterima, dengan bukti tautan", () => {
  const r = validate(".Feast", { fields: { kota_asal: { v: "Jakarta", s: 1 }, tahun_aktif_mulai: { v: "2012", s: 1 }, members: [{ nama: "Baskara Putra", peran: "vokal", s: 1 }], songs: [{ judul: "Peradaban", s: 1 }] } }, S);
  assert.equal(get(r, "kota_asal").nilai_baru, "Jakarta");
  assert.equal(get(r, "kota_asal").bukti_link, "https://contoh.id/feast");
  assert.deepEqual(JSON.parse(get(r, "members").nilai_baru), [{ nama: "Baskara Putra", peran: "vokal" }]);
  assert.deepEqual(JSON.parse(get(r, "songs").nilai_baru), [{ judul: "Peradaban" }]);
});
test("karangan dibuang: tidak ada di sumber, sumber tidak menyebut nama, nomor sumber palsu", () => {
  const r = validate(".Feast", { fields: { genre: { v: "dangdut", s: 1 }, kota_asal: { v: "Bandung", s: 2 }, label: { v: "Sun Eater", s: 9 }, members: [{ nama: "Orang Karangan", s: 1 }], bio_singkat: { v: "Band yang berdiri tahun 1999.", s: 1 } } }, S);
  assert.deepEqual(r.draft.map((d) => d.field).filter((f) => f !== "links"), []);
  assert.equal(r.dropped.length, 5);
});
test("biografi salin-tempel ditolak", () => {
  const long = { title: "Feast", url: "https://a.id/x", snippet: "Feast satu dua tiga empat lima enam tujuh delapan sembilan sepuluh sebelas duabelas" };
  assert.equal(get(validate("Feast", { fields: { bio_singkat: { v: long.snippet, s: 1 } } }, [long]), "bio_singkat"), undefined);
});
test("tautan hanya dari URL hasil pencarian yang cocok nama", () => {
  assert.deepEqual(pickLinks(".Feast", S), [{ platform: "instagram", url: "https://www.instagram.com/dotfeast/", is_primary: false }]);
  assert.deepEqual(pickLinks("Hindia", S), []);
  assert.deepEqual(pickLinks(".Feast", [{ title: "x", url: "https://www.instagram.com/p/feastabc", snippet: "" }]), []);
});
test("model ragu = draf kosong; pencarian gagal dilaporkan", async () => {
  const r = await buildDraft(".Feast", "", {}, { search: async () => ({ ok: true, results: S }), llm: async () => '{"ragu":true,"fields":{}}' });
  assert.equal(r.ragu, true); assert.equal(r.draft.length, 0);
  assert.equal((await buildDraft("x1", "", {}, { search: async () => ({ ok: false }), llm: async () => "" })).code, "search");
});
test("rute: hanya origin admin dan hanya Pemilik", async () => {
  const req = (origin) => new Request("https://w/artis-draft", { method: "POST", headers: { Origin: origin }, body: JSON.stringify({ name: ".Feast" }) });
  let called = 0;
  const deps = { owner: async () => false, search: async () => { called++; return { ok: false }; }, llm: async () => "" };
  assert.equal((await artisDraft(req("https://jahat.example"), {}, deps)).status, 403);
  assert.equal((await artisDraft(req(ADMIN_ORIGIN), {}, deps)).status, 403);
  assert.equal(called, 0);
  assert.equal((await artisDraft(req(ADMIN_ORIGIN), {}, { ...deps, owner: undefined })).status, 403); // tanpa token
});

/* ---- Perbaikan temuan tes For Revenge ---- */
const FR = "For Revenge";
const mk = (title, url, snippet) => ({ title, url, snippet });

test("1. sumber lemah dikenali: post/reel/popular IG, TikTok, video pendek", () => {
  for (const u of [
    "https://www.instagram.com/popular/bernama-karma/", "https://www.instagram.com/p/Cabc123/", "https://www.instagram.com/reel/Cxyz/",
    "https://www.tiktok.com/@forrevenge/video/123", "https://www.tiktok.com/@forrevenge",
    "https://www.youtube.com/shorts/abc", "https://www.youtube.com/watch?v=abc", "https://youtu.be/abc",
    "https://www.facebook.com/reel/123", "https://x.com/forrevenge/status/99", "bukan url",
  ]) assert.equal(weakSource(u), true, u);
  for (const u of [
    "https://id.wikipedia.org/wiki/For_Revenge", "https://www.instagram.com/forrevenge/", "https://www.youtube.com/@forrevenge",
    "https://www.kompas.com/musik/x", "https://open.spotify.com/artist/1abc",
  ]) assert.equal(weakSource(u), false, u);
});

test("1. isian yang bersumber halaman lemah dibuang, walau nama dan nilai tertulis di situ", () => {
  const src = [mk("For Revenge - Bernama Karma", "https://www.instagram.com/popular/bernama-karma/", "For Revenge lagu Bernama Karma")];
  const r = validate(FR, { fields: { songs: [{ judul: "Bernama Karma", s: 1 }] } }, src);
  assert.equal(get(r, "songs"), undefined);
  assert.ok(r.dropped.some((d) => d.includes("Bernama Karma")));
});

test("1. buildDraft tidak mengirim sumber lemah ke model, tetapi tautan profil tetap bisa dipilih", async () => {
  const results = [
    mk("For Revenge", "https://www.instagram.com/popular/for-revenge/", "For Revenge kumpulan"),
    mk("For Revenge (@forrevenge) TikTok", "https://www.tiktok.com/@forrevenge/video/1", "For Revenge"),
    mk("For Revenge (@forrevenge) • Instagram", "https://www.instagram.com/forrevenge/", "For Revenge band Bandung"),
  ];
  let prompt = "";
  const r = await buildDraft(FR, "", {}, { search: async () => ({ ok: true, results }), llm: async (s, u) => { prompt = u; return '{"ragu":false,"fields":{}}'; } });
  assert.ok(!prompt.includes("/popular/") && !prompt.includes("tiktok.com"));
  assert.ok(prompt.includes("instagram.com/forrevenge"));
  assert.deepEqual(r.draft.map((d) => d.field), ["links"]);
  assert.equal(JSON.parse(r.draft[0].nilai_baru)[0].url, "https://www.instagram.com/forrevenge/");
  assert.ok(r.sources.every((s) => !weakSource(s.url)));
});

test("2. urutan sumber: Wikipedia, lalu berita/akun resmi, lalu sisanya", async () => {
  assert.equal(rankSource(FR, mk("x", "https://id.wikipedia.org/wiki/For_Revenge", "")), 0);
  assert.equal(rankSource(FR, mk("x", "https://www.kompas.com/a", "")), 1);
  assert.equal(rankSource(FR, mk("x", "https://www.instagram.com/forrevenge/", "")), 1);
  assert.equal(rankSource(FR, mk("x", "https://www.instagram.com/akunlain/", "")), 2);
  assert.equal(rankSource(FR, mk("x", "https://blograndom.example/a", "")), 2);
  const results = [mk("For Revenge blog", "https://blograndom.example/a", "For Revenge"), mk("For Revenge berita", "https://www.kompas.com/a", "For Revenge"), mk("For Revenge", "https://id.wikipedia.org/wiki/For_Revenge", "For Revenge")];
  let prompt = "";
  await buildDraft(FR, "", {}, { search: async () => ({ ok: true, results }), llm: async (s, u) => { prompt = u; return '{"ragu":true,"fields":{}}'; } });
  const iW = prompt.indexOf("wikipedia.org"), iK = prompt.indexOf("kompas.com"), iB = prompt.indexOf("blograndom");
  assert.ok(iW > 0 && iW < iK && iK < iB);
});

test("3. kota ditulis singkat: tanpa provinsi/negara/awalan Kota", () => {
  const src = [mk("For Revenge", "https://id.wikipedia.org/wiki/For_Revenge", "For Revenge adalah band asal Bandung, Jawa Barat, Indonesia.")];
  for (const v of ["Bandung, Jawa Barat, Indonesia", "Kota Bandung", "Bandung"]) {
    assert.equal(get(validate(FR, { fields: { kota_asal: { v, s: 1 } } }, src), "kota_asal").nilai_baru, "Bandung", v);
  }
  assert.match(SYSTEM, /kota saja/i);
});

test("4. pencarian lebih dalam tetap 3 kali: peran anggota dan diskografi masuk kueri", async () => {
  const qs = [];
  await buildDraft(FR, "", {}, { search: async (q) => { qs.push(q); return { ok: true, results: [mk("For Revenge", "https://id.wikipedia.org/wiki/For_Revenge", "For Revenge")] }; }, llm: async () => '{"ragu":true,"fields":{}}' });
  assert.equal(qs.length, 3);
  assert.ok(qs.some((q) => /gitaris/i.test(q) && /vokalis/i.test(q) && /drummer/i.test(q)));
  assert.ok(qs.some((q) => /diskografi/i.test(q) && /single/i.test(q)));
  assert.ok(qs.some((q) => /instagram/i.test(q) && /spotify/i.test(q) && /youtube/i.test(q)));
  assert.ok(qs.some((q) => /wikipedia/i.test(q)));
});

test("4. tautan YouTube: @handle, /c/ dan /user/ yang memuat nama; kanal acak ditolak", () => {
  const y = (url) => pickLinks(FR, [mk("x", url, "")]);
  assert.equal(y("https://www.youtube.com/@forrevenge")[0].platform, "youtube");
  assert.equal(y("https://www.youtube.com/c/ForRevengeOfficial")[0].platform, "youtube");
  assert.equal(y("https://www.youtube.com/user/forrevenge")[0].platform, "youtube");
  assert.deepEqual(y("https://www.youtube.com/c/KanalLain"), []);
});

test("5. sumber berbeda ditandai: peran sama untuk dua nama, atau sumber menyebut pergantian", () => {
  const src = [
    mk("For Revenge - Wikipedia", "https://id.wikipedia.org/wiki/For_Revenge", "For Revenge band Bandung. Gitaris Arief Ismail."),
    mk("For Revenge berita", "https://www.kompas.com/x", "For Revenge: gitaris Arief Ismail digantikan Prasgs."),
  ];
  const r = validate(FR, { fields: { members: [{ nama: "Arief Ismail", peran: "gitaris", s: 1 }, { nama: "Prasgs", peran: "gitaris", s: 2 }] } }, src);
  const m = get(r, "members");
  assert.equal(JSON.parse(m.nilai_baru).length, 2);
  assert.match(m.alasan, /Arief Ismail/); assert.match(m.alasan, /Prasgs/);
  assert.match(m.alasan, /peran yang sama/i); assert.match(m.alasan, /digantikan/i);
  assert.ok(m.alasan.length <= 460);
  const solo = validate(FR, { fields: { members: [{ nama: "Arief Ismail", peran: "gitaris", s: 1 }] } }, [src[0]]);
  assert.doesNotMatch(get(solo, "members").alasan, /peran yang sama|pergantian/i);
});

test("semua hasil lemah: model tidak dipanggil, tautan profil tetap keluar bila ada", async () => {
  let llm = 0;
  const deps = (results) => ({ search: async () => ({ ok: true, results }), llm: async () => { llm++; return "{}"; } });
  const weakOnly = [mk("For Revenge", "https://www.instagram.com/popular/for-revenge/", "For Revenge")];
  const a = await buildDraft(FR, "", {}, deps(weakOnly));
  assert.equal(a.ok, true); assert.deepEqual(a.draft, []); assert.equal(llm, 0);
  const b = await buildDraft(FR, "", {}, deps([...weakOnly, mk("For Revenge", "https://www.tiktok.com/@forrevenge", "")]));
  assert.deepEqual(b.draft.map((d) => d.field), ["links"]); assert.equal(JSON.parse(b.draft[0].nilai_baru)[0].platform, "tiktok"); assert.equal(llm, 0);
});
