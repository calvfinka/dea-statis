import test from 'node:test';
import assert from 'node:assert/strict';
import { bacaSituasi, situasiNote } from '../worker/situasi.js';

const h = (...p) => p.flatMap((content) => [{ role: 'user', content }, { role: 'assistant', content: 'ok' }]).slice(0, -1);
const keys = (...p) => bacaSituasi(h(...p)).map((x) => x.key).sort();

test('menangkap situasi dari bahasa santai', () => {
  assert.deepEqual(keys('baru pulang kerja nih, capek bgt'), ['capek', 'pulang']);
  assert.deepEqual(keys('lg nunggu gajian'), ['dompet']);
  assert.deepEqual(keys('aku lagi galau'), ['galau']);
  assert.deepEqual(keys('yeay aku keterima kerja!'), ['senang']);
  assert.deepEqual(keys('aku diputusin pacar'), ['galau']);
});

test('bukan keadaan pengguna: orang lain, tanya ke Dea, pertanyaan umum, negasi', () => {
  for (const p of ['temenku lagi galau', 'kamu capek gak?', 'kenapa orang bisa galau padahal hidupnya enak?', 'aku gak capek kok', 'halo dea']) assert.deepEqual(keys(p), [], p);
});

test('terbawa ke pesan lanjutan, cerita terbaru menang', () => {
  assert.deepEqual(bacaSituasi(h('aku capek', 'enaknya makan apa?')), [{ key: 'capek', baru: false }]);
  assert.deepEqual(keys('belum gajian nih', 'akhirnya udah gajian!'), ['senang']);
  assert.deepEqual(keys('aku sedih', 'eh yeay aku lolos'), ['senang']);
  assert.deepEqual(keys('aku capek', 'udah gak capek'), []);
});

test('catatan kosong bila tidak ada situasi', () => {
  assert.equal(situasiNote(h('berapa 2+2?')), '');
  assert.match(situasiNote(h('tanggal tua nih')), /gratis atau murah/);
});
