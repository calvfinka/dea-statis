/* Koreksi otomatis untuk "Event dari Poster": kota, kategori, tanggal.
   Prinsip: hanya mengoreksi bila ada BUKTI di teks poster/keterangan; setiap koreksi dicatat di catatan agar terlihat di pratinjau.
   Murni (tanpa jaringan), diuji di Node: worker/event-koreksi.test.mjs */
import { norm, KATEGORI_POSTER, validIso, addDays } from './event-auto.js';

/* kelompok sebutan umum: anggota pertama = nama baku; dicocokkan ke daftar kota lewat norm() */
const ALIAS = [
  ['yogyakarta', 'jogja', 'jogjakarta', 'yogya', 'djogja', 'diy'],
  ['jakarta', 'jaksel', 'jakut', 'jakbar', 'jaktim', 'jakpus', 'dki jakarta'],
  ['surabaya', 'sby'], ['bandung', 'bdg'], ['semarang', 'smg'], ['tangerang selatan', 'tangsel'],
  ['denpasar', 'badung', 'kuta', 'seminyak']
];

export function lev(a, b) {
  if (a === b) return 0; if (!a.length) return b.length; if (!b.length) return a.length;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
  return p[b.length];
}
const hitung = (T, w) => { if (!w) return 0; const m = (' ' + T + ' ').split(' ' + w + ' '); return m.length - 1; };

/* Mengembalikan { nama, catatan, dariTeks } atau null. nama = nama kota PERSIS seperti di daftar. */
export function kotaCocok(cityRaw, teks, kota) {
  const T = norm(teks), c = norm(cityRaw).replace(/^(kota|kabupaten|kab|kota administrasi) /, '');
  const byNorm = new Map(kota.map((k) => [norm(k.name), k]));
  const exact = c && (byNorm.get(c) || byNorm.get('kota ' + c) || byNorm.get('kabupaten ' + c));
  if (exact) return { nama: exact.name, catatan: '', dariTeks: false };
  /* 1. sebutan umum (Jogja -> Yogyakarta): hanya bila jawaban model memakai sebutan itu, atau kosong dan teks memakai sebutan tak baku */
  for (const g of ALIAS) {
    if (!(g.includes(c) || (!c && g.slice(1).some((x) => hitung(T, x) > 0)))) continue;
    for (const x of g) { const k = byNorm.get(x); if (k) return { nama: k.name, catatan: 'kota dikoreksi: "' + (cityRaw || '?') + '" menjadi ' + k.name, dariTeks: true }; }
  }
  /* 2. salah ketik ringan (jarak 1 untuk nama pendek, 2 untuk nama panjang), harus tunggal */
  if (c.length >= 5) {
    const dekat = kota.filter((k) => { const n = norm(k.name); return Math.abs(n.length - c.length) <= 2 && lev(n, c) <= (n.length >= 9 ? 2 : 1); });
    if (dekat.length === 1) return { nama: dekat[0].name, catatan: 'kota dikoreksi: "' + cityRaw + '" menjadi ' + dekat[0].name, dariTeks: true };
  }
  /* 3. kota tidak terbaca: cari nama kota di daftar yang tertulis di teks; ambil yang paling sering muncul bila tunggal */
  const skor = kota.map((k) => ({ k, n: norm(k.name).length >= 4 ? hitung(T, norm(k.name)) : 0 })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  if (skor.length && (skor.length === 1 || skor[0].n > skor[1].n)) return { nama: skor[0].k.name, catatan: 'kota diambil dari teks poster: ' + skor[0].k.name + ' (cek benar tidaknya)', dariTeks: true };
  return null;
}

const KAT = [
  ['naikgunung', /\b(pendakian|mendaki|hiking|trekking|open trip|opentrip|naik gunung|ekspedisi)\b/],
  ['pameran', /\b(pameran|expo|exhibition|galeri|gallery)\b/],
  ['komedi', /\b(stand ?up|comedy|komedi|roasting)\b/],
  ['seminar', /\b(seminar|workshop|talk ?show|webinar|bootcamp|konferensi|conference)\b/],
  ['meetup', /\b(meet ?up|gathering|kopdar|komunitas)\b/],
  ['konser', /\b(konser|concert|tour|showcase|live in|recital)\b/],
  ['festival', /\b(festival|fest|bazar|bazaar|market|carnival|karnaval)\b/]
];
export function kategoriDari(title, kategoriModel, teks) {
  const t = norm(title), valid = KATEGORI_POSTER.includes(norm(kategoriModel)) ? norm(kategoriModel) : '';
  /* model bilang pendakian dan teks memang membahas pendakian: jangan ditimpa kata "fest"/"camp" di judul */
  if (valid === 'naikgunung' && /\b(pendakian|mendaki|hiking|trekking|open trip|opentrip|basecamp|mdpl|summit|puncak|simaksi)\b/.test(norm(teks))) return { kategori: 'naikgunung', catatan: '' };
  const dariJudul = (KAT.find(([, re]) => re.test(t)) || [])[0] || '';
  if (dariJudul && dariJudul !== valid) return { kategori: dariJudul, catatan: 'kategori disesuaikan dengan judul: ' + dariJudul };
  if (valid) return { kategori: valid, catatan: '' };
  const T = norm(teks), dariTeks = (KAT.find(([, re]) => re.test(T)) || [])[0] || 'festival';
  return { kategori: dariTeks, catatan: 'kategori ditebak dari teks: ' + dariTeks + ' (cek)' };
}

const tahunAda = (s) => /(^|\D)20\d\d(\D|$)/.test(s);
/* Perbaiki tanggal: tahun tak tertulis dan tanggal sudah lewat -> tahun depan; akhir <= mulai dibuang. */
export function tanggalKoreksi(start, end, teks, today) {
  const cat = []; let s = validIso(start) || '', e = validIso(end) || '';
  if (!s) return { start: '', end: '', catatan: cat };
  if (!tahunAda(teks) && s < today) {
    const y = (n) => String(+n.slice(0, 4) + 1) + n.slice(4);
    s = y(s); if (e) e = y(e); cat.push('tahun tidak tertulis di poster; tanggal sudah lewat sehingga dianggap tahun depan (' + s + ')');
  }
  if (e && e < s) { const t = s; s = e; e = t; cat.push('tanggal mulai dan akhir tertukar, sudah dibetulkan'); }
  if (e && e === s) e = '';
  if (s && addDays(today, 300) < s) cat.push('tanggal masih lebih dari 10 bulan lagi, cek apakah tahunnya benar');
  return { start: s, end: e, catatan: cat };
}
