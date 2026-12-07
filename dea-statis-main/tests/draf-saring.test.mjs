import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
await import("../js/draf-saring.js");
const { peringkat, saring } = globalThis.DrafSaring;

const NM = "For Revenge";
const WIKI = "https://id.wikipedia.org/wiki/For_Revenge", NEWS = "https://www.kompas.com/musik/for-revenge", NEWS2 = "https://www.detik.com/pop/for-revenge", BLOG = "https://blograndom.example/for-revenge", BLOG2 = "https://blogdua.example/fr";
const D = (field, nilai, link, alasan = "Draf Dea dari pencarian internet.") => ({ field, nilai_baru: typeof nilai === "string" ? nilai : JSON.stringify(nilai), bukti_link: link, alasan });
const kosong = () => ({ genre: null, kota_asal: null, label: null, tahun_aktif_mulai: null, bio_singkat: null, members: [], songs: [], links: [], pending: [] });
const run = (draft, artist = {}, edits = []) => saring(draft, Object.assign(kosong(), artist), edits, NM);
const E = (field, status, link, nilai = "x") => ({ field, status, bukti_link: link, nilai_baru: nilai });

test("peringkat sumber: Wikipedia 0, berita/akun resmi 1, lainnya 2, lemah 3 (sama dengan Worker)", () => {
  const t = [[WIKI, 0], ["https://musicbrainz.org/artist/1", 0], [NEWS, 1], ["https://www.instagram.com/forrevenge/", 1], ["https://open.spotify.com/artist/1abc", 2],
    ["https://www.instagram.com/akunlain/", 2], [BLOG, 2], ["https://www.instagram.com/popular/x/", 3], ["https://www.tiktok.com/@forrevenge", 3], ["https://www.youtube.com/shorts/a", 3], ["bukan url", 3]];
  for (const [u, r] of t) assert.equal(peringkat(u, NM), r, u);
});

test("tanpa riwayat dan profil kosong: draf lewat apa adanya", () => {
  const d = [D("genre", "Rock", BLOG), D("members", [{ nama: "A" }], BLOG)];
  const r = run(d);
  assert.deepEqual(r.tampil, d); assert.deepEqual(r.sembunyi, []);
});

test("isian yang sedang antre disembunyikan, dengan alasan", () => {
  const r = run([D("genre", "Rock", WIKI)], { pending: ["genre"] });
  assert.equal(r.tampil.length, 0); assert.equal(r.sembunyi[0].field, "genre"); assert.match(r.sembunyi[0].alasan, /antre|menunggu/i);
});

test("isian biasa yang profilnya sudah terisi (disetujui) disembunyikan", () => {
  const r = run([D("genre", "Rock", WIKI), D("label", "Sun Eater", WIKI)], { genre: "Rock", label: "" }, [E("genre", "approved", NEWS)]);
  assert.deepEqual(r.tampil.map((x) => x.field), ["label"]);
  assert.match(r.sembunyi.find((x) => x.field === "genre").alasan, /terisi/i);
});

test("ditolak: sumber yang sama disembunyikan selamanya, walau tautan beda sedikit", () => {
  for (const u of [BLOG, BLOG + "/", BLOG + "?utm=1#a", "https://www.blograndom.example/for-revenge"]) {
    const r = run([D("genre", "Rock", u)], {}, [E("genre", "rejected", BLOG)]);
    assert.equal(r.tampil.length, 0, u); assert.match(r.sembunyi[0].alasan, /ditolak/i);
  }
  assert.equal(run([D("genre", "Rock", WIKI)], {}, [E("genre", "rejected", WIKI)]).tampil.length, 0);
});

test("ditolak: sumber baru hanya lolos bila berbeda DAN lebih kuat (Wikipedia/media/resmi)", () => {
  const rej = (link) => [E("genre", "rejected", link)];
  assert.equal(run([D("genre", "Rock", BLOG2)], {}, rej(BLOG)).tampil.length, 0, "blog baru, sama lemah");
  assert.equal(run([D("genre", "Rock", NEWS)], {}, rej(BLOG)).tampil.length, 1, "berita menggantikan blog yang ditolak");
  assert.equal(run([D("genre", "Rock", NEWS2)], {}, rej(NEWS)).tampil.length, 0, "berita lain, sama kuat");
  assert.equal(run([D("genre", "Rock", WIKI)], {}, rej(NEWS)).tampil.length, 1, "Wikipedia lebih kuat dari berita");
  assert.equal(run([D("genre", "Rock", NEWS)], {}, rej(WIKI)).tampil.length, 0, "berita lebih lemah dari Wikipedia");
  assert.equal(run([D("genre", "Rock", WIKI)], {}, [E("genre", "rejected", NEWS), E("genre", "rejected", WIKI)]).tampil.length, 0, "Wikipedia sendiri pernah ditolak");
  const ok = run([D("genre", "Rock", NEWS)], {}, rej(BLOG)).tampil[0];
  assert.match(ok.alasan, /sumber baru/i);
});

test("riwayat satu isian tidak mempengaruhi isian lain", () => {
  assert.equal(run([D("label", "Sun Eater", BLOG)], {}, [E("genre", "rejected", BLOG)]).tampil.length, 1);
});

test("kota: profil panjang dirapikan jadi singkat; sama = disembunyikan", () => {
  const r = run([D("kota_asal", "Bandung", WIKI)], { kota_asal: "Bandung, Jawa Barat" }, [E("kota_asal", "approved", BLOG)]);
  assert.equal(r.tampil.length, 1);
  assert.equal(r.tampil[0].perbaikan, true); assert.equal(r.tampil[0].nilai_baru, "Bandung"); assert.equal(r.tampil[0].lama, "Bandung, Jawa Barat");
  assert.equal(run([D("kota_asal", "Bandung", WIKI)], { kota_asal: "Bandung" }).tampil.length, 0);
});

test("kota: nilai beda dari profil hanya lolos dari sumber lebih kuat dari yang menyetujui profil", () => {
  const prof = { kota_asal: "Jakarta" };
  assert.equal(run([D("kota_asal", "Bandung", BLOG)], prof).tampil.length, 0, "blog tidak cukup");
  assert.equal(run([D("kota_asal", "Bandung", NEWS)], prof).tampil.length, 1, "berita, profil tanpa catatan sumber");
  assert.equal(run([D("kota_asal", "Bandung", NEWS2)], prof, [E("kota_asal", "approved", NEWS)]).tampil.length, 0, "sama kuat dengan yang disetujui");
  assert.equal(run([D("kota_asal", "Bandung", WIKI)], prof, [E("kota_asal", "approved", NEWS)]).tampil.length, 1, "Wikipedia lebih kuat");
  assert.match(run([D("kota_asal", "Bandung", WIKI)], prof).tampil[0].alasan, /Perbaikan/);
});

const M = (nama, peran, extra = {}) => Object.assign({ nama, peran: peran || null, tahun_masuk: null, tahun_keluar: null, status: "aktif" }, extra);

test("anggota: perbaikan = profil lama utuh + anggota baru; peran kosong ikut diisi; peran sama ditandai", () => {
  const cur = [M("Arief Ismail", "gitaris", { tahun_masuk: 2010 }), M("Budi", null)];
  const r = run([D("members", [{ nama: "Budi", peran: "drummer" }, { nama: "Prasgs", peran: "gitaris" }, { nama: "arief  ismail" }], NEWS, "Draf Dea. Periksa peran tiap anggota.")], { members: cur });
  assert.equal(r.tampil.length, 1);
  const x = r.tampil[0], rows = JSON.parse(x.nilai_baru);
  assert.equal(x.perbaikan, true);
  assert.deepEqual(rows[0], cur[0], "baris lama tidak berubah");
  assert.equal(rows[1].nama, "Budi"); assert.equal(rows[1].peran, "drummer");
  assert.deepEqual(rows.map((q) => q.nama), ["Arief Ismail", "Budi", "Prasgs"]);
  assert.match(x.alasan, /Prasgs/); assert.match(x.alasan, /Arief Ismail/); assert.match(x.alasan, /peran yang sama/i);
  assert.ok(x.lama.includes("Arief Ismail") && x.alasan.length <= 500);
});

test("anggota: tanpa tambahan apa pun disembunyikan; peran lama yang sudah terisi tidak ditimpa", () => {
  const cur = [M("Arief Ismail", "gitaris")];
  const r = run([D("members", [{ nama: "Arief Ismail", peran: "vokalis" }], NEWS)], { members: cur });
  assert.equal(r.tampil.length, 0); assert.match(r.sembunyi[0].alasan, /tambahan|sama/i);
});

test("anggota: maksimal 30", () => {
  const cur = Array.from({ length: 30 }, (_, i) => M("Orang " + i));
  assert.equal(run([D("members", [{ nama: "Baru" }], NEWS)], { members: cur }).tampil.length, 0);
});

test("lagu: lama + baru, maksimal 5; penuh = disembunyikan", () => {
  const cur = [{ urutan: 1, judul: "A" }, { urutan: 2, judul: "B" }, { urutan: 3, judul: "C" }, { urutan: 4, judul: "D" }];
  const r = run([D("songs", [{ judul: "b" }, { judul: "E" }, { judul: "F" }], NEWS)], { songs: cur });
  assert.deepEqual(JSON.parse(r.tampil[0].nilai_baru), [{ judul: "A" }, { judul: "B" }, { judul: "C" }, { judul: "D" }, { judul: "E" }]);
  const full = [...cur, { urutan: 5, judul: "E" }];
  const r2 = run([D("songs", [{ judul: "F" }], NEWS)], { songs: full });
  assert.equal(r2.tampil.length, 0); assert.match(r2.sembunyi[0].alasan, /penuh/i);
});

test("tautan: platform yang sudah ada tidak diganti; hanya platform baru ditambahkan", () => {
  const cur = [{ platform: "instagram", url: "https://www.instagram.com/forrevenge/", is_primary: true }];
  const r = run([D("links", [{ platform: "instagram", url: "https://www.instagram.com/forrevenge_/", is_primary: false }, { platform: "spotify", url: "https://open.spotify.com/artist/1abc", is_primary: false }], NEWS)], { links: cur });
  assert.deepEqual(JSON.parse(r.tampil[0].nilai_baru), [cur[0], { platform: "spotify", url: "https://open.spotify.com/artist/1abc", is_primary: false }]);
  assert.equal(run([D("links", [{ platform: "instagram", url: "https://www.instagram.com/x/", is_primary: false }], NEWS)], { links: cur }).tampil.length, 0);
});

test("daftar dengan riwayat ditolak: sumber sama disembunyikan; sumber lebih kuat boleh", () => {
  const cur = [{ urutan: 1, judul: "A" }];
  const d = (u) => [D("songs", [{ judul: "B" }], u)];
  assert.equal(run(d(BLOG), { songs: cur }, [E("songs", "rejected", BLOG)]).tampil.length, 0);
  assert.equal(run(d(BLOG2), { songs: cur }, [E("songs", "rejected", BLOG)]).tampil.length, 0);
  assert.equal(run(d(WIKI), { songs: cur }, [E("songs", "rejected", BLOG)]).tampil.length, 1);
});

test("halaman memakai penyaring: dimuat sebelum draf-artis.js, membaca riwayat setuju/tolak, baris lengkap", () => {
  const h = readFileSync(new URL("../draf-artis.html", import.meta.url), "utf8");
  const j = readFileSync(new URL("../js/draf-artis.js", import.meta.url), "utf8");
  const s = readFileSync(new URL("../js/draf-saring.js", import.meta.url), "utf8");
  assert.ok(h.indexOf("js/draf-saring.js") > -1 && h.indexOf("js/draf-saring.js") < h.indexOf("js/draf-artis.js"));
  assert.match(j, /DrafSaring\.saring\(/);
  assert.match(j, /from\("artist_edits"\)\.select\([^)]*bukti_link[^)]*\)[^;]*\.in\("status", \["approved", "rejected"\]\)/);
  assert.match(j, /artist_members"\)\.select\("[^"]*tahun_masuk[^"]*status/);
  assert.doesNotMatch(s, /\bsb\b|fetch\(|service_role/);
});
