import test from 'node:test';
import assert from 'node:assert/strict';
import { pilah, prosesAntrean } from '../worker/artis-antrean.js';

const W = 'https://id.wikipedia.org/wiki/Hindia';
const kosong = () => ({ id: 'a', name: 'Hindia', nama_panggung: 'Hindia', genre: null, bio_singkat: null, members: [], songs: [], alias: [], links: [], pending: [], edits: [] });
const j = { ok: true, ragu: false, kandidat: [{ platform: 'tiktok', url: 'https://www.tiktok.com/@akunlain' }], draft: [
  { field: 'label', nilai_baru: 'Sun Eater', bukti_link: W, alasan: 'Draf Dea dari pencarian internet.' },
  { field: 'bio_singkat', nilai_baru: 'Musisi.', bukti_link: W, alasan: 'Draf Dea dari pencarian internet. Biografi diringkas AI: WAJIB dibandingkan dengan sumber.' },
  { field: 'links', nilai_baru: JSON.stringify([{ platform: 'instagram', url: 'https://www.instagram.com/hindia/' }]), bukti_link: W, alasan: 'x' }] };

test('aman tayang, berperingatan dan tautan ragu masuk persetujuan', async () => {
  const out = await pilah(kosong(), j, 'Hindia', { fetch: async () => ({ ok: false }) });
  const t = out.filter((k) => k.tayang).map((k) => k.field), a = out.filter((k) => !k.tayang).map((k) => k.field);
  assert.deepEqual(t.sort(), ['label', 'links']);
  assert.deepEqual(a.sort(), ['bio_singkat', 'links']);
  assert.ok(!out.find((k) => k.tayang && k.field === 'links').nilai_baru.includes('akunlain'));
});
test('usulan publik yang menunggu tidak ditimpa; ragu = tidak mengirim apa pun', async () => {
  const a = Object.assign(kosong(), { pending: ['label', 'links'] });
  const out = await pilah(a, j, 'Hindia', {});
  assert.deepEqual(out.map((k) => k.field), ['bio_singkat']);
  assert.deepEqual(await pilah(kosong(), { ragu: true }, 'Hindia', {}), []);
});
test('alur antrean: klaim, kirim, tandai selesai; tanpa kunci tidak berjalan', async () => {
  assert.equal(await prosesAntrean({}, {}), null);
  const log = [];
  const f = async (url, init = {}) => {
    const p = url.split('/rest/v1/')[1]; let body = [];
    if (p === 'rpc/artist_draft_claim') body = [{ id: 'q1', nama: 'Hindia' }];
    else if (p === 'rpc/artist_draft_submit') { const b = JSON.parse(init.body); log.push(b.p_field); body = b.p_tayang ? 'tayang' : 'antre'; }
    else if (init.method === 'PATCH') { log.push(JSON.parse(init.body)); body = null; }
    else if (p.startsWith('artist_draft_queue')) body = [{ artist_id: 'a' }];
    else if (p.startsWith('artists?')) body = [{ name: 'Hindia', nama_panggung: 'Hindia' }];
    return { ok: true, text: async () => (body === null ? '' : JSON.stringify(body)) };
  };
  const r = await prosesAntrean({ SUPABASE_SERVICE_KEY: 'sb_secret_x' }, { fetch: f, build: async () => j });
  assert.match(r, /2 tayang, 2 menunggu/);
  assert.equal(log.at(-1).status, 'done');
});
