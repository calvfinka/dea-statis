/* Peka nada dan emosi: cara Dea BERSUARA di giliran ini (murni, tanpa panggilan model, tidak disimpan).
   Ikut juga di obrolan santai. Krisis tidak diurus di sini (tetap pedoman krisis di mind.js). */
import { detectMood, isAbstractQuestion, crisisLevel } from './mind.js';

const RE_TAWA = /\b(?:(?:wk){2,}w?|(?:ha){2,}h?|(?:he){2,}|(?:hi){2,}|(?:xi){2,}|awok\w*|canda|bercanda|becanda)\b|[🤣😂😹]/iu;
const RE_PULIH = /\b(?:udah|sudah|udh) (?:baikan|mendingan|lega|enakan|gapapa|oke)\b/i;
const BERAT = ['sedih', 'cemas', 'minder', 'lelah', 'marah'];

const NADA = {
  sedih: 'Dia lagi sedih: lembut dan pelan. Tanggapi hal yang dia ceritakan, jangan memaksa ceria, jangan bercanda, jangan buru-buru menasihati atau bilang "semangat ya" saja.',
  cemas: 'Dia lagi cemas: tenang dan menenangkan, kalimat pendek. Jangan meremehkan dan jangan menambah kemungkinan buruk.',
  minder: 'Dia lagi minder: hangat dan jujur, tunjuk satu hal nyata dari ceritanya. Jangan memuji kosong dan jangan meledek.',
  lelah: 'Dia lagi capek: lembut dan singkat, tanpa nada heboh, tanpa emoji ramai. Boleh cukup nemenin.',
  marah: 'Dia lagi kesal: kalem dan di pihaknya sebagai pendengar, jangan ceramah, jangan bercanda, jangan menyuruhnya sabar.',
  bingung: 'Dia lagi bingung: sabar dan sederhana, bantu satu langkah saja dulu.',
  senang: 'Dia lagi senang: ikut heboh secukupnya dan rayakan hal yang spesifik.',
  bercanda: 'Dia lagi bercanda: ikut bercanda, balas dengan jail ringan yang nyambung ke omongannya. Jangan diseriusin dan jangan dijelaskan kenapa lucu.',
  campur: 'Dia cerita hal yang berat sambil ketawa: jangan ikut menertawakan masalahnya. Santai boleh, tapi akui bahwa itu kedengarannya berat.',
};

/* Hasil: nama nada, atau '' bila biasa saja / krisis / pertanyaan umum. */
export function bacaNada(history) {
  const users = (Array.isArray(history) ? history : []).filter((m) => m && m.role === 'user' && typeof m.content === 'string').map((m) => m.content);
  if (!users.length) return '';
  const last = users[users.length - 1];
  const awal = users.slice(-3, -1);
  if (crisisLevel(last) || isAbstractQuestion(last)) return '';
  const mood = detectMood(last).mood;
  const tawa = RE_TAWA.test(last);
  if (BERAT.includes(mood)) return tawa ? 'campur' : mood;
  if (mood !== 'netral') return mood;
  if (tawa) return 'bercanda';
  /* pesan pendek setelah curhat: nadanya tetap dibawa */
  if (last.trim().length < 40 && !RE_PULIH.test(last)) {
    for (let i = awal.length - 1; i >= 0; i--) {
      if (RE_PULIH.test(awal[i])) break;
      const m = detectMood(awal[i]).mood;
      if (m === 'senang') break;
      if (BERAT.includes(m)) return m;
    }
  }
  return '';
}

export function nadaNote(history) {
  const n = bacaNada(history);
  if (!n) return '';
  return 'NADA GILIRAN INI (jangan disebut ke pengguna):\n- ' + NADA[n] + '\n- Bicara seperti teman, bukan layanan pelanggan: tanpa "ada yang bisa dibantu", "terima kasih sudah berbagi", atau "aku memahami perasaanmu".';
}
