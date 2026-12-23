import test from 'node:test';
import assert from 'node:assert/strict';
import { bacaNada, nadaNote } from '../worker/nada.js';

const h = (...p) => p.flatMap((content) => [{ role: 'user', content }, { role: 'assistant', content: 'ok' }]).slice(0, -1);

test('nada mengikuti perasaan dan candaan', () => {
  const kasus = { 'aku sedih banget hari ini': 'sedih', 'capek bgt sumpah': 'lelah', 'kesel banget sama bos': 'marah', 'wkwkwk bisa aja kamu': 'bercanda', 'aku diputusin wkwk': 'campur', 'halo dea': '' };
  for (const [p, n] of Object.entries(kasus)) assert.equal(bacaNada(h(p)), n, p);
});

test('curhat terbawa ke pesan pendek, berhenti bila sudah baikan', () => {
  assert.equal(bacaNada(h('aku lagi sedih banget', 'iya gitu deh')), 'sedih');
  assert.equal(bacaNada(h('aku lagi sedih banget', 'udah mendingan kok')), '');
  assert.equal(bacaNada(h('aku sedih banget', 'udah lega sekarang', 'makan apa ya')), '');
});

test('krisis tidak diberi catatan nada', () => {
  assert.equal(nadaNote(h('aku ingin mengakhiri hidup wkwk')), '');
});
