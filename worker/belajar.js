/* Pelajaran dari keputusan Pemilik (logika murni, tanpa jaringan kecuali ambilBelajarLayanan).
   Panel admin / cron mengirim daftar domain hasil supabase/dea_belajar.sql (repo admin):
     blokir  = domain yang sering ditolak Pemilik  -> sumbernya dibuang sebelum dibaca model
     andalan = domain yang sering diterima         -> sumbernya didahulukan (hanya urutan; bukti tetap diperiksa sama ketat)
   Prinsip: pelajaran hanya MENGETATKAN. Tidak ada pemeriksaan bukti yang dilonggarkan, dan daftar dari luar selalu dibersihkan dulu
   (format domain, jumlah, domain yang tidak boleh diblokir). Daftar kosong / rusak = Dea bekerja seperti biasa. */

const DILINDUNGI = new Set(['wikipedia.org', 'wikidata.org', 'musicbrainz.org', 'instagram.com', 'facebook.com', 'youtube.com', 'youtu.be', 'tiktok.com', 'x.com', 'twitter.com', 'linktr.ee', 'spotify.com', 'apple.com']);
const TIGA = /\.(co|or|ac|go|web|my|sch|net)\.id$|\.(com|co)\.(au|uk)$/;
const MAX = 60;

/* Sama dengan dea_domain_induk() di SQL: host tanpa www/m, lalu dua bagian terakhir (tiga bagian untuk co.id, or.id, dst.). */
export function domainInduk(u) {
  let h = '';
  try { h = new URL(String(u)).hostname; } catch (e) { h = String(u || ''); }
  h = h.toLowerCase().replace(/^(www|m|mobile)\./, '');
  if (!/^[a-z0-9.-]{3,80}$/.test(h)) return '';
  const p = h.split('.');
  if (p.length < 2) return '';
  return p.slice(TIGA.test(h) ? -3 : -2).join('.');
}

const daftar = (v) => {
  const out = new Set();
  for (const x of Array.isArray(v) ? v : v instanceof Set ? [...v] : []) {
    const d = typeof x === 'string' ? domainInduk(x) : '';
    if (d && !DILINDUNGI.has(d)) out.add(d);
    if (out.size >= MAX) break;
  }
  return out;
};

/* Terima apa saja (JSON dari panel, hasil RPC, atau hasil bersihBelajar sebelumnya) -> { blokir:Set, andalan:Set }. */
export function bersihBelajar(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const blokir = daftar(r.blokir), andalan = daftar(r.andalan);
  for (const d of blokir) andalan.delete(d);
  return { blokir, andalan };
}

/* Buang sumber dari domain terblokir; sumber dari domain andalan dinaikkan (urutan lain dijaga). */
export function terapkanSumber(list, belajar, urlOf = (x) => x.url) {
  const b = bersihBelajar(belajar);
  if (!b.blokir.size && !b.andalan.size) return { daftar: list.slice(), dibuang: 0 };
  let dibuang = 0;
  const sisa = [];
  list.forEach((x, i) => {
    const d = domainInduk(urlOf(x));
    if (d && b.blokir.has(d)) { dibuang++; return; }
    sisa.push({ x, i, a: d && b.andalan.has(d) ? 0 : 1 });
  });
  sisa.sort((p, q) => p.a - q.a || p.i - q.i);
  return { daftar: sisa.map((o) => o.x), dibuang };
}

/* Untuk cron (tanpa panel): baca pelajaran lewat kunci layanan. Gagal apa pun = pelajaran kosong, tidak pernah melempar galat. */
export async function ambilBelajarLayanan(db) {
  try { return bersihBelajar(await db.rpc('dea_belajar_hitung', { p_hari: 180 })); } catch (e) { return bersihBelajar(null); }
}
