import test from 'node:test';
import assert from 'node:assert/strict';
import { tanyaKarya, queryKarya, judulDariBalasan } from '../worker/fakta.js';
import { needsInternet } from '../worker/worker.js';

const u = (content) => ({ role: 'user', content });
const d = (content) => ({ role: 'assistant', content });

test('kasus screenshot: tanya makna lagu memicu pencarian', () => {
  const h = [u('km paham dan tau makna lagu itu ga?')];
  assert.ok(tanyaKarya(h));
  assert.ok(needsInternet(h, '', '', {}));
});

test('obrolan biasa soal lagu tidak dicari', () => {
  for (const p of ['aku lagi dengerin lagu nih', 'rekomendasiin lagu santai dong', 'halo dea']) assert.ok(!tanyaKarya([u(p)]), p);
});

test('mode aman dan krisis tetap tanpa internet', () => {
  assert.ok(!needsInternet([u('tau makna lagu ini?')], '', '', { minor: true }));
  assert.ok(!needsInternet([u('tau makna lagu ini?')], '', '', { crisis: 'high' }));
});

test('teguran salah dicari ulang dengan judul sebelumnya', () => {
  const h = [u('makna lagu Expensive Rence apa?'), d('tentang ngejar orang berharga'), u('salah itu')];
  assert.ok(tanyaKarya(h));
  assert.match(queryKarya(h), /Expensive Rence/);
});

test('judul dari foto', () => {
  assert.equal(judulDariBalasan('Expensive - Rence, Noah Cyrus'), 'Expensive - Rence, Noah Cyrus');
  assert.equal(judulDariBalasan('TIDAK'), '');
});
