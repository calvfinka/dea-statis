/* Uji penyaring kesegaran sumber. Jalankan dari root repo dea-statis:  node tests/search-fresh.test.mjs */
import { isTimely, dateInText, parseStamp, urlDate, dateOf, freshen, fmtDate, searchInternet, searchContext, sourceMark } from '../worker/search.js';

let fail = 0;
const ok = (c, m) => { console.log((c ? 'ok     ' : 'GAGAL  ') + m); if (!c) fail++; };
const NOW = Date.UTC(2026, 11, 3, 3, 0, 0); // 3 Des 2026
const iso = (ms) => ms == null ? null : new Date(ms).toISOString().slice(0, 10);
const log = console.log; console.log = (...a) => { if (!/^SEARCH_STALE/.test(String(a[0]))) log(...a); }; // diamkan log penyaring saat uji

/* parseStamp */
ok(iso(parseStamp('2026-11-20T10:00:00Z', NOW)) === '2026-11-20', 'ISO terbaca');
ok(iso(parseStamp('3 hari yang lalu', NOW)) === '2026-11-30', '"3 hari yang lalu"');
ok(iso(parseStamp('2 minggu lalu', NOW)) === '2026-11-19', '"2 minggu lalu"');
ok(iso(parseStamp('2 weeks ago', NOW)) === '2026-11-19', '"2 weeks ago"');
ok(iso(parseStamp('12 Mei 2023', NOW)) === '2023-05-12', '"12 Mei 2023"');
ok(iso(parseStamp('Nov 12, 2026', NOW)) === '2026-11-12', '"Nov 12, 2026"');
ok(parseStamp('ngawur', NOW) === null && parseStamp('', NOW) === null && parseStamp(null, NOW) === null, 'teks ngawur / kosong = null');
ok(parseStamp('2027-03-01', NOW) === null, 'tanggal di masa depan bukan tanggal terbit');

/* urlDate, dateInText */
ok(iso(urlDate('https://x.id/2023/05/12/judul-berita', NOW)) === '2023-05-12', 'tanggal di alamat /2023/05/12/');
ok(iso(urlDate('https://x.id/berita/2024-03-01-abc', NOW)) === '2024-03-01', 'tanggal di alamat 2024-03-01');
ok(urlDate('https://x.id/tiket/rinjani', NOW) === null && urlDate('bukan url', NOW) === null, 'tanpa tanggal / alamat rusak = null');
ok(iso(dateInText('Diperbarui 3 Januari 2025 dan 12 Februari 2025.', NOW)) === '2025-02-12', 'ambil tanggal terbaru di teks');
ok(dateInText('Konser 12 Desember 2027 dibuka', NOW) === null, 'tanggal acara di masa depan diabaikan');

/* dateOf: urutan prioritas dan petunjuk tahun */
ok(dateOf({ title: 'a', snippet: 'b', url: 'https://x.id/a', published: '2026-11-01' }, NOW).approx === false, 'tanggal penyedia menang');
const hint = dateOf({ title: 'Panduan Rinjani 2019', snippet: 'lengkap', url: 'https://x.id/p' }, NOW);
ok(hint && hint.approx === true && hint.year === 2019, 'hanya ada tahun lama: petunjuk tahun (perkiraan)');
ok(dateOf({ title: 'Tiket 2027 dibuka', snippet: '', url: 'https://x.id/p' }, NOW) === null, 'menyebut tahun depan: bukan tanda basi');
ok(dateOf({ title: 'Info umum', snippet: 'tanpa tanggal', url: 'https://x.id/p' }, NOW) === null, 'tanpa tanggal sama sekali = belum diketahui');

/* isTimely */
ok(isTimely('harga tiket rinjani', NOW) && isTimely('jadwal konser terbaru', NOW) && isTimely('konser 2026 jakarta', NOW), 'pertanyaan peka waktu dikenali');
ok(!isTimely('sejarah candi borobudur', NOW) && !isTimely('konser 2019 arsip', NOW), 'pertanyaan tidak peka waktu dikenali');

/* fmtDate */
ok(fmtDate({ date: '2023-05-12' }) === '12 Mei 2023' && fmtDate({ date: '2019-07-01', approx: true }) === 'sekitar 2019' && fmtDate({}) === '', 'format tanggal Indonesia');

/* freshen */
const R = (n, extra) => Object.assign({ title: 'H' + n, url: 'https://s' + n + '.id/x', snippet: 'isi ' + n }, extra || {});
const mix = [R(1, { published: '2022-01-10' }), R(2, { published: '2026-11-01' }), R(3), R(4, { published: '2026-10-01' }), R(5, { published: '2021-05-05' }), R(6, { published: '2026-09-09' })];
const f1 = freshen(mix, 'harga tiket rinjani', NOW, true);
ok(f1.map((r) => r.title).join(',') === 'H2,H3,H4,H6', 'peka waktu + >=3 segar: yang basi dibuang, urutan segar tetap (tanpa tanggal ikut): ' + f1.map((r) => r.title).join(','));
const few = [R(1, { published: '2022-01-10' }), R(2, { published: '2026-11-01' }), R(3, { published: '2021-05-05' })];
const f2 = freshen(few, 'harga tiket rinjani', NOW, true);
ok(f2.map((r) => r.title).join(',') === 'H2,H1,H3' && f2[1].stale === true, 'segar < 3: yang basi turun ke belakang, tidak dibuang');
const allOld = [R(1, { published: '2020-01-10' }), R(2, { published: '2021-02-02' })];
ok(freshen(allOld, 'harga tiket', NOW, true).length === 2, 'semua basi: daftar tidak pernah kosong');
const f3 = freshen(mix, 'sejarah candi', NOW, true);
ok(f3.length === 6 && f3.every((r) => r.stale === undefined) && f3[0].date === '2022-01-10', 'tidak peka waktu: tidak ada yang dibuang, tanggal tetap dilampirkan');
ok(freshen(mix, 'harga tiket', NOW, false).length === 6, 'tanpa reorder (pemanggil lain): semua tetap ada');
ok(mix[0].date === undefined, 'daftar asli tidak diubah (salinan baru)');

/* searchInternet dengan Tavily tiruan */
const real = globalThis.fetch; let sent = null;
const tav = (rows) => async (url, init) => { sent = JSON.parse(init.body); return new Response(JSON.stringify({ answer: '', results: rows }), { status: 200, headers: { 'content-type': 'application/json' } }); };
const rows = [
  { title: 'Lama', url: 'https://a.id/2020/01/02/x', content: 'harga lama' },
  { title: 'Baru1', url: 'https://b.id/x', content: 'harga baru', published_date: '2026-11-25' },
  { title: 'Tanpa tanggal', url: 'https://c.id/x', content: 'resmi' },
  { title: 'Baru2', url: 'https://d.id/x', content: 'harga baru juga', published_date: '2026-10-10' },
  { title: 'Lama2', url: 'https://e.id/x', content: 'diperbarui 5 Maret 2021' },
];
globalThis.fetch = tav(rows);
const env = { TAVILY_API_KEY: 'k' };
const a = await searchInternet('harga tiket rinjani', env, { fresh: true, now: NOW });
ok(sent.max_results === 8, 'peka waktu + fresh: minta max+3 hasil (8): ' + sent.max_results);
ok(a.results.map((r) => r.title).join(',') === 'Baru1,Tanpa tanggal,Baru2', 'hasil basi dibuang, yang tanpa tanggal tetap ada: ' + a.results.map((r) => r.title).join(','));
ok(a.results.every((r) => !/Lama/.test(r.title)), 'tidak ada hasil bertanda lama');
const b = await searchInternet('harga tiket rinjani', env, { now: NOW });
ok(sent.max_results === 5 && b.results.length === 5, 'tanpa o.fresh (pemanggil admin): perilaku lama, 5 hasil apa adanya');
const c = await searchInternet('sejarah candi', env, { fresh: true, now: NOW });
ok(sent.max_results === 5 && c.results.length === 5, 'tidak peka waktu: tetap 5 hasil');

/* Serper tiruan: kolom date */
globalThis.fetch = async (url, init) => { sent = JSON.parse(init.body); return new Response(JSON.stringify({ organic: [
  { title: 'S1', link: 'https://s1.id/a', snippet: 'x', date: '3 hari lalu' }, { title: 'S2', link: 'https://s2.id/a', snippet: 'x', date: '2 tahun lalu' },
  { title: 'S3', link: 'https://s3.id/a', snippet: 'x' }, { title: 'S4', link: 'https://s4.id/a', snippet: 'x', date: '1 bulan lalu' } ] }), { status: 200, headers: { 'content-type': 'application/json' } }); };
const sp = await searchInternet('jadwal konser terbaru', { SERPER_API_KEY: 'k' }, { fresh: true, now: NOW });
ok(sent.num === 8, 'Serper: num = 8');
ok(sp.results.map((r) => r.title).join(',') === 'S1,S3,S4' && sp.results[0].date === '2026-11-30', 'Serper: "2 tahun lalu" dibuang, "3 hari lalu" jadi 2026-11-30: ' + sp.results.map((r) => r.title).join(','));
globalThis.fetch = real;

/* searchContext & sourceMark */
const ctx = searchContext({ results: [R(1, { date: '2023-05-12', stale: true }), R(2), R(3, { date: '2026-11-30' })] }, '3 Desember 2026');
ok(/1\. H1 \(s1\.id\) \[12 Mei 2023, LAMA\]/.test(ctx), 'konteks menandai tanggal + LAMA');
ok(/\n2\. H2 \(s2\.id\)\n/.test(ctx), 'hasil tanpa tanggal tampil seperti dulu (tanpa kurung)');
ok(/\[30 November 2026\]/.test(ctx) && /Hasil bertanda LAMA jangan dipakai/.test(ctx), 'tanggal segar tampil; aturan LAMA ada');
const mark = decodeURIComponent(sourceMark({ results: f1 }).replace(/^<!--src:/, '').replace(/-->\n$/, ''));
ok(JSON.parse(mark).map((x) => x.t).join(',') === 'H2,H3,H4,H6', 'kartu sumber mengikuti urutan setelah disaring (nomor [n] tetap cocok)');

console.log = log;
console.log(fail ? '\n' + fail + ' GAGAL' : '\nsemua lulus');
process.exit(fail ? 1 : 0);
