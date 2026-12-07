/* RINGKAS: riwayat chat panjang tetap nyambung tanpa membengkakkan token (mode ngobrol saja).
   Pesan lama dipersingkat (bukan dibuang); delapan pesan terakhir TIDAK diubah. Murni, tanpa jaringan.
     compactHistory(history, keep = 8) -> history baru (null tetap null)
     ringkasNote(history)              -> catatan untuk prompt bila ada pesan yang dipersingkat, kalau tidak '' */
export const TANDA = ' […dipersingkat]';
const ASSIST_MAX = 600;      // jawaban Dea lama
const ASSIST_CODE_MAX = 1500; // jawaban lama yang berisi kode: dipertahankan lebih panjang
const USER_MAX = 700;        // pesan pengguna lama
const MARK = /\[Lampiran:[^\]]*\]/g;

function potong(text, max) {
  if (text.length <= max) return text;
  const head = text.slice(0, max);
  const cut = Math.max(head.lastIndexOf('. '), head.lastIndexOf('\n'), head.lastIndexOf('? '), head.lastIndexOf('! '));
  let out = (cut > max * 0.6 ? head.slice(0, cut + 1) : head).trimEnd();
  if ((out.match(/```/g) || []).length % 2) out += '\n```'; // jangan biarkan blok kode menggantung
  const marks = (text.match(MARK) || []).filter((m) => !out.includes(m));
  return out + (marks.length ? ' ' + marks.join(' ') : '') + TANDA;
}

export function compactHistory(history, keep) {
  if (!Array.isArray(history)) return history;
  const k = keep == null ? 8 : keep;
  const n = history.length - k;
  if (n <= 0) return history;
  return history.map((m, i) => {
    if (i >= n || !m || typeof m.content !== 'string') return m;
    const max = m.role === 'assistant' ? (m.content.includes('```') ? ASSIST_CODE_MAX : ASSIST_MAX) : USER_MAX;
    const c = potong(m.content, max);
    return c === m.content ? m : Object.assign({}, m, { content: c });
  });
}

export function ringkasNote(history) {
  if (!Array.isArray(history) || !history.some((m) => m && typeof m.content === 'string' && m.content.endsWith(TANDA))) return '';
  return 'RIWAYAT PANJANG: pesan-pesan lama di atas sudah dipersingkat (tanda "[dipersingkat]"). Anggap isinya benar sejauh yang terlihat, pakai untuk menjaga kesinambungan, dan bila pengguna menanyakan detail yang terpotong, katakan terus terang bagian itu sudah tidak terlihat dan minta ia menempel ulang; jangan mengarang isinya.';
}
