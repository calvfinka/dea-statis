/* Ujung ke ujung: Worker ASLI + Supabase tiruan di memori (RLS ditiru: token hanya melihat barisnya) + model tiruan. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker from '../worker/worker.js';
import { onRequestPost } from '../functions/interactions.js';

const ID = { A: '11111111-1111-4111-8111-111111111111', B: '22222222-2222-4222-8222-222222222222' };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (sub) => b64({ alg: 'HS256' }) + '.' + b64({ sub, exp: 2e10 }) + '.tanda-tangan-tiruan';
const TOK = { A: jwt(ID.A), B: jwt(ID.B) };
const UID = { [TOK.A]: ID.A, [TOK.B]: ID.B };
let db = [], calls = [], prompts = [], down = false, ip = 0;
const ok = (b) => new Response(JSON.stringify(b), { headers: { 'Content-Type': 'application/json' } });
globalThis.fetch = async (input, o = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url || input);
  const method = o.method || 'GET', token = String(o.headers?.Authorization || '').slice(7), me = UID[token];
  calls.push({ method, path: url.pathname, body: String(o.body || '') });
  if (url.pathname === '/auth/v1/user') return me ? ok({ id: me }) : new Response('', { status: 401 });
  if (url.pathname === '/rest/v1/user_memory') {
    if (down) return new Response('', { status: 500 });
    const q = url.searchParams, mine = (r) => r.user_id === me && (!q.get('user_id') || q.get('user_id') === 'eq.' + r.user_id);
    const f = q.get('memory_key') || '', keys = (f.match(/\((.*)\)/)?.[1] || '').split(',');
    const hit = (r) => mine(r) && (!f || (f.startsWith('not.') ? !keys.includes(r.memory_key) : keys.includes(r.memory_key)));
    if (method === 'GET') return ok(db.filter(mine));
    if (method === 'DELETE') { db = db.filter((r) => !hit(r)); return new Response(null, { status: 204 }); }
    for (const row of JSON.parse(o.body)) {
      if (row.user_id !== me) return new Response('', { status: 403 });
      db = db.filter((r) => !(r.user_id === me && r.memory_key === row.memory_key)).concat(row);
    }
    return new Response(null, { status: 201 });
  }
  if (/groq|generativelanguage|x\.ai/.test(url.host)) {
    const b = JSON.parse(o.body);
    prompts.push(b.messages?.[0]?.content || JSON.stringify(b));
    return ok({ choices: [{ message: { content: 'oke sip' }, finish_reason: 'stop' }] });
  }
  return ok([]);
};
/* Satu "obrolan baru" = riwayat berisi pesan itu saja. */
async function chat(who, text) {
  const waits = [], n = ++ip;
  prompts = [];
  const headers = { 'Content-Type': 'application/json', Origin: 'https://ai.gowithdme.com', 'CF-Connecting-IP': '10.0.' + (n >> 8) + '.' + (n & 255) };
  if (who) headers.Authorization = 'Bearer ' + TOK[who];
  const r = await worker.fetch(new Request('https://x/', { method: 'POST', headers, body: JSON.stringify({ mode: 'ngobrol', history: [{ role: 'user', content: text }], stream: false, web: false }) }),
    { GROQ_API_KEY: 'k', BURST_USER: '1000', QUOTA_USER: '1000', BURST_GUEST: '1000', QUOTA_GUEST: '1000' }, { waitUntil: (p) => waits.push(p) });
  assert.equal(r.status, 200);
  await r.text(); await Promise.all(waits);
  return prompts.at(-1);
}
const block = (p) => p.split('[MEMORI PENGGUNA INI')[1]?.split('\n[')[0] || '';
const rows = (who) => Object.fromEntries(db.filter((r) => r.user_id === UID[TOK[who]]).map((r) => [r.memory_key, r.memory_value]));
const reset = () => { db = []; calls = []; down = false; };
const put = (who, o) => { for (const [k, v] of Object.entries(o)) db.push({ user_id: UID[TOK[who]], memory_key: k, memory_value: v }); };

test('obrolan baru ingat preferensi lama, dipakai natural', async () => {
  reset();
  await chat('A', 'aku suka lagu Nadin Amizah');
  const p = await chat('A', 'rekomendasi lagu dong');
  assert.match(block(p), /Selera lagu: Nadin Amizah/);
  assert.match(block(p), /jangan bilang "berdasarkan data".*menyebut login, database, atau memori/);
});
test('pengguna lain tidak ketukar, tidak bisa melihat atau menghapus', async () => {
  reset(); put('A', { lagu: 'Hindia', kota: 'Bandung' });
  const p = await chat('B', 'kamu inget aku gak? lagu sama kota aku apa');
  assert.doesNotMatch(p, /Hindia|Kota: Bandung/);
  await chat('B', 'hapus semua ingatan');
  assert.equal(rows('A').lagu, 'Hindia'); assert.equal(rows('A').kota, 'Bandung');
  await chat(null, 'hapus semua ingatan');
  assert.equal(rows('A').lagu, 'Hindia');
});
test('hapus satu lewat chat: tidak muncul lagi', async () => {
  reset(); put('A', { lagu: 'Hindia', kota: 'Bandung', suka: 'kopi; teh' });
  await chat('A', 'lupain kotaku');
  await chat('A', 'lupain kopi');
  assert.equal(rows('A').kota, undefined); assert.equal(rows('A').suka, 'teh');
  const p = block(await chat('A', 'kamu inget apa soal aku'));
  assert.doesNotMatch(p, /Bandung|kopi/); assert.match(p, /Hindia/);
});
test('hapus semua: hilang, kecuali mode aman dan pilihan matikan ingatan', async () => {
  for (const t of ['hapus semua ingatan', 'hapus ingatanku', 'lupain semua tentang aku', 'hapus semua ingatanmu soal aku ya', 'lupakan semuanya']) {
    reset(); put('A', { lagu: 'Hindia', kota: 'Bandung', mode_aman: '1', ingatan_mati: '1' });
    await chat('A', t);
    assert.deepEqual(rows('A'), { mode_aman: '1', ingatan_mati: '1' }, t);
  }
});
test('curhat berisi "lupain ... semuanya" tidak menghapus apa pun', async () => {
  for (const t of ['aku susah lupain dia, semuanya keinget terus', 'gimana cara lupain semua masalah', 'aku pengen lupain semua kenangan itu']) {
    reset(); put('A', { lagu: 'Hindia', kota: 'Bandung' });
    await chat('A', t);
    assert.equal(rows('A').lagu, 'Hindia', t); assert.equal(rows('A').kota, 'Bandung', t);
  }
});
test('hapus gagal: Dea bilang gagal', async () => {
  reset(); down = true;
  assert.match(await chat('A', 'hapus semua ingatan'), /PERMINTAAN LUPA GAGAL/);
});
test('sayang/beb tidak diingat antar obrolan dan bukan nama', async () => {
  reset();
  for (const t of ['panggil aku sayang ya', 'namaku beb', 'aku suka dipanggil sayang', 'nanti aku mau ketemu kamu sayang']) await chat('A', t);
  assert.doesNotMatch(JSON.stringify(Object.entries(rows('A'))), /sayang|beb\b/i);
});
const SENSITIF = ['aku biasa ke psikiater', 'besok aku ke psikolog', 'aku sering panic attack', 'aku biasanya minum obat bipolar', 'aku suka sesama jenis',
  'aku selalu ke gereja tiap minggu', 'aku biasa sholat tahajud', 'aku suka banget prabowo', 'aku sering kepikiran pengen mati', 'aku biasa self harm',
  'aku sering muntahin makanan', 'besok aku cuci darah', 'aku biasa nyabu', 'aku suka mabuk', 'besok aku ke pengadilan', 'aku suka password rahasia123', 'besok aku bayar cicilan'];
test('hal sensitif tidak tersimpan', async () => {
  reset();
  for (const t of SENSITIF) await chat('A', t);
  for (const k of ['suka', 'tidak_suka', 'kebiasaan', 'rencana', 'lagu']) assert.equal(rows('A')[k], undefined, k);
});
test('baris sensitif lama tidak dimunculkan lagi', async () => {
  reset(); put('A', { kebiasaan: 'ke psikiater; jogging', rencana: 'besok aku cuci darah (disebut 2026-12-23)' });
  const p = block(await chat('A', 'kamu inget apa soal aku'));
  assert.doesNotMatch(p, /psikiater|cuci darah/); assert.match(p, /jogging/);
});
test('mode aman terbawa; database gagal dibaca = tidak centil', async () => {
  reset();
  await chat('A', 'aku kelas 9 kak');
  assert.equal(rows('A').mode_aman, '1');
  const p = await chat('A', 'gombalin aku dong sayang');
  assert.match(p, /\[MODE AMAN, mengalahkan/); assert.doesNotMatch(p, /boleh manja kayak pacar/);
  down = true;
  const q = await chat('B', 'pagi beb, gombalin dong');
  assert.match(q, /\[MODE AMAN SEMENTARA/); assert.doesNotMatch(q, /boleh manja kayak pacar/);
});
test('matikan ingatan: tidak simpan, tidak pakai; gagal = bilang gagal', async () => {
  reset(); put('A', { lagu: 'Hindia' });
  await chat('A', 'matikan ingatan');
  assert.equal(rows('A').ingatan_mati, '1');
  calls = [];
  const p = await chat('A', 'aku suka kopi, rekomendasi lagu dong');
  assert.doesNotMatch(p, /Hindia/);
  assert.ok(!calls.some((c) => c.path.endsWith('user_memory') && c.method !== 'GET'));
  down = true;
  assert.match(await chat('A', 'matikan ingatan'), /gagal dimatikan/);
});
test('kota hanya dari cerita soal dirinya', async () => {
  reset();
  for (const t of ['konser di Bandung kapan?', 'temanku tinggal di Medan', 'kalau aku tinggal di Bali enak kali']) await chat('A', t);
  assert.equal(rows('A').kota, undefined);
  await chat('A', 'aku tinggal di Bandung');
  assert.equal(rows('A').kota, 'Bandung');
});
test('panel: hapus satu dan semua hanya milik sendiri', async () => {
  const src = fs.readFileSync(new URL('../js/auth.js', import.meta.url), 'utf8');
  const code = src.slice(src.indexOf('A.ingatan = {'), src.indexOf('A.cloud = {'));
  reset(); put('A', { lagu: 'Hindia', kota: 'Bandung', mode_aman: '1', ingatan_mati: '1' }); put('B', { lagu: 'Nadin' });
  const me = UID[TOK.A];
  const sb = { from: () => {
    let del = false; const fs_ = [(r) => r.user_id === me]; // RLS
    const q = {
      select: () => q, delete: () => { del = true; return q; },
      eq: (c, v) => { fs_.push((r) => r[c] === v); return q; }, in: (c, v) => { fs_.push((r) => v.includes(r[c])); return q; },
      not: (c, _, v) => { fs_.push((r) => !v.slice(1, -1).split(',').includes(r[c])); return q; },
      then: (f) => { const hit = db.filter((r) => fs_.every((x) => x(r))); if (del) db = db.filter((r) => !hit.includes(r)); return Promise.resolve({ data: hit }).then(f); },
    };
    return q;
  } };
  const A = { user: { id: me } };
  new Function('A', 'authed', code)(A, () => Promise.resolve(sb));
  await A.ingatan.hapus(['kota']);
  assert.equal(rows('A').kota, undefined); assert.equal(rows('A').lagu, 'Hindia');
  await A.ingatan.hapus(null);
  assert.deepEqual(rows('A'), { mode_aman: '1', ingatan_mati: '1' });
  assert.equal(rows('B').lagu, 'Nadin');
});

const kp = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
const PUB = Buffer.from(await crypto.subtle.exportKey('raw', kp.publicKey)).toString('hex');
async function slash(path, q) {
  const body = JSON.stringify({ type: 2, application_id: '1', token: 't', member: { user: { id: '42' } }, data: { name: 'dea', options: [{ type: 3, name: 'pertanyaan', value: q }] } });
  const ts = String(Math.floor(Date.now() / 1000));
  const sig = Buffer.from(await crypto.subtle.sign({ name: 'Ed25519' }, kp.privateKey, new TextEncoder().encode(ts + body))).toString('hex');
  return new Request('https://x' + path, { method: 'POST', body, headers: { 'X-Signature-Ed25519': sig, 'X-Signature-Timestamp': ts } });
}
test('Discord (dua jalur): tanpa ingatan akun, tanpa simpan tanya-jawab, tanpa riwayat lama', async () => {
  for (const jalur of ['worker', 'pages']) {
    reset(); put('A', { lagu: 'Hindia' });
    for (const q of ['RAHASIA-LAMA aku suka kopi', 'tadi aku bilang apa']) {
      const waits = [], ctx = { waitUntil: (p) => waits.push(p) };
      calls = []; prompts = [];
      const env = { DISCORD_PUBLIC_KEY: PUB, GROQ_API_KEY: 'k', GEMINI_API_KEY: jalur === 'pages' ? 'k' : undefined };
      if (jalur === 'worker') await worker.fetch(await slash('/discord', q), env, ctx);
      else await onRequestPost({ request: await slash('/interactions', q), env, waitUntil: ctx.waitUntil });
      for (let i = 0; i < waits.length; i++) await waits[i];
      assert.ok(prompts.length, jalur);
      assert.ok(!calls.some((c) => /user_memory|dea_memory|ai_chat/.test(c.path)), jalur);
      if (q.startsWith('tadi')) assert.doesNotMatch(prompts.join(''), /RAHASIA-LAMA|Hindia/, jalur);
    }
    assert.equal(db.length, 1, jalur);
  }
});
