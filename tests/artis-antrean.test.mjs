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

import { galatDari, jejaki } from '../worker/artis-antrean.js';
function dbStub(extra = {}) {
  const log = [];
  const f = async (url, init = {}) => {
    const p = url.split('/rest/v1/')[1]; let body = [];
    if (p === 'rpc/artist_draft_claim') body = [{ id: 'q1', nama: 'Hindia' }];
    else if (p === 'rpc/artist_draft_submit') body = 'antre';
    else if (init.method === 'PATCH') { log.push(JSON.parse(init.body)); body = null; }
    else if (p.startsWith('artist_draft_queue?status=eq.failed')) body = extra.gagalTerakhir || [];
    else if (p.startsWith('artist_draft_queue')) body = [{ artist_id: 'a' }];
    else if (p.startsWith('artists?')) body = [{ name: 'Hindia', nama_panggung: 'Hindia' }];
    return { ok: true, text: async () => (body === null ? '' : JSON.stringify(body)) };
  };
  return { f, log };
}
test('kuota pencarian habis: gagal dengan kode kuota, saran jelas, jejak tercatat', async () => {
  const { f, log } = dbStub();
  const search = async () => ({ ok: false, reason: 'http', status: 429, provider: 'tavily' });
  const r = await prosesAntrean({ SUPABASE_SERVICE_KEY: 'sb_secret_x' }, { fetch: f, search, wiki: async () => [], mb: async () => ({ sources: [], links: [] }), llm: async () => '{}', jeda: 0 });
  assert.equal(r, null);
  const akhir = log.at(-1);
  assert.equal(akhir.status, 'failed');
  assert.equal(akhir.rincian.galat.kode, 'kuota');
  assert.match(akhir.rincian.galat.saran, /Coba lagi/);
  assert.equal(akhir.rincian.cari.length, 6);
  assert.equal(akhir.rincian.cari[0].galat.status, 429);
  assert.equal(akhir.tahap, null);
});
test('antrean dijeda saat galat terakhir kuota; tidak mengambil artis', async () => {
  const { f, log } = dbStub({ gagalTerakhir: [{ rincian: { galat: { kode: 'kuota' } } }] });
  assert.equal(await prosesAntrean({ SUPABASE_SERVICE_KEY: 'sb_secret_x' }, { fetch: f, build: async () => assert.fail('tidak boleh jalan') }), null);
  assert.equal(log.length, 0);
});
test('galat sementara dicoba ulang sekali; model gagal dicoba ulang; hitung percobaan', async () => {
  let n = 0;
  const { deps, t } = (() => { const r = jejaki({}, { search: async () => (++n === 1 ? { ok: false, reason: 'http', status: 503 } : { ok: true, results: [{ url: 'x' }], provider: 'tavily' }), llm: (() => { let k = 0; return async () => { if (++k === 1) throw new Error('boom'); return 'ok'; }; })() }, async () => ({}), async () => {}, 0); return { deps: r.deps, t: r.t }; })();
  const s = await deps.search('q', {}, {});
  assert.equal(s.ok, true); assert.equal(n, 2); assert.equal(t.cari[0].n, 1);
  assert.equal(await deps.llm('s', 'u', {}), 'ok'); assert.equal(t.model.percobaan, 2);
  assert.equal(galatDari(new Error('db 500 x')).kode, 'database');
});
