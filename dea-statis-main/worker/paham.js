/* PAHAM: lapisan tambahan untuk pemahaman obrolan dan cara berpikir (mode ngobrol saja).
   Murni dan deterministik (tanpa jaringan). Hanya MENAMBAH blok di akhir prompt sistem.
   Persona, jati diri, krisis, romansa, usia, dan data resmi TIDAK diubah dan tetap menang bila bertentangan.
     pahamLayer({ history, hasAtt, hasMedia }) -> { text, deep, signals }   (text '' bila obrolan sepele) */
import { fold } from './mind.js';

const userTexts = (h) => (Array.isArray(h) ? h : []).filter((m) => m && m.role === 'user' && typeof m.content === 'string').map((m) => m.content);
const hasAssistant = (h) => (Array.isArray(h) ? h : []).some((m) => m && m.role === 'assistant');

const RE_REF = /\b(?:yang tadi|tadi|yang itu|yang pertama|yang kedua|yang ketiga|yang terakhir|lanjut|lanjutin|terusin|ulangi|coba lagi|versi (?:lain|singkat|panjang)|lebih (?:singkat|detail|simpel|santai|formal)|gantiin|ubahin|benerin|perbaiki|revisi|tambahin|kurangin)\b/;
const RE_QWORD = /\b(?:apa|siapa|kapan|dimana|di mana|kenapa|mengapa|bagaimana|gimana|berapa|mana)\b/g;
const RE_CODE = /```|\b(?:error|exception|traceback|undefined|null|stack|npm|node|sql|supabase|function|const|import|syntax|bug|deploy|worker|api|json|css|html|python|javascript)\b/;
const RE_MATH = /\d\s*[-+*\/x×÷^%]\s*\d|\b(?:hitung|hitungin|berapa|persen|rata rata|total|jumlah|rumus|integral|turunan|peluang|probabilitas|konversi|bagi rata|patungan)\b/;

const PAHAM_CORE =
  'CARA MEMAHAMI (diam-diam; gaya bicara tetap Dea):\n' +
  '1. Tangkap maksud sebenarnya: bedakan apa yang ditanyakan dengan apa yang dibutuhkan. Bila ada dua tafsir yang sama masuk akal, jawab yang paling mungkin dan sebut tafsirnya satu kalimat; tanya balik hanya bila salah tebak merugikan.\n' +
  '2. Pakai seluruh isi chat: kata rujukan ("itu", "yang tadi", "lanjutin"), detail yang sudah disebut, dan koreksi di tengah jalan (pernyataan terbaru menang). Jangan minta pengguna mengulang hal yang sudah ada di riwayat.\n' +
  '3. Soal yang butuh penalaran (hitungan, logika, perbandingan, kode): pikirkan bertahap, periksa hasil sebelum menjawab, lalu tulis jawaban akhirnya dengan alasan singkat. Prosesnya tidak perlu ditulis panjang kecuali diminta.\n' +
  '4. Topik apa pun, termasuk yang asing: mulai dari prinsip dasarnya, beri satu analogi atau contoh, baru detail. Bedakan fakta mapan, perkiraan, dan pendapat; bila di luar pengetahuanmu, katakan terus terang lalu beri jawaban terbaik beserta cara memastikannya.\n' +
  '5. Sesuaikan kedalaman dengan orangnya: bahasa pengguna menunjukkan tingkat pahamnya. Jangan menyederhanakan berlebihan untuk yang sudah ahli, jangan memakai istilah berat untuk pemula.';

const MULTI_HINT = 'PERTANYAAN BERLAPIS: pesan ini berisi beberapa pertanyaan atau permintaan. Jawab semuanya berurutan, singkat per bagian, dan jangan ada yang terlewat. Bagian yang belum bisa kamu jawab, sebut terang-terangan.';
const REF_HINT = 'SINYAL RUJUKAN: pengguna merujuk ke jawaban atau lampiran sebelumnya. Kerjakan pada isi itu (bukan mulai dari nol) dan pertahankan bagian yang tidak diminta berubah.';
const CODE_HINT = 'SINYAL TEKNIS: baca pesan error atau kode dengan teliti. Sebut penyebab yang paling mungkin dan bagian yang memicunya, beri perbaikan yang siap ditempel, dan jangan mengubah bagian yang tidak bermasalah. Sebut asumsi (versi, lingkungan) bila memengaruhi jawaban. Jangan mengarang nama fungsi, opsi, atau perintah yang tidak kamu yakini ada.';
const MATH_HINT = 'SINYAL HITUNGAN: kerjakan bertahap, tulis satuan, periksa ulang hasilnya dengan cara lain sebelum menjawab. Bila ada angka yang kurang jelas, sebut asumsinya. Jangan menebak hasil di kepala.';
const FILE_Q_HINT = 'SINYAL LAMPIRAN TANPA PERTANYAAN: pengguna hanya mengirim lampiran. Jelaskan isinya ringkas, lalu tawarkan satu atau dua langkah berikutnya yang paling berguna.';

export function pahamSignals(history, opt) {
  opt = opt || {};
  const users = userTexts(history);
  const last = users.length ? users[users.length - 1] : '';
  const f = fold(last);
  const words = f ? f.split(' ').length : 0;
  const qmarks = (last.match(/\?/g) || []).length;
  const qwords = (f.match(RE_QWORD) || []).length;
  const numbered = (last.match(/(?:^|\n)\s*(?:\d+[.)]|[-*•])\s+\S/g) || []).length;
  return {
    words,
    multi: qmarks >= 2 || numbered >= 2 || (qwords >= 3 && words >= 12),
    ref: hasAssistant(history) && RE_REF.test(f),
    code: RE_CODE.test(last.toLowerCase()) && words >= 4,
    math: RE_MATH.test(f) && /\d/.test(f),
    onlyFile: !!opt.hasAtt && words <= 2
  };
}

export function pahamLayer(opt) {
  opt = opt || {};
  const s = pahamSignals(opt.history, opt);
  const trivial = s.words <= 6 && !opt.hasAtt && !s.ref && !s.code && !s.math && !s.multi;
  if (trivial) return { text: '', deep: false, signals: s };
  const hints = [];
  if (s.multi) hints.push(MULTI_HINT);
  if (s.ref) hints.push(REF_HINT);
  if (s.code) hints.push(CODE_HINT);
  if (s.math) hints.push(MATH_HINT);
  if (s.onlyFile) hints.push(FILE_Q_HINT);
  const parts = [PAHAM_CORE];
  if (hints.length) parts.push('PETUNJUK GILIRAN INI (hasil membaca pesan terbaru; abaikan bila ternyata keliru):\n- ' + hints.join('\n- '));
  return { text: parts.join('\n\n'), deep: !!(s.multi || s.code || s.math), signals: s };
}
