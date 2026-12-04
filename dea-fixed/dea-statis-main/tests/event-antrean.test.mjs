import test from 'node:test';
import assert from 'node:assert/strict';
import { prosesAntreanEvent, eventAntreanJalan } from '../worker/event-antrean.js';

const TEKS = 'Bandung Night Market 12 Desember 2026 Lapangan Gasibu Bandung HTM Rp 25.000 Penyelenggara Komunitas Kota Hits Live music Hindia';
const evt = { id: 'e1', title: 'Bandung Night Market', city: 'Bandung', category: 'festival', event_date: '2026-12-12', end_date: null, organizer: '', price_label: 'Info menyusul', lineup: '', genre: '', description: 'pendek', ticket_url: '', source_ig: '' };
const env = { SUPABASE_SERVICE_KEY: 'sb_secret_x', LENGKAPI_PER_JALAN: '3' };
const sumber = async () => ({ ok: true, results: [{ title: 'Bandung Night Market 2026', url: 'https://contoh.id/bnm', snippet: TEKS }] });

function dbTiruan(jobs, log) {
  return async (url, init = {}) => {
    const p = url.split('/rest/v1/')[1]; let body = [];
    if (p === 'rpc/event_lengkapi_claim') body = jobs.length ? [{ job_id: 'j' + jobs.length, evt: jobs.shift() }] : [];
    else if (p === 'rpc/event_lengkapi_selesai') { log.push(JSON.parse(init.body)); body = 'done'; }
    else if (p.startsWith('rpc/dea_belajar_hitung')) body = { blokir: [], andalan: [] };
    else if (p.startsWith('events?')) { log.events_dibaca = true; body = []; }
    else if (init.method && init.method !== 'GET') throw new Error('tulis tak terduga: ' + p);
    return { ok: true, text: async () => JSON.stringify(body) };
  };
}

test('tanpa kunci layanan tidak berjalan', async () => {
  assert.equal(await prosesAntreanEvent({}, {}), null);
});
test('mengerjakan antrean: usulan disimpan lewat RPC selesai, Worker tidak menulis ke tabel events', async () => {
  const log = [];
  const deps = { fetch: dbTiruan([{ ...evt }, { ...evt, id: 'e2' }], log), search: sumber, page: async () => null, llm: async () => JSON.stringify({ s: 1, organizer: 'Komunitas Kota Hits', price: 'Rp 25.000' }) };
  const r = await prosesAntreanEvent(env, deps);
  assert.equal(r.length, 2);
  assert.equal(log.length, 2);
  assert.equal(log[0].p_status, 'done');
  assert.equal(log[0].p_hasil.fields.organizer.value, 'Komunitas Kota Hits');
  assert.equal(log[0].p_hasil.fields.price_label.value, 'Rp25.000');
  assert.match(log[0].p_pesan, /isian diusulkan/);
});
test('sumber tidak cocok: selesai dengan hasil kosong; pencarian mati: gagal dan minta diulang', async () => {
  const log = [];
  await prosesAntreanEvent(env, { fetch: dbTiruan([{ ...evt }], log), search: async () => ({ ok: true, results: [{ title: 'Lain', url: 'https://x.id/a', snippet: 'tidak relevan' }] }), page: async () => null, llm: async () => '{}' });
  assert.equal(log[0].p_status, 'done');
  assert.deepEqual(log[0].p_hasil.fields, {});
  const log2 = [];
  await prosesAntreanEvent(env, { fetch: dbTiruan([{ ...evt }], log2), search: async () => ({ ok: false, results: [] }), page: async () => null, llm: async () => '{}' });
  assert.equal(log2[0].p_status, 'failed');
  assert.equal(log2[0].p_ulang, true);
});
test('model mati: gagal dan diulang; galat tak terduga tidak melempar keluar', async () => {
  const log = [];
  const r = await prosesAntreanEvent(env, { fetch: dbTiruan([{ ...evt }], log), search: sumber, page: async () => null, llm: async () => { throw new Error('mati'); } });
  assert.equal(log[0].p_status, 'failed');
  assert.equal(log[0].p_ulang, true);
  assert.deepEqual(r, [null]);
});
test('batas per jalan dihormati', async () => {
  const log = [];
  const jobs = Array.from({ length: 9 }, (_, i) => ({ ...evt, id: 'e' + i }));
  await prosesAntreanEvent({ ...env, LENGKAPI_PER_JALAN: '2' }, { fetch: dbTiruan(jobs, log), search: sumber, page: async () => null, llm: async () => '{}' });
  assert.equal(log.length, 2);
  assert.equal(jobs.length, 7);
});
test('endpoint Jalankan sekarang: hanya dari panel admin dan hanya Pemilik; menjawab 202 lalu bekerja', async () => {
  const mk = (origin, method = 'POST') => new Request('https://x.test/event-antrean', { method, headers: origin ? { Origin: origin } : {} });
  assert.equal((await eventAntreanJalan(mk('https://evil.example'), env, null, {})).status, 403);
  const ok = 'https://admin.gowithdme.com';
  assert.equal((await eventAntreanJalan(mk(ok, 'GET'), env, null, { owner: async () => true })).status, 405);
  assert.equal((await eventAntreanJalan(mk(ok), env, null, { owner: async () => false })).status, 403);
  assert.equal((await eventAntreanJalan(mk(ok), {}, null, { owner: async () => true })).status, 503);
  let jalan = 0, tunggu = [];
  const r = await eventAntreanJalan(mk(ok), env, { waitUntil: (p) => tunggu.push(p) }, { owner: async () => true, proses: async () => { jalan++; } });
  assert.equal(r.status, 202);
  await Promise.all(tunggu);
  assert.equal(jalan, 1);
});
