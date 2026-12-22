import test from 'node:test';
import assert from 'node:assert';
import { planUpdate, memoryLayer, deleteMemory, pickMemory } from '../worker/memory.js';

const D = '2026-12-22';
const up = (t, h = {}) => planUpdate(t, h, D);
async function run(msg, rows) {
  const calls = [], waits = [], real = globalThis.fetch;
  globalThis.fetch = async (url, o = {}) => { calls.push({ url: String(url), method: o.method || 'GET', body: o.body }); return new Response('[]'); };
  const out = await memoryLayer({ env: {}, request: new Request('https://x', { headers: { Authorization: 'Bearer ' + 'a'.repeat(30) } }), ident: { kind: 'user', id: 'u:abc' }, history: [{ role: 'user', content: msg }], memP: Promise.resolve(rows), ctx: { waitUntil: (p) => waits.push(p) }, today: D });
  await Promise.all(waits); globalThis.fetch = real;
  return { out, calls };
}
test('ingatan baru tersimpan', async () => {
  const { calls } = await run('aku suka lagu Nadin Amizah', {});
  assert.match(calls.find((c) => c.method === 'POST').body, /"lagu","memory_value":"Nadin Amizah"/);
});
test('ingatan lama diperbarui', () => {
  assert.equal(up('sekarang lagi dengerin Hindia', { lagu: 'Nadin' }).set.lagu, 'Hindia');
  const u = up('aku udah gak suka kopi', { suka: 'kopi' });
  assert.deepEqual([u.set.tidak_suka, u.drop], ['kopi', ['suka']]);
  assert.deepEqual(up('proyek web aku udah selesai', { proyek: 'toko' }).drop, ['proyek']);
  assert.deepEqual(up('proyek aku belum selesai', { proyek: 'toko' }).drop, []);
});
test('ingatan bisa dihapus, saklar mati tetap ada', async () => {
  const real = globalThis.fetch; let url;
  globalThis.fetch = async (u) => { url = u; return new Response(''); };
  await deleteMemory({}, 't', 'abc', null); globalThis.fetch = real;
  assert.match(url, /user_id=eq\.abc&memory_key=not\.in\.\(ingatan_mati,mode_aman\)/);
});
test('mode ingatan mati: tidak simpan, tidak pakai', async () => {
  const { out, calls } = await run('aku suka kopi', { ingatan_mati: '1', lagu: 'Hindia' });
  assert.equal(calls.length, 0); assert.doesNotMatch(out, /Hindia/);
});
test('data sensitif tidak tersimpan', () => {
  for (const t of ['aku suka password rahasia123', 'aku biasa pakai OTP 889900', 'besok aku bayar cicilan', 'nanti aku kirim NIK 3201011234567890', 'aku sering kambuh penyakit maag']) assert.deepEqual(up(t).set, {}, t);
});
test('hanya ingatan yang nyambung dikirim', () => {
  assert.deepEqual(Object.keys(pickMemory({ nama_panggilan: 'Kal', lagu: 'Hindia', proyek: 'toko' }, 'rekomendasi lagu dong')), ['nama_panggilan', 'lagu']);
});
test('atur lewat chat, tanpa tombol', async () => {
  assert.match((await run('matikan ingatan', {})).calls[0].body, /ingatan_mati/);
  assert.match((await run('lupain kopi', { suka: 'kopi; teh' })).calls[0].body, /"memory_value":"teh"/);
});
test('tanda di bawah umur: mode aman menetap', async () => {
  assert.match((await run('halo', { mode_aman: '1' })).out, /MODE AMAN/);
  assert.match((await run('umurku 15', {})).out, /MODE AMAN/);
});
