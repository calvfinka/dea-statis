import test from 'node:test';
import assert from 'node:assert';
import { planUpdate, memoryLayer, deleteMemory, pickMemory } from '../worker/memory.js';
import { minorSignal } from '../worker/mind.js';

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

const muda = (t) => minorSignal([{ role: 'user', content: t }]);
test('mode aman: pernyataan umur/sekolah diri sendiri memicu', () => {
  for (const t of ['umurku 15', 'umur aku baru 17', 'aku 16 tahun', 'gue masih 15', 'aku SMA', 'aku masih SMP kak', 'saya siswa SMK', 'aku kelas 7', 'gue kelas 12 nih', 'aku sekolah di SMA 3', 'masih smp', 'kelas 9 kak'])
    assert.equal(muda(t), true, t);
});
test('mode aman: kata godaan, roleplay dewasa, dan cerita orang lain tidak memicu', () => {
  for (const t of ['nakal banget kamu', 'centil ih', 'sayang', 'godain aku dong', 'roleplay dewasa yuk', 'aku 25 tahun', 'aku kelas karyawan', 'adikku kelas 9', 'adik aku masih SMP', 'anak saya kelas 8', 'aku ngajar anak SMA', 'gue 5 tahun kerja di sini', 'aku 17 tahun lalu lahir', 'dulu aku SMA di Bandung', 'aku masih sekolah S2'])
    assert.equal(muda(t), false, t);
});
test('mode aman tidak tersimpan karena godaan', async () => {
  const { out, calls } = await run('sayang, kamu nakal dan centil', {});
  assert.doesNotMatch(out, /MODE AMAN/);
  assert.ok(!calls.some((c) => String(c.body).includes('mode_aman')));
});

test('sayang/beb tidak jadi nama atau ingatan', async () => {
  for (const t of ['panggil aku sayang ya', 'namaku beb', 'aku suka dipanggil sayang', 'aku suka kamu panggil aku beb']) assert.deepEqual(up(t).set, {}, t);
  assert.equal(up('aku suka lagu Sayang Sayang').set.lagu, 'Sayang Sayang');
  const { cleanNama } = await import('../worker/persona.js');
  for (const n of ['sayang', 'Beb', 'ayang']) assert.equal(cleanNama(n), '', n);
});
test('kota hanya dari cerita diri sendiri', () => {
  for (const t of ['aku tinggal di Bandung', 'gue asli bandung', 'aku dari Bandung nih', 'domisiliku di Bandung']) assert.equal(up(t).set.kota, 'Bandung', t);
  for (const t of ['konser di Bandung kapan?', 'temanku tinggal di Bandung', 'kalau aku tinggal di Bandung enak kali', 'aku dari Bandung ke Jakarta', 'aku dari tadi nunggu']) assert.equal(up(t).set.kota, undefined, t);
});
test('matikan ingatan jujur bila database menolak', async () => {
  const real = globalThis.fetch; globalThis.fetch = async () => new Response('', { status: 400 });
  const out = await memoryLayer({ env: {}, request: new Request('https://x', { headers: { Authorization: 'Bearer ' + 'a'.repeat(30) } }), ident: { kind: 'user', id: 'u:abc' }, history: [{ role: 'user', content: 'matikan ingatan' }], memP: Promise.resolve({}), today: D });
  globalThis.fetch = real;
  assert.match(out, /gagal dimatikan/);
});
test('jenis ingatan di kode sama dengan di database', async () => {
  const { KEYS } = await import('../worker/memory.js');
  const sql = (await import('node:fs')).readFileSync(new URL('../supabase/memory.sql', import.meta.url), 'utf8');
  assert.deepEqual([...sql.split('memory_key in')[1].matchAll(/'(\w+)'/g)].map((m) => m[1]).sort(), [...KEYS].sort());
});
test('slash command lama tidak menyimpan atau membaca tanya-jawab', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../functions/interactions.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /dea_memory|SUPABASE/);
});

test('ringkasan: rencana basi tidak ikut, data aslinya utuh', () => {
  const mem = { rencana: 'besok aku ujian (disebut 2026-10-01); tahun depan aku wisuda (disebut 2026-10-01)' };
  assert.equal(pickMemory(mem, 'rencana aku apa', D).rencana, 'tahun depan aku wisuda (disebut 2026-10-01)');
  assert.match(mem.rencana, /ujian/);
  assert.equal(pickMemory({ rencana: 'besok aku ujian (disebut 2026-10-01)' }, 'rencana aku apa', D).rencana, undefined);
});
test('ringkasan: gaya ngobrol berubah pelan, bukan tiap pesan', async () => {
  const real = globalThis.fetch;
  const run8 = async (n) => {
    const bodies = [], waits = [];
    globalThis.fetch = async (u, o = {}) => { bodies.push(String(o.body || '')); return new Response('[]'); };
    await memoryLayer({ env: {}, request: new Request('https://x', { headers: { Authorization: 'Bearer ' + 'a'.repeat(30) } }), ident: { kind: 'user', id: 'u:abc' }, history: Array.from({ length: n }, () => ({ role: 'user', content: 'ok sip' })), memP: Promise.resolve({ gaya_ngobrol: 'santai', terakhir_chat: D }), ctx: { waitUntil: (p) => waits.push(p) }, today: D });
    await Promise.all(waits);
    return bodies.join('');
  };
  assert.doesNotMatch(await run8(9), /gaya_ngobrol/);
  assert.match(await run8(8), /to_the_point/);
  globalThis.fetch = real;
});

test('obrolan baru: tidak ada kalimat robot, catatan kosong jujur', async () => {
  const isi = (await run('cafe dekat sini dong', { kota: 'Bandung' })).out;
  assert.doesNotMatch((await run('halo', { kota: 'Bandung' })).out, /belum kenal/);
  assert.match(isi, /Kota: Bandung/);
  assert.doesNotMatch(isi, /inget terus|sudah login/i);
  assert.match((await run('kamu kenal aku gak?', {})).out, /belum kenal/);
  assert.doesNotMatch((await run('kamu kenal aku gak?', { kota: 'Bandung' })).out, /belum kenal/);
});
test('database gagal dibaca: tidak mengaku ingat, tidak menulis', async () => {
  const { out, calls } = await run('kamu inget aku?', null);
  assert.match(out, /tidak bisa dibuka/); assert.doesNotMatch(out, /belum kenal/); assert.equal(calls.length, 0);
});
test('mode aman terbawa: tidak ada petunjuk godaan dewasa', async () => {
  const { plan } = await import('../worker/mind.js');
  const o = { mode: 'ngobrol', history: [{ role: 'user', content: 'gombalin aku dong' }], hasAtt: false, hasMedia: false, bigText: false, today: D };
  assert.match(plan(o).text, /boleh manja kayak pacar/);
  const aman = plan({ ...o, minor: true });
  assert.equal(aman.minor, true); assert.doesNotMatch(aman.text, /boleh manja kayak pacar/); assert.match(aman.text, /SINYAL USIA/);
});
test('tiap akun hanya membaca barisnya sendiri', async () => {
  const { loadMemory } = await import('../worker/memory.js');
  const real = globalThis.fetch, seen = [];
  globalThis.fetch = async (u, o) => { seen.push([String(u), o.headers.Authorization]); return new Response(JSON.stringify([{ memory_key: 'kota', memory_value: /user_id=eq\.aaa/.test(u) ? 'Bandung' : 'Medan' }])); };
  const [a, b] = await Promise.all([loadMemory({}, 'token-a', 'aaa'), loadMemory({}, 'token-b', 'bbb')]);
  globalThis.fetch = real;
  assert.deepEqual([a.kota, b.kota], ['Bandung', 'Medan']);
  assert.ok(seen.every(([u, h]) => u.includes('user_id=eq.' + h.slice(-1).repeat(3))));
});

test('mode aman tak diketahui: tanpa centil dan panggilan mesra', async () => {
  assert.match((await run('pagi beb', null)).out, /\[MODE AMAN SEMENTARA/);
  assert.doesNotMatch((await run('pagi beb', {})).out, /MODE AMAN/);
  const req = new Request('https://x', { headers: { Authorization: 'Bearer ' + 'a'.repeat(30) } });
  assert.match(await memoryLayer({ env: {}, request: req, ident: { kind: 'guest' }, history: [{ role: 'user', content: 'pagi beb' }], today: D }), /\[MODE AMAN SEMENTARA/);
});
