import test from "node:test";
import assert from "node:assert/strict";
import { linkCandidates, wikiSources, validate, pickLinks, artisDraft, buildDraft, ADMIN_ORIGIN, weakSource, rankSource, SYSTEM } from "../worker/artis.js";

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
  const r = await buildDraft(".Feast", "", {}, { wiki: async () => [], search: async () => ({ ok: true, results: S }), llm: async () => '{"ragu":true,"fields":{}}' });
  assert.equal(r.ragu, true); assert.equal(r.draft.length, 0);
  assert.equal((await buildDraft("x1", "", {}, { wiki: async () => [], search: async () => ({ ok: false }), llm: async () => "" })).code, "search");
});
test("rute: hanya origin admin dan hanya Pemilik", async () => {
  const req = (origin) => new Request("https://w/artis-draft", { method: "POST", headers: { Origin: origin }, body: JSON.stringify({ name: ".Feast" }) });
  let called = 0;
  const deps = { owner: async () => false, wiki: async () => [], search: async () => { called++; return { ok: false }; }, llm: async () => "" };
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
  const r = await buildDraft(FR, "", {}, { wiki: async () => [], search: async () => ({ ok: true, results }), llm: async (s, u) => { prompt = u; return '{"ragu":false,"fields":{}}'; } });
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
  await buildDraft(FR, "", {}, { wiki: async () => [], search: async () => ({ ok: true, results }), llm: async (s, u) => { prompt = u; return '{"ragu":true,"fields":{}}'; } });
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

test("pencarian 6 kali: profil, anggota, nama asli/lain, Instagram, Spotify, YouTube/TikTok", async () => {
  const qs = [];
  await buildDraft(FR, "", {}, { wiki: async () => [], search: async (q) => { qs.push(q); return { ok: true, results: [mk("For Revenge", "https://id.wikipedia.org/wiki/For_Revenge", "For Revenge")] }; }, llm: async () => '{"ragu":true,"fields":{}}' });
  assert.equal(qs.length, 6);
  assert.ok(qs.some((q) => /gitaris/i.test(q) && /vokalis/i.test(q) && /drummer/i.test(q)));
  assert.ok(qs.some((q) => /diskografi/i.test(q) && /single/i.test(q)));
  assert.ok(qs.some((q) => /instagram/i.test(q))); assert.ok(qs.some((q) => /spotify/i.test(q))); assert.ok(qs.some((q) => /youtube/i.test(q) && /tiktok/i.test(q)));
  assert.ok(qs.some((q) => /nama asli/i.test(q) && /bubar/i.test(q)));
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
  const deps = (results) => ({ wiki: async () => [], search: async () => ({ ok: true, results }), llm: async () => { llm++; return "{}"; } });
  const weakOnly = [mk("For Revenge", "https://www.instagram.com/popular/for-revenge/", "For Revenge")];
  const a = await buildDraft(FR, "", {}, deps(weakOnly));
  assert.equal(a.ok, true); assert.deepEqual(a.draft, []); assert.equal(llm, 0);
  const b = await buildDraft(FR, "", {}, deps([...weakOnly, mk("For Revenge", "https://www.tiktok.com/@forrevenge", "")]));
  assert.deepEqual(b.draft.map((d) => d.field), ["links"]); assert.equal(JSON.parse(b.draft[0].nilai_baru)[0].platform, "tiktok"); assert.equal(llm, 0);
});

/* ---- isian baru sesuai formulir artis: nama asli, nama panggung, aktif sampai, nama lain; tautan; Wikipedia ---- */
const WIKI = { title: "Hindia", url: "https://id.wikipedia.org/wiki/Hindia", snippet: "Hindia, nama asli Baskara Putra, adalah musisi asal Jakarta. Juga dikenal sebagai Baskara. Grup lamanya bubar pada 2019. Aktif sejak 2016." };
const NEWSX = { title: "Profil Hindia", url: "https://www.kompas.com/hindia", snippet: "Hindia menulis namanya HINDIA di sampul." };
const BLOG = { title: "Hindia blog", url: "https://blogku.example/hindia", snippet: "Hindia nama asli Baskara Putra." };
test("nama asli, aktif sampai, nama lain diterima dari sumber kuat; nama asli dari blog dibuang", () => {
  const r = validate("Hindia", { fields: { nama_asli: { v: "Baskara Putra", s: 1 }, tahun_aktif_mulai: { v: "2016", s: 1 }, tahun_aktif_selesai: { v: "2019", s: 1 }, alias: [{ nama_lain: "Baskara", keterangan: "nama panggilan", s: 1 }] } }, [WIKI]);
  assert.equal(get(r, "nama_asli").nilai_baru, "Baskara Putra");
  assert.equal(get(r, "tahun_aktif_selesai").nilai_baru, "2019");
  assert.deepEqual(JSON.parse(get(r, "alias").nilai_baru), [{ nama_lain: "Baskara", keterangan: "nama panggilan" }]);
  const b = validate("Hindia", { fields: { nama_asli: { v: "Baskara Putra", s: 1 } } }, [BLOG]);
  assert.equal(get(b, "nama_asli"), undefined); assert.deepEqual(b.dropped, ["nama_asli"]);
});
test("aktif sampai: tanpa kata penutup atau lebih kecil dari tahun mulai dibuang; alias sama dengan nama dibuang", () => {
  const S1 = { title: "Hindia", url: "https://id.wikipedia.org/wiki/H", snippet: "Hindia aktif sejak 2016 dan merilis album 2021." };
  assert.equal(get(validate("Hindia", { fields: { tahun_aktif_selesai: { v: "2021", s: 1 } } }, [S1]), "tahun_aktif_selesai"), undefined);
  assert.equal(get(validate("Hindia", { fields: { tahun_aktif_mulai: { v: "2016", s: 1 }, tahun_aktif_selesai: { v: "2010", s: 1 } } }, [WIKI]), "tahun_aktif_selesai"), undefined);
  assert.equal(get(validate("Hindia", { fields: { alias: [{ nama_lain: "hindia", s: 1 }] } }, [WIKI]), "alias"), undefined);
});
test("nama panggung: hanya perbedaan penulisan yang tertulis persis di sumber", () => {
  assert.equal(get(validate("Hindia", { fields: { nama_panggung: { v: "HINDIA", s: 1 } } }, [NEWSX]), "nama_panggung").nilai_baru, "HINDIA");
  assert.equal(get(validate("Hindia", { fields: { nama_panggung: { v: "Baskara", s: 1 } } }, [NEWSX]), "nama_panggung"), undefined);
});
test("tautan: akun dengan nama di judul diterima; halaman postingan dan kanal acak tidak", () => {
  const L = (url, title = "x") => pickLinks("Hindia", [{ title, url, snippet: "" }]);
  assert.equal(L("https://www.instagram.com/baskaraputra/", "Hindia (@baskaraputra) • Instagram")[0].platform, "instagram");
  assert.equal(L("https://www.tiktok.com/@hindiamusic")[0].platform, "tiktok");
  assert.equal(L("https://www.youtube.com/channel/UCabc", "Hindia - YouTube")[0].platform, "youtube");
  assert.deepEqual(L("https://www.instagram.com/popular/", "Hindia"), []);
  assert.deepEqual(L("https://www.instagram.com/p/xyz/", "Hindia"), []);
  assert.deepEqual(L("https://www.instagram.com/orang_lain/", "Orang Lain"), []);
});
test("Wikipedia masuk sebagai sumber teratas dan satu kali pencarian tambahan tidak menggandakan hasil", async () => {
  let prompt = "";
  const r = await buildDraft("Hindia", "", {}, { wiki: async () => [WIKI], search: async () => ({ ok: true, results: [WIKI] }), llm: async (_s, u) => { prompt = u; return JSON.stringify({ ragu: false, fields: { nama_asli: { v: "Baskara Putra", s: 1 } } }); } });
  assert.equal(prompt.split("\n").filter((l) => /^\d+\. /.test(l)).length, 1);
  assert.equal(get(r, "nama_asli").bukti_link, WIKI.url);
});
test("wikiSources: hanya halaman yang judulnya memuat nama; galat jaringan = kosong", async () => {
  const f = async () => ({ ok: true, json: async () => ({ query: { pages: { 1: { index: 1, title: "Hindia", extract: "Musisi." }, 2: { index: 2, title: "Hindia Belanda", extract: "Wilayah." }, 3: { index: 3, title: "Band lain", extract: "x" } } } }) });
  const r = await wikiSources("Hindia", f);
  assert.ok(r.every((x) => /Hindia/.test(x.title)) && r.length >= 2 && r[0].url.startsWith("https://id.wikipedia.org/wiki/"));
  assert.deepEqual(await wikiSources("Hindia", async () => { throw new Error("x"); }), []);
});

test("pencarian sosmed dibatasi domain platform dan meminta lebih banyak hasil", async () => {
  const calls = [];
  await buildDraft("Hindia", "", {}, { wiki: async () => [], search: async (q, env, o) => { calls.push([q, o]); return { ok: true, results: [WIKI] }; }, llm: async () => '{"ragu":true,"fields":{}}' });
  const dom = calls.filter((c) => c[1] && c[1].domains).map((c) => c[1].domains.join(","));
  assert.deepEqual(dom, ["instagram.com", "open.spotify.com,music.apple.com", "youtube.com,tiktok.com"]);
  assert.ok(calls.filter((c) => c[1] && c[1].domains).every((c) => c[1].max === 8));
});
test("model gagal atau jawabannya tak terbaca: tautan sosmed tetap keluar", async () => {
  const IGR = { title: "Hindia (@hindia) • Instagram", url: "https://www.instagram.com/hindia/", snippet: "foto" };
  for (const llm of [async () => { throw new Error("mati"); }, async () => "bukan json"]) {
    const r = await buildDraft("Hindia", "", {}, { wiki: async () => [WIKI], search: async () => ({ ok: true, results: [IGR] }), llm });
    assert.equal(r.ok, true); assert.equal(r.modelGagal, true);
    assert.deepEqual(r.draft.map((d) => d.field), ["links"]);
  }
});
test("kandidat tautan: bentuk profil sah tapi nama tidak cocok; platform yang sudah pasti tidak diulang", () => {
  const src = [{ title: "Baskara Putra (@baskaraputra)", url: "https://www.instagram.com/baskaraputra/", snippet: "" }, { title: "x", url: "https://www.instagram.com/p/abc/", snippet: "" }, { title: "Akun lain", url: "https://www.tiktok.com/@akunlain", snippet: "" }, { title: "y", url: "https://www.youtube.com/@hindiamusic", snippet: "" }];
  const k = linkCandidates("Hindia", src, pickLinks("Hindia", src));
  assert.deepEqual(k.map((x) => x.platform), ["instagram", "tiktok"]);
});
