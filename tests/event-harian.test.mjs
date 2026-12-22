import test from 'node:test';
import assert from 'node:assert/strict';
import { eventHarian, buatBaris, slug } from '../worker/event-harian.js';

Date.now = () => Date.parse('2026-12-22T01:30:00Z');
const html = (t, b) => `<html><head><title>${t}</title><meta property="og:image" content="https://cdn.example.com/p.jpg"></head><body>${b}</body></html>`;
const PAGES = { 'https://a.example.com/rock': html('Bandung Rock Festival 2026', 'Bandung Rock Festival 2026 digelar 26-27 Desember 2026 di Lapangan Gasibu, Bandung. Tiket mulai Rp 175.000. Diselenggarakan oleh Rockindo. Line-up: Seringai, Burgerkill.') };
const desc = 'Festival musik rock terbesar di Bandung kembali hadir dengan deretan band cadas pilihan. Datang bersama teman dan rasakan energi panggung yang membakar semangat sepanjang malam.';
const llm = async () => JSON.stringify({ events: [{ s: 1, title: 'Bandung Rock Festival 2026', category: 'festival', city: 'Bandung', start: '2026-12-26', end: '2026-12-27', venue: 'Lapangan Gasibu', price: 'Mulai Rp175rb', organizer: 'Rockindo', genre: '', lineup: 'Seringai, Burgerkill', description: desc, ticket_url: '' }] });
const search = async () => ({ ok: true, results: Object.keys(PAGES).map((u) => ({ title: 't', url: u, snippet: 's' })) });
const page = async (u) => (PAGES[u] ? { url: u, type: 'text/html', buf: new TextEncoder().encode(PAGES[u]) } : null);
const ambilGambar = async () => ({ type: 'image/jpeg', buf: new Uint8Array(3000) });
const env = { SUPABASE_SERVICE_KEY: 'sb_secret_x' };

function dbTiruan({ events = [], claim = true, insertStatus = 201 } = {}) {
  const log = { inserts: [], uploads: [], patches: [], dea: [] };
  const fn = async (url, init = {}) => {
    const ok = (b) => ({ ok: true, status: 200, text: async () => JSON.stringify(b) });
    if (url.includes('/storage/v1/object/posters/')) { log.uploads.push(url); return { ok: true, status: 200, text: async () => '{}' }; }
    const p = url.split('/rest/v1/')[1];
    if (p === 'rpc/event_harian_claim') return ok(claim);
    if (p.startsWith('rpc/dea_belajar_hitung')) return ok({ blokir: [], andalan: [] });
    if (p.startsWith('cities?')) return ok([{ id: 1, name: 'Bandung' }]);
    if (p.startsWith('events?')) return ok(events);
    if (p === 'events') { log.inserts.push(JSON.parse(init.body)); return { ok: insertStatus < 300, status: insertStatus, text: async () => (insertStatus < 300 ? '' : '{"code":"23505"}') }; }
    if (p === 'dea_log') { log.dea.push(JSON.parse(init.body)); return { ok: true, status: 201, text: async () => '' }; }
    if (p.startsWith('event_auto_harian?')) { log.patches.push(JSON.parse(init.body)); return ok(null); }
    throw new Error('tak terduga: ' + p);
  };
  return { fn, log };
}
const deps = (fn) => ({ fetch: fn, llm, search, page, media: async () => [], ambilGambar });

test('tanpa kunci layanan: tidak berjalan', async () => { assert.equal(await eventHarian({}, {}), null); });

test('EVENT_HARIAN=off: tidak berjalan', async () => { assert.equal(await eventHarian({ ...env, EVENT_HARIAN: 'off' }, {}), null); });

test('hari ini sudah dikerjakan (klaim ditolak): tidak mencari dan tidak menulis', async () => {
  const d = dbTiruan({ claim: false });
  const r = await eventHarian(env, deps(d.fn));
  assert.equal(r.lewat, true);
  assert.equal(d.log.inserts.length, 0);
});

test('event baru lengkap: poster diunggah, disimpan TERBIT, dicatat done + dea_log', async () => {
  const d = dbTiruan();
  const r = await eventHarian(env, deps(d.fn));
  assert.equal(r.dibuat.length, 1);
  assert.equal(d.log.uploads.length, 1);
  assert.equal(d.log.inserts[0].status, 'published');
  assert.match(d.log.inserts[0].poster_url, /\/storage\/v1\/object\/public\/posters\//);
  assert.equal(d.log.inserts[0].slug, 'bandung-rock-festival-2026-bandung-2026-12-26');
  assert.equal(d.log.patches[0].status, 'done');
  assert.equal(d.log.dea[0].aksi, 'event_harian');
  assert.equal(d.log.dea[0].status, 'ok');
});

test('EVENT_HARIAN_DRAFT=1: semua disimpan sebagai draft', async () => {
  const d = dbTiruan();
  await eventHarian({ ...env, EVENT_HARIAN_DRAFT: '1' }, deps(d.fn));
  assert.equal(d.log.inserts[0].status, 'draft');
});

test('poster gagal diunduh: tetap disimpan, tetapi DRAFT', async () => {
  const d = dbTiruan();
  await eventHarian(env, { ...deps(d.fn), ambilGambar: async () => null });
  assert.equal(d.log.inserts[0].status, 'draft');
  assert.equal(d.log.inserts[0].poster_url, null);
});

test('TANPA DUPLIKAT: event yang sudah ada di database tidak disimpan lagi', async () => {
  const d = dbTiruan({ events: [{ id: 'x', title: 'Bandung Rock Festival 2026', city_id: 1, event_date: '2026-12-26', end_date: '2026-12-27', status: 'published' }] });
  const r = await eventHarian(env, deps(d.fn));
  assert.equal(d.log.inserts.length, 0);
  assert.equal(r.dibuat.length, 0);
  assert.equal(d.log.patches[0].status, 'done');
});

test('TANPA DUPLIKAT: judul sedikit beda di kota & tanggal yang sama tetap dikenali', async () => {
  const d = dbTiruan({ events: [{ id: 'x', title: 'Bandung Rock Fest', city_id: 1, event_date: '2026-12-26', end_date: null, status: 'draft' }] });
  await eventHarian(env, deps(d.fn));
  assert.equal(d.log.inserts.length, 0);
});

test('TANPA DUPLIKAT: indeks unik database menolak (409) = dilewati, bukan galat', async () => {
  const d = dbTiruan({ insertStatus: 409 });
  const r = await eventHarian(env, deps(d.fn));
  assert.equal(r.dibuat.length, 0);
  assert.equal(r.gagal.length, 0);
  assert.match(r.dilewati.at(-1).alasan, /indeks unik/);
  assert.equal(d.log.patches[0].status, 'done');
});

test('pencarian internet mati: dicatat failed (boleh diulang), tidak menulis event', async () => {
  const d = dbTiruan();
  const r = await eventHarian(env, { ...deps(d.fn), search: async () => ({ ok: false, results: [] }) });
  assert.equal(r.ok, false);
  assert.equal(d.log.patches[0].status, 'failed');
  assert.equal(d.log.inserts.length, 0);
});

test('buatBaris: organizer dipotong 80 karakter; pameran tanpa line-up; tanpa organizer/poster = draft', () => {
  const ev = { title: 'X Expo', city: 'Medan', city_id: '2', category: 'pameran', event_date: '2026-12-30', organizer: 'o'.repeat(120), lineup: 'a', genre: 'b', status: 'published' };
  const b = buatBaris(ev, 'https://p/x.jpg');
  assert.equal(b.organizer.length, 80); assert.equal(b.lineup, null); assert.equal(b.genre, null); assert.equal(b.city_id, 2); assert.equal(b.status, 'published');
  assert.equal(buatBaris(ev, '').status, 'draft');
  assert.equal(buatBaris({ ...ev, organizer: '' }, 'https://p/x.jpg').status, 'draft');
  assert.equal(slug('Jazz  Night!', '2026-12-01'), 'jazz-night-2026-12-01');
});
