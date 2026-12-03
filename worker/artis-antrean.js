/* Antrean draf artis di latar belakang (cron). Satu artis per jalan. Aman -> tayang; ragu -> persetujuan admin.
   Penilaian "aman" memakai berkas yang SAMA dengan panel admin (admin-lib/, salinan dari repo admin: ubah keduanya bersama). */
import './admin-lib/draf-saring.js';
import './admin-lib/link-cek.js';
import './admin-lib/draf-artis.js';
import { buildDraft } from './artis.js';
import { sbAccess } from './guard.js';
import { ambilBelajarLayanan } from './belajar.js';

const A = () => globalThis.DrafArtis;
const SKALAR = 'name,nama_panggung,nama_asli,genre,kota_asal,label,tahun_aktif_mulai,tahun_aktif_selesai,bio_singkat';

export function client(env, f) {
  const { base } = sbAccess(env), key = env.SUPABASE_SERVICE_KEY;
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (/^eyJ/.test(key)) headers.Authorization = 'Bearer ' + key; // kunci lama (JWT)
  const call = async (path, init) => {
    const r = await f(base + '/rest/v1/' + path, Object.assign({ headers }, init));
    const t = await r.text();
    if (!r.ok) throw new Error('db ' + r.status + ' ' + t.slice(0, 160));
    return t ? JSON.parse(t) : null;
  };
  return { get: (p) => call(p), rpc: (n, a) => call('rpc/' + n, { method: 'POST', body: JSON.stringify(a) }), patch: (p, b) => call(p, { method: 'PATCH', body: JSON.stringify(b) }) };
}

async function muatArtis(db, queueId) {
  const [q] = await db.get('artist_draft_queue?id=eq.' + queueId + '&select=artist_id');
  const id = q.artist_id, by = 'artist_id=eq.' + id;
  const [[a], members, songs, alias, links, edits] = await Promise.all([
    db.get('artists?id=eq.' + id + '&select=' + SKALAR),
    db.get('artist_members?' + by + '&select=nama,peran,tahun_masuk,tahun_keluar,status'),
    db.get('artist_songs?' + by + '&select=urutan,judul&order=urutan'),
    db.get('artist_alias?' + by + '&select=nama_lain,keterangan'),
    db.get('artist_links?' + by + '&select=platform,url,is_primary'),
    db.get('artist_edits?' + by + '&select=field,nilai_baru,bukti_link,status&limit=500')
  ]);
  return Object.assign(a, { id, members, songs, alias, links, pending: edits.filter((e) => e.status === 'pending').map((e) => e.field), edits: edits.filter((e) => e.status !== 'pending') });
}

/* Pilah hasil Worker menjadi daftar kiriman { field, nilai_baru, alasan, bukti_link, tayang }. Yang tayang didahulukan. */
export async function pilah(artist, j, nama, deps) {
  if (j.ragu) return [];
  const D = A(), saring = globalThis.DrafSaring.saring(j.draft, artist, artist.edits, nama).tampil;
  const pecah = D.pecahTautan(saring, artist.links);
  const semua = pecah.concat(D.kartuKandidat(j.kandidat, artist.links, pecah));
  const cek = {};
  await Promise.all(semua.filter((d) => d.satu).map(async (d) => {
    const p = d.baru.platform, u = d.baru.url;
    const lokal = await globalThis.LinkCek.cekAsync(p, u, nama, deps.fetch);
    const server = deps.cek ? await deps.cek(p, u, nama).catch(() => null) : null;
    cek[u] = globalThis.LinkCek.gabung(p, lokal, server);
  }));
  const out = [], aman = [], ragu = [];
  for (const d of semua) {
    if (d.satu) {
      const c = cek[d.baru.url];
      if (c && c.status === 'salah') continue; // terbukti salah: tidak dikirim sama sekali
      (D.amanOtomatis(d, nama, c) && !artist.pending.includes('links') ? aman : ragu).push({ d });
    } else if (!D.alasanTahan(d.field, artist, artist.pending) || d.perbaikan) {
      out.push({ field: d.field, nilai_baru: d.nilai_baru, alasan: d.alasan, bukti_link: d.bukti_link, tayang: !D.alasanTahan(d.field, artist, artist.pending) && D.amanOtomatis(d, nama) });
    }
  }
  if (!artist.pending.includes('links')) {
    if (aman.length) out.push(Object.assign(D.susunTautan(artist.links, aman.map((x) => x.d)), { tayang: true }));
    if (ragu.length) {
      const l = D.susunTautan(artist.links, aman.concat(ragu).map((x) => x.d));
      out.push(Object.assign(l, { bukti_link: ragu[0].d.baru.url, alasan: ('Tautan ragu, buka dan cek sebelum disetujui. ' + l.alasan).slice(0, 500), tayang: false }));
    }
  }
  return out.sort((a, b) => Number(b.tayang) - Number(a.tayang));
}

export async function prosesAntrean(env, deps) {
  if (!env.SUPABASE_SERVICE_KEY) { console.error('ANTREAN_NO_KEY: secret SUPABASE_SERVICE_KEY belum diisi.'); return null; }
  const f = deps.fetch || ((...a) => fetch(...a));
  const db = client(env, f), batas = parseInt(env.ARTIS_PER_HARI, 10) > 0 ? parseInt(env.ARTIS_PER_HARI, 10) : 5;
  const [job] = (await db.rpc('artist_draft_claim', { p_batas: batas })) || [];
  if (!job) return null;
  const selesai = (status, pesan) => db.patch('artist_draft_queue?id=eq.' + job.id, { status, pesan: pesan.slice(0, 300), finished_at: new Date().toISOString() });
  try {
    const artist = await muatArtis(db, job.id), nama = artist.nama_panggung || artist.name;
    const belajar = await ambilBelajarLayanan(db);
    const j = await (deps.build || buildDraft)(nama, '', env, Object.assign({}, deps, { belajar }));
    if (!j.ok) throw new Error(j.message || 'pencarian gagal');
    if (j.modelGagal) throw new Error('Model AI gagal menyusun draf.');
    const hit = { tayang: 0, antre: 0, dilewati: 0 }, galat = [];
    for (const k of await pilah(artist, j, nama, Object.assign({}, deps, { fetch: f }))) {
      try {
        hit[await db.rpc('artist_draft_submit', { p_queue: job.id, p_field: k.field, p_nilai: k.nilai_baru, p_alasan: k.alasan, p_bukti: k.bukti_link, p_tayang: k.tayang })]++;
      } catch (e) {
        if (!/tidak_ada_perubahan/.test(e.message)) galat.push(k.field);
      }
    }
    const ringkas = j.ragu ? 'Dea ragu: sumbernya mungkin membahas nama lain.' : hit.tayang + ' tayang, ' + hit.antre + ' menunggu persetujuan' + (galat.length ? ', gagal: ' + galat.join(', ') : '') + '.';
    await selesai('done', ringkas);
    return ringkas;
  } catch (e) {
    console.error('ANTREAN_FAIL ' + String(e && e.message).slice(0, 160));
    await selesai('failed', String(e && e.message));
    return null;
  }
}
