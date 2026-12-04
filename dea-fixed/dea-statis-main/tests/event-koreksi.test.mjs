/* Uji koreksi otomatis + baca banyak slide: node worker/event-koreksi.test.mjs */
import { kotaCocok, kategoriDari, tanggalKoreksi, lev } from '../worker/event-koreksi.js';
import { buildPoster, gabungGambar, gambarDariJson, metaSemua } from '../worker/event-poster.js';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('GAGAL  ' + m); } else console.log('ok     ' + m); };
const kota = [{ id: 1, name: 'Bandung' }, { id: 2, name: 'Yogyakarta' }, { id: 3, name: 'Jakarta' }, { id: 4, name: 'Majalengka' }, { id: 5, name: 'Kota Semarang' }];
ok(lev('bandung', 'bandoeng') === 2 && lev('a', 'a') === 0, 'jarak ketik dasar');
ok(kotaCocok('Bandung', 'x', kota).nama === 'Bandung' && !kotaCocok('Bandung', 'x', kota).catatan, 'kota sama persis: tanpa catatan');
ok(kotaCocok('Kota Bandung', 'x', kota).nama === 'Bandung', 'awalan "Kota" dibuang');
ok(kotaCocok('Semarang', 'x', kota).nama === 'Kota Semarang', 'nama daftar berawalan "Kota" tetap cocok');
const j = kotaCocok('Jogja', 'Festival Jogja 2026', kota); ok(j && j.nama === 'Yogyakarta' && j.dariTeks && /dikoreksi/.test(j.catatan), 'Jogja -> Yogyakarta (dengan catatan)');
ok(kotaCocok('Jaksel', 'konser di Jaksel', kota).nama === 'Jakarta', 'Jaksel -> Jakarta');
ok(kotaCocok('Bandunk', 'x', kota).nama === 'Bandung', 'salah ketik 1 huruf dikoreksi');
ok(kotaCocok('', 'Nyanyianfest di Majalengka, Lapangan Yonif', kota).nama === 'Majalengka', 'kota kosong: diambil dari teks bila tunggal');
ok(kotaCocok('Medan', 'acara di Bandung dan Jakarta', kota) === null, 'ambigu atau tak dikenal: tidak menebak');
ok(kategoriDari('IU World Tour Concert 2027', 'festival', '').kategori === 'konser', 'judul "Concert" mengalahkan kategori model yang salah');
ok(kategoriDari('Jakarta Hardcore Fest', 'konser', '').kategori === 'festival', 'judul "Fest" -> festival');
ok(kategoriDari('Pameran Seni Rupa', '', '').kategori === 'pameran', 'kategori kosong: dari judul');
ok(kategoriDari('Malam Spesial', 'komedi', '').kategori === 'komedi' && !kategoriDari('Malam Spesial', 'komedi', '').catatan, 'kategori model dipertahankan bila judul netral');
let t = tanggalKoreksi('2026-03-10', '', 'Majalengka 10 Maret', '2026-12-02'); ok(t.start === '2027-03-10' && t.catatan.length, 'tanpa tahun & sudah lewat -> tahun depan');
t = tanggalKoreksi('2026-03-10', '', 'Majalengka 10 Maret 2026', '2026-12-02'); ok(t.start === '2026-03-10', 'tahun tertulis: tidak diubah (nanti ditolak karena lewat)');
t = tanggalKoreksi('2026-12-15', '2026-12-13', '13-15 Desember 2026', '2026-12-02'); ok(t.start === '2026-12-13' && t.end === '2026-12-15', 'tanggal tertukar dibetulkan');
t = tanggalKoreksi('2026-12-13', '2026-12-13', '13 Desember 2026', '2026-12-02'); ok(t.end === '', 'akhir = mulai dibuang');
ok(gabungGambar(['https://a.test/1.jpg?x=1', 'https://a.test/1.jpg?x=2', 'https://a.test/2.jpg', 'https://a.test/3.jpg', 'https://a.test/4.jpg'], 'https://a.test/').length === 3, 'gambar kembar dibuang, maks 3');
const json = '..."display_url\\":\\"https:\\/\\/s.cdninstagram.com\\/a.jpg?x=1\\u0026y=2\\",..."display_url\\":\\"https:\\/\\/s.cdninstagram.com\\/b.jpg\\"';
ok(gambarDariJson(json).length === 2 && gambarDariJson(json)[0].includes('x=1&y=2'), 'slide carousel dari JSON embed IG terbaca');
ok(metaSemua('<meta property="og:image" content="https://e.test/1.jpg"><meta property="og:image" content="https://e.test/2.jpg">', 'og:image').length === 2, 'beberapa og:image terbaca');

/* integrasi: 2 slide dari tautan, kota "Jogja", tanpa tahun & sudah lewat, kategori model salah */
const sumberHtml = '<meta property="og:image" content="https://e.test/1.jpg"><meta property="og:image" content="https://e.test/2.jpg"><meta property="og:title" content="Fest (@abc) on Instagram">';
const f = async () => new Response(sumberHtml, { status: 200, headers: { 'content-type': 'text/html' } });
const dipanggil = []; let imgDikirim = 0;
const deps = { fetch: f, gambar: async (u) => { dipanggil.push(u); return { type: 'image/jpeg', buf: new Uint8Array([0xff, 0xd8, 1, 2, 3]) }; },
  vision: async (sys, usr, items) => { imgDikirim = items.length; return JSON.stringify({ teks: 'JOGJA ROCK FEST 10 MARET Konser musik Jogja Lapangan Kridosono HTM Rp50.000 Dewa Slank', event: { title: 'Jogja Rock Fest', category: 'konser', city: 'Jogja', start: '2026-03-10', end: '', venue: 'Lapangan Kridosono', price: 'Rp50.000', organizer: '', genre: '', lineup: 'Dewa, Slank', description: '', ticket_url: '' } }); } };
const r = await buildPoster({ today: '2026-12-02', link: 'https://e.test/', cities: kota, existing: [], style: [] }, {}, deps);
ok(r.ok && imgDikirim === 2 && r.gambar === 2 && r.event.posters.length === 2, 'dua slide dikirim ke model dalam satu permintaan');
ok(r.ok && r.event.city === 'Yogyakarta' && r.event.event_date === '2027-03-10', 'kota & tahun terkoreksi sebelum validasi');
ok(r.ok && r.event.category === 'festival' && r.event.catatan.some((c) => /kota dikoreksi/.test(c)) && r.event.catatan.some((c) => /tahun depan/.test(c)) && r.event.catatan.some((c) => /kategori disesuaikan/.test(c)), 'semua koreksi tercatat di catatan');
console.log(bad ? '\nAda yang gagal.' : '\nSemua lolos.'); process.exit(bad ? 1 : 0);
