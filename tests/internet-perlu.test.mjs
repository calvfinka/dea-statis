import test from 'node:test';
import assert from 'node:assert';
import { needsInternet, plan } from '../worker/worker.js';

const perlu = (...msgs) => {
  const history = msgs.map((m) => (typeof m === 'string' ? { role: 'user', content: m } : m));
  return needsInternet(history, '', '', plan({ mode: 'ngobrol', history, today: '2026-12-22' }));
};
const tidak = (list) => { for (const t of list) assert.equal(perlu(t), false, t); };

test('obrolan santai tidak mencari', () => tidak(['hari ini aku capek banget', 'lagi apa sekarang?', 'lagi sibuk apa sekarang?', 'gimana hari ini?', 'lagi dimana sekarang?', 'konser kemarin seru banget', 'hari ini hujan, males keluar', 'aku baru dengerin lagu baru', 'umur kamu berapa sekarang?']));
test('roleplay tidak mencari', () => tidak(['pura-pura jadi pacarku yang lagi nunggu jadwal konser', '*peluk kamu* cuacanya dingin ya', 'roleplay yuk, kamu penjual tiket, berapa harganya?']));
test('janji dan panggilan mesra tidak mencari', () => tidak(['selamat pagi sayang, udah makan hari ini?', 'kangen kamu sekarang', 'kamu sayang aku gak sekarang?', 'janji ya besok kamu chat aku', 'besok telpon aku ya beb', 'kamu mau ikut konser besok?']));
test('pesan mesra setelah pertanyaan fakta tidak mengulang pencarian', () => {
  assert.equal(perlu('kurs dolar hari ini berapa?', 'oke sayang'), false);
  assert.equal(perlu('kurs dolar hari ini berapa?', { role: 'assistant', content: 'aku belum tahu' }, 'gapapa beb'), false);
});
test('pertanyaan fakta terbaru tetap mencari', () => {
  for (const t of ['kurs dolar hari ini', 'berapa harga tiket konser Coldplay sekarang?', 'cuaca Bandung hari ini gimana?', 'siapa presiden Indonesia sekarang?', 'jadwal konser bulan ini', 'sayang, harga emas hari ini berapa?', 'cariin di google dong soal itu', 'ada apa di Jakarta minggu ini?'])
    assert.equal(perlu(t), true, t);
});
test('lanjutan dan protes tetap mencari', () => {
  assert.equal(perlu('kurs dolar hari ini berapa?', 'yang euro?'), true);
  assert.equal(perlu('siapa juara liga 1 sekarang?', { role: 'assistant', content: 'aku belum tahu' }, 'cari dong'), true);
});
