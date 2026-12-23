/* Akurasi: pertanyaan soal karya (lagu, film, dll.) dicek dulu ke internet, dan Dea dilarang mengarang dengan nada yakin.
   Murni, tanpa jaringan. */
import { fold } from './mind.js';

const RE_KARYA = /\b(?:lagu|lirik|film|series|serial|drakor|anime|novel|album|penyanyi|soundtrack)(?:nya)?\b/;
const RE_INFO = /\b(?:makna|arti|artinya|maksud|maksudnya|tentang|ceritain|ceritanya|jalan cerita|siapa|kapan|rilis|tau|tahu|paham|ngerti)\b/;
const RE_SALAH = /\b(?:salah|ngawur|ngaco|ngasal|keliru|bukan (?:gitu|itu|begitu))\b/;

const pesan = (h, role) => (Array.isArray(h) ? h : []).filter((m) => m && m.role === role).map((m) => String(m.content || ''));
const karya = (t) => { const f = fold(t); return RE_KARYA.test(f) && RE_INFO.test(f); };

/* Pesan terbaru bertanya soal karya, atau menegur jawaban soal karya yang baru saja ditanyakan. */
export function tanyaKarya(history) {
  const u = pesan(history, 'user');
  const last = u[u.length - 1] || '';
  return karya(last) || (RE_SALAH.test(fold(last)) && u.slice(-3, -1).some(karya));
}

export function queryKarya(history) {
  const u = pesan(history, 'user');
  const last = u[u.length - 1] || '';
  /* "lagu itu" / teguran: judulnya ada di giliran sebelumnya */
  const rujuk = !karya(last) || /\b(?:itu|ini|tadi)\b/.test(fold(last));
  const d = pesan(history, 'assistant');
  const konteks = rujuk ? (u.slice(-3, -1).join(' ') + ' ' + (d[d.length - 1] || '').slice(0, 120)) : '';
  return (konteks + ' ' + last).replace(/[*?!"\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(-200) + ' makna';
}

export const BACA_JUDUL = 'Sebut judul karya (lagu/film/buku) dan nama pembuatnya yang TERTULIS di gambar. Balas satu baris saja: judul - nama. Bila tidak terbaca jelas, balas: TIDAK';

export function judulDariBalasan(text) {
  const t = String(text || '').split('\n')[0].replace(/[*_"`]/g, '').trim();
  return !t || /^tidak\b/i.test(t) || t.length > 120 ? '' : t;
}

export const FAKTA_NOTE =
  'JUJUR SOAL FAKTA (berlaku untuk giliran ini):\n' +
  '- Pakai hasil pencarian bila ada di prompt ini. Bila tidak ada dan kamu tidak benar-benar tahu (makna lagu, jalan cerita, angka, tanggal, jadwal, harga, tempat), bilang belum tahu atau belum yakin. Jangan menebak dari judul dan jangan menebak dengan nada yakin.\n' +
  '- Kalau pengguna menegur jawabanmu salah: sebut apa yang salah lalu betulkan bila tahu. Jangan menyangkal, jangan cuma minta maaf.\n' +
  '- Jangan menyalin lirik lagu; cukup jelaskan maknanya dengan kata sendiri.';
