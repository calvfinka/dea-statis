import test from 'node:test';
import assert from 'node:assert/strict';
import { waktuNote } from '../worker/waktu.js';

const u = (content) => [{ role: 'user', content }];
const at = (iso) => Date.parse(iso);

test('hari, jam, besok dalam WIB', () => {
  const n = waktuNote(at('2026-12-23T12:42:00Z'), u('halo'));
  assert.match(n, /Rabu, 23 Desember 2026, pukul 19\.42 WIB \(malam\), hari kerja/);
  assert.match(n, /Besok: Kamis, 24 Desember 2026/);
  assert.doesNotMatch(n, /JADWAL SHOLAT/);
});

test('ganti hari mengikuti WIB, bukan UTC; akhir pekan dan dini hari', () => {
  const n = waktuNote(at('2026-12-25T17:30:00Z'), u('belum tidur'));
  assert.match(n, /Sabtu, 26 Desember 2026, pukul 00\.30 WIB \(dini hari\), akhir pekan/);
  assert.match(n, /Lewat tengah malam/);
});

test('pergantian tahun', () => {
  assert.match(waktuNote(at('2026-12-31T05:00:00Z'), u('x')), /Besok: Jumat, 1 Januari 2027/);
});

test('jadwal sholat: diingatkan jujur, termasuk pertanyaan lanjutan', () => {
  const h = [...u('maghrib jam berapa?'), { role: 'assistant', content: 'x' }, ...u('kalau di Bandung?')];
  assert.match(waktuNote(at('2026-12-23T03:00:00Z'), h), /JADWAL SHOLAT/);
});
