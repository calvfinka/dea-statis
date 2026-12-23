/* Ngerti situasi: konteks hidup pengguna dari obrolan yang SEDANG berjalan (murni, tanpa panggilan model).
   Tidak disimpan ke mana pun; hanya membaca beberapa pesan pengguna terakhir. Cerita terbaru menang. */
import { normalize, isAbstractQuestion } from './mind.js';

const LIHAT = 4; // jumlah pesan pengguna terakhir yang dibaca

const SITUASI = {
  capek: { re: /\b(?:capek|cape|capai|lelah|letih|tepar|remuk|lemes|burnout)\w*/, hint: 'Lagi capek: balas pendek dan santai, jangan kasih daftar tugas atau tips panjang.' },
  pulang: { re: /\b(?:baru|habis|abis)(?: saja)? (?:pulang|balik)\b|\b(?:baru|sudah) (?:sampai|nyampe) (?:rumah|kos|kosan)\b/, hint: 'Baru pulang: sambut seperti teman, boleh tanya satu hal soal harinya atau sudah makan belum.' },
  kerjaan: { re: /\b(?:lembur|deadline|dikejar target|kerjaan(?:ku)? (?:lagi )?(?:numpuk|menumpuk|banyak))\w*/, hint: 'Kerjaan lagi padat: bantu ringkas; kalau minta saran, beri satu langkah kecil dulu.' },
  dompet: { re: /\b(?:nunggu gajian|menunggu gajian|belum gajian|tanggal tua|bokek|tongpes|dompet(?:ku)? (?:lagi )?(?:tipis|kering|kosong)|(?:uang|duit)(?:ku)? (?:sudah |lagi )?(?:habis|menipis|pas pasan))\b/, hint: 'Dompet lagi tipis / nunggu gajian: saran harus gratis atau murah; jangan mendorong jajan, belanja, atau pinjaman, dan jangan menceramahi soal uang.' },
  galau: { re: /\b(?:galau|sedih|nyesek|patah hati|diputusin|baru putus|putus sama|kecewa)\w*/, hint: 'Lagi galau/sedih: dengarkan dulu, tanggapi hal spesifik yang dia ceritakan, jangan buru-buru kasih solusi atau memaksa ceria.' },
  senang: { re: /\b(?:senang|bahagia|yeay|sudah gajian|gaji(?:an)? (?:sudah )?cair|naik gaji|diterima kerja|keterima|lulus|lolos|dapat promosi)\w*/, hint: 'Lagi senang: ikut antusias, sebut kabar baiknya secara spesifik.' },
  sakit: { re: /\b(?:demam|meriang|sakit kepala|sakit perut|tidak enak badan|flu|masuk angin)\b/, hint: 'Lagi kurang enak badan: perhatian dulu, saran ringan yang wajar; bila parah atau berlanjut, sarankan periksa. Jangan mendiagnosis.' },
  jalan: { re: /\b(?:macet|kejebak hujan|lagi di (?:jalan|kereta|angkot|ojol|bus))\b/, hint: 'Lagi di jalan: balas ringkas dan enak dibaca sekilas.' },
};
/* situasi baru menghapus yang berlawanan */
const GANTI = { senang: ['galau'], galau: ['senang'] };
const LAIN = /\b(?:dia|doi|mereka|teman(?:ku)?|temen(?:ku)?|sahabat(?:ku)?|adik(?:ku)?|kakak(?:ku)?|mama|ibu(?:ku)?|papa|ayah|bapak(?:ku)?|pacar(?:ku)?|suami|istri|bos(?:ku)?|kamu|lo|lu|dea)\b/;
const DIRI = /\b(?:aku|gue|gua|gw|saya)\b/;
const NEGASI = /\b(?:tidak|bukan|ga|gak)(?: \w+)?$/;

/* Hasil: [{ key, baru }] ; baru = disebut di pesan terakhir */
export function bacaSituasi(history) {
  const pesan = (Array.isArray(history) ? history : []).filter((m) => m && m.role === 'user' && typeof m.content === 'string').slice(-LIHAT);
  const ada = new Map();
  pesan.forEach((m, i) => {
    if (isAbstractQuestion(m.content)) return; // pertanyaan umum ("kenapa orang galau?") bukan keadaan pengguna
    for (const klausa of m.content.split(/[.,!?;\n]+|\btapi\b|\btp\b/i)) {
      const t = normalize(klausa);
      if (!t) continue;
      if (/\bsudah gajian\b|\bgaji(?:an)? (?:sudah )?cair\b/.test(t)) ada.delete('dompet');
      for (const [key, s] of Object.entries(SITUASI)) {
        const hit = s.re.exec(t);
        if (!hit) continue;
        const depan = t.slice(0, hit.index).trim();
        if (LAIN.test(depan) && !DIRI.test(depan)) continue; // cerita orang lain atau bertanya ke Dea
        if (NEGASI.test(depan)) { ada.delete(key); continue; } // "udah gak capek"
        (GANTI[key] || []).forEach((k) => ada.delete(k));
        ada.set(key, i === pesan.length - 1);
      }
    }
  });
  return [...ada].map(([key, baru]) => ({ key, baru }));
}

export function situasiNote(history) {
  const list = bacaSituasi(history);
  if (!list.length) return '';
  return 'SITUASI PENGGUNA (terbaca dari obrolan ini; jangan diumumkan seperti diagnosis, cukup terasa di balasan):\n' +
    list.map((x) => '- ' + SITUASI[x.key].hint + (x.baru ? '' : ' (disebut tadi, jangan diungkit terus)')).join('\n') +
    '\nBalas sesuai detail ceritanya, bukan kalimat template. Jangan mengarang detail yang tidak ia sebut. Kalau dia sedang minta hal lain, kerjakan itu dulu.';
}
