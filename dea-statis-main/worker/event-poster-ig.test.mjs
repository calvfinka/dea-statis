/* Uji pembacaan Instagram yang lebih tangguh + pendakian: node --test worker/event-poster-ig.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { bacaTautan, buildPoster, captionDariJson, gabungCaption, isianPendakian, systemPoster } from './event-poster.js';

const res = (body, type = 'text/html') => new Response(body, { status: 200, headers: { 'content-type': type } });
const kota = [{ id: 1, name: 'Bandung' }, { id: 2, name: 'Bogor' }];

test('parameter pelacak (?dmpr, ?igsh) dibuang sebelum membuka Instagram', async () => {
  const dibuka = [];
  const f = async (u) => { dibuka.push(u); return new Response('x', { status: 404 }); };
  await bacaTautan('https://www.instagram.com/p/DgKZupKBRma/?dmpr=Y3BhYTBzYzkwMHlu&igsh=abc', { fetch: f, mirrors: [] });
  assert.ok(dibuka.length && dibuka.every((u) => !/dmpr|igsh/.test(u)), dibuka.join(' '));
  assert.ok(dibuka.some((u) => u === 'https://www.instagram.com/p/DgKZupKBRma/embed/captioned/'), 'halaman embed dicoba');
});

test('halaman biasa + embed digabung: caption penuh dari embed, semua slide, tanpa caption ganda', async () => {
  const og = '<meta property="og:image" content="https://cdn.ig/a.jpg"><meta property="og:title" content="Kota Hits (@kotahits) on Instagram"><meta property="og:description" content="10 likes, 1 comments - kotahits on 1 Desember 2026: &quot;Night Market 12 Desember Gasibu Bandung&quot;">';
  const embed = '<img class="EmbeddedMediaImage" src="https://cdn.ig/a.jpg"><div class="Caption"><a class="CaptionUsername">kotahits</a> Night Market 12 Desember Gasibu Bandung. HTM Rp25.000. Line-up Hindia dan Perunggu<div class="CaptionComments"></div></div>"display_url":"https://cdn.ig/b.jpg"';
  const f = async (u) => (/embed/.test(u) ? res(embed) : res(og));
  const t = await bacaTautan('https://www.instagram.com/p/ABC12345/?dmpr=x', { fetch: f, mirrors: [] });
  assert.deepEqual(t.images, ['https://cdn.ig/a.jpg', 'https://cdn.ig/b.jpg']);
  assert.match(t.caption, /HTM Rp25\.000/); assert.match(t.caption, /Hindia/);
  assert.equal(t.handle, 'kotahits'); assert.deepEqual(t.dari, ['halaman', 'embed']);
  assert.equal(t.caption.match(/Night Market/g).length, 1, 'tidak ada caption ganda');
});

test('Instagram menolak Worker -> layanan pratinjau cadangan dipakai (bisa dimatikan)', async () => {
  const mirror = '<meta property="og:image" content="https://cdn.mirror/i.jpg"><meta property="og:description" content="Open trip Gunung Prau 20-21 Desember. Biaya Rp350.000 per orang. Kuota 15 peserta. WA 081234567890">';
  const dibuka = [];
  const f = async (u) => { dibuka.push(u); return /ddinstagram/.test(u) ? res(mirror) : new Response('no', { status: 429 }); };
  const t = await bacaTautan('https://www.instagram.com/p/ABC12345/', { fetch: f });
  assert.equal(t.image, 'https://cdn.mirror/i.jpg'); assert.deepEqual(t.dari, ['cadangan']); assert.match(t.caption, /Gunung Prau/);
  assert.equal(await bacaTautan('https://www.instagram.com/p/ABC12345/', { fetch: f, mirrors: [] }), null);
});

test('captionDariJson membaca caption dari data embed', () => {
  assert.equal(captionDariJson('{"edge_media_to_caption":{"edges":[{"node":{"text":"Halo\\nTiket Rp25.000"}}]}}'), 'Halo\nTiket Rp25.000');
  assert.equal(captionDariJson('tanpa data'), '');
  assert.equal(gabungCaption('Fest Bandung 12 Des', 'Fest Bandung 12 Des. HTM 25rb'), 'Fest Bandung 12 Des. HTM 25rb');
});

const TEKS = 'OPEN TRIP GUNUNG PRAU 3.142 MDPL 20-21 Desember 2026 Basecamp Patak Banteng Bogor Biaya Rp350.000 Kuota 15 peserta Level pemula 2 hari 1 malam Info WA 0812-3456-7890 oleh Pendaki Ceria';
const ev = { title: 'Open Trip Gunung Prau', category: 'naikgunung', city: 'Bogor', start: '2026-12-20', end: '2026-12-21', venue: 'Basecamp Patak Banteng', price: 'Rp350.000', organizer: 'Pendaki Ceria', lineup: 'Dikarang Model', genre: 'rock', description: 'Pendakian santai ke Gunung Prau bersama Pendaki Ceria dengan basecamp Patak Banteng dan biaya Rp350.000 per orang untuk 2 hari 1 malam.', ticket_url: '', mountain: 'Gunung Prau', altitude_mdpl: '3142', difficulty: 'Pemula', duration: '2 hari 1 malam', quota: '15', contact_wa: '081234567890' };
const base = (o = {}) => ({ today: '2026-12-01', cities: kota, existing: [], style: [], images: [{ mime: 'image/jpeg', data: '/9j/' + 'A'.repeat(200) }], ...o });

test('pendakian: kategori naikgunung + isian gunung terbukti di poster; lineup/genre dikosongkan', async () => {
  const r = await buildPoster(base(), {}, { vision: async () => JSON.stringify({ teks: TEKS, event: ev }) });
  assert.ok(r.ok, JSON.stringify(r));
  const e = r.event;
  assert.equal(e.category, 'naikgunung'); assert.equal(e.mountain, 'Gunung Prau'); assert.equal(e.altitude_mdpl, 3142);
  assert.equal(e.difficulty, 'pemula'); assert.equal(e.duration, '2 hari 1 malam'); assert.equal(e.quota, 15); assert.equal(e.contact_wa, '6281234567890');
  assert.equal(e.lineup, null); assert.equal(e.genre, null); assert.equal(e.status, 'draft');
  assert.deepEqual(r.baca.dari, ['unggahan']);
});

test('pendakian: angka/nomor/level yang tidak tertulis di poster dikosongkan', () => {
  const h = isianPendakian({ mountain: 'Gunung Prau', altitude_mdpl: '2565', difficulty: 'sulit', duration: '3 hari 2 malam', quota: '40', contact_wa: '089999999999' }, TEKS);
  assert.equal(h.isi.mountain, 'Gunung Prau');
  for (const k of ['altitude_mdpl', 'difficulty', 'duration', 'quota', 'contact_wa']) assert.equal(h.isi[k], null, k);
});

test('prompt mengenal pendakian dan kolom barunya', () => {
  const s = systemPoster('2026-12-01', { descMin: 100, descMax: 400 }, []);
  assert.match(s, /naikgunung/); assert.match(s, /altitude_mdpl/); assert.match(s, /contact_wa/);
});

test('hasil memuat info bacaan (jumlah gambar, panjang caption, sumber) untuk panel', async () => {
  const jpg = new Uint8Array(3000); jpg[0] = 0xff; jpg[1] = 0xd8;
  const r = await buildPoster(base({ images: [], link: 'https://www.instagram.com/p/ABC12345/?dmpr=1' }), {}, {
    link: async () => ({ image: 'https://cdn.ig/a.jpg', images: ['https://cdn.ig/a.jpg'], caption: TEKS, handle: 'pendakiceria', url: 'https://www.instagram.com/p/ABC12345/', dari: ['halaman', 'embed'] }),
    gambar: async () => ({ type: 'image/jpeg', buf: jpg }), vision: async () => JSON.stringify({ teks: TEKS, event: ev }) });
  assert.ok(r.ok); assert.equal(r.baca.gambar, 1); assert.ok(r.baca.caption > 100); assert.deepEqual(r.baca.dari, ['halaman', 'embed']); assert.equal(r.event.source_ig, 'pendakiceria');
});
