/* Antrean draf artis di latar belakang (cron). Satu artis per jalan. Aman -> tayang; ragu -> persetujuan admin.
   Penilaian "aman" memakai berkas yang SAMA dengan panel admin (admin-lib/, salinan dari repo admin: ubah keduanya bersama). */
import './admin-lib/draf-saring.js';
import './admin-lib/link-cek.js';
import './admin-lib/draf-artis.js';
import { buildDraft, wikiSources } from './artis.js';
import { searchInternet } from './search.js';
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

function sebabTahan(D, d, artist, nama) {
  const t = D.alasanTahan(d.field, artist, artist.pending);
  if (t) return t + ' (isian ditahan untuk persetujuan admin).';
  if (d.perbaikan) return 'Perbaikan atas isi yang sudah ada, perlu ditinjau.';
  if (d.belum) return 'Bukti belum lengkap.';
  if (/peringatan|WAJIB|dibandingkan/i.test(d.alasan || '')) return 'Ada peringatan dari Dea (mis. ringkasan AI), perlu dibandingkan dengan sumber.';
  if ((d.field === 'genre' || d.field === 'kota_asal') && !(d.dukungan >= 2)) return 'Hanya satu sumber mendukung, butuh dua situs independen.';
  return 'Sumber belum cukup kuat untuk tayang otomatis.';
}

/* Pilah hasil Worker menjadi daftar kiriman { field, nilai_baru, alasan, bukti_link, tayang }. Yang tayang didahulukan. */
export async function pilah(artist, j, nama, deps) {
  if (j.ragu) return [];
  const D = A(), S = globalThis.DrafSaring.saring(j.draft, artist, artist.edits, nama), saring = S.tampil, cat = deps.catat;
  if (cat) (S.sembunyi || []).forEach((x) => cat.isian.push({ field: x.field, hasil: 'dibuang', alasan: x.alasan }));
  const pecah = D.pecahTautan(saring, artist.links);
  const semua = pecah.concat(D.kartuKandidat(j.kandidat, artist.links, pecah));
  const cek = {};
  await Promise.all(semua.filter((d) => d.satu).map(async (d) => {
    const p = d.baru.platform, u = d.baru.url;
    const lokal = await globalThis.LinkCek.cekAsync(p, u, nama, deps.fetch);
    const server = deps.cek ? await deps.cek(p, u, nama).catch(() => null) : null;
    cek[u] = globalThis.LinkCek.gabung(p, lokal, server);
    if (cat) cat.tautan.push({ platform: p, url: u, status: cek[u].status, alasan: String(cek[u].alasan || '').slice(0, 160) });
  }));
  const out = [], aman = [], ragu = [];
  for (const d of semua) {
    if (d.satu) {
      const c = cek[d.baru.url];
      if (c && c.status === 'salah') { if (cat) cat.isian.push({ field: 'links', hasil: 'dibuang', alasan: 'Tautan ' + d.baru.platform + ' terbukti milik nama lain, tidak dikirim.' }); continue; } // terbukti salah: tidak dikirim sama sekali
      (D.amanOtomatis(d, nama, c) && !artist.pending.includes('links') ? aman : ragu).push({ d });
    } else if (!D.alasanTahan(d.field, artist, artist.pending) || d.perbaikan) {
      const tayang = !D.alasanTahan(d.field, artist, artist.pending) && D.amanOtomatis(d, nama);
      out.push({ field: d.field, nilai_baru: d.nilai_baru, alasan: d.alasan, bukti_link: d.bukti_link, tayang, sebab: tayang ? '' : sebabTahan(D, d, artist, nama) });
    } else if (cat) cat.isian.push({ field: d.field, hasil: 'dibuang', alasan: D.alasanTahan(d.field, artist, artist.pending) });
  }
  if (!artist.pending.includes('links')) {
    if (aman.length) out.push(Object.assign(D.susunTautan(artist.links, aman.map((x) => x.d)), { tayang: true, sebab: '' }));
    if (ragu.length) {
      const l = D.susunTautan(artist.links, aman.concat(ragu).map((x) => x.d));
      out.push(Object.assign(l, { bukti_link: ragu[0].d.baru.url, alasan: ('Tautan ragu, buka dan cek sebelum disetujui. ' + l.alasan).slice(0, 500), tayang: false }));
    }
  }
  return out.sort((a, b) => Number(b.tayang) - Number(a.tayang));
}

const SARAN = {
  kuota: 'Kuota pencarian bulan ini habis. Antrean dijeda otomatis supaya jatah harian tidak terbuang. Tambah kuota/ganti kunci di Cloudflare, atau tunggu bulan depan, lalu tekan "Coba lagi".',
  kunci: 'Kunci pencarian ditolak (salah/kedaluwarsa). Perbarui TAVILY_API_KEY (atau SERPER_API_KEY) di Cloudflare, lalu tekan "Coba lagi".',
  tanpa_kunci: 'Kunci pencarian belum diisi di Worker. Isi TAVILY_API_KEY di Cloudflare, lalu tekan "Coba lagi".',
  pencarian: 'Mesin pencari tidak mengembalikan sumber (gangguan sesaat atau nama terlalu langka). Coba lagi nanti; jika berulang, isi petunjuk manual lewat Dea biasa.',
  model: 'Model AI gagal menyusun draf (sudah dicoba ulang otomatis). Coba lagi beberapa menit lagi.',
  jaringan: 'Koneksi ke layanan luar terputus. Biasanya sementara; tekan "Coba lagi".',
  database: 'Database menolak/menjawab galat. Cek log Worker (ANTREAN_FAIL) dan RLS/fungsi antrean.',
  lain: 'Galat tidak dikenali. Lihat log Worker (ANTREAN_FAIL) untuk detail.'
};
export function galatDari(e, cari) {
  const m = String((e && e.message) || e || '');
  if (e && e.kode) return { kode: e.kode, pesan: m.slice(0, 200), saran: SARAN[e.kode] || SARAN.lain };
  let kode = 'lain';
  if (/^db /.test(m)) kode = 'database';
  else if (/fetch failed|network|timeout|ECONN|abort/i.test(m)) kode = 'jaringan';
  else if (/Model AI/.test(m)) kode = 'model';
  else if (/pencarian|sumber/i.test(m)) {
    const gagal = (cari || []).filter((c) => !c.ok);
    kode = gagal.some((c) => c.galat && c.galat.status === 429) ? 'kuota' : gagal.some((c) => c.galat && (c.galat.status === 401 || c.galat.status === 403)) ? 'kunci' : gagal.some((c) => c.galat && c.galat.reason === 'no_key') ? 'tanpa_kunci' : 'pencarian';
  }
  return { kode, pesan: m.slice(0, 200), saran: SARAN[kode] };
}
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
const sementara = (r) => !r.ok && (r.reason === 'error' || (r.reason === 'http' && (!r.status || r.status >= 500)));

/* Bungkus pencarian/wiki/MusicBrainz/model: setiap panggilan dicatat (berhasil?, jumlah, lama), galat sementara dicoba ulang sekali. */
export function jejaki(env, deps, f, tahap, jeda = 800) {
  const t = { cari: [], wiki: null, mb: null, model: null };
  const cari = deps.search || searchInternet;
  let nomor = 0;
  return {
    t,
    deps: Object.assign({}, deps, {
      search: async (q, e, o) => {
        const label = o && o.domains ? o.domains.join(' + ') : 'Umum #' + (++nomor), t0 = Date.now();
        if (!t.cari.length) await tahap('Mencari di internet');
        let r;
        for (let k = 0; k < 2; k++) {
          try { r = await cari(q, e, o); } catch (x) { r = { ok: false, reason: 'error', provider: '' }; }
          if (!sementara(r)) break;
          await tidur(jeda);
        }
        t.cari.push({ label, ok: !!r.ok, n: r.ok ? (r.results || []).length : 0, ms: Date.now() - t0, provider: r.provider || '', galat: r.ok ? null : { reason: r.reason || 'error', status: r.status || null } });
        return r;
      },
      wiki: async (n) => { const x = await (deps.wiki ? deps.wiki(n) : wikiSources(n, f)); t.wiki = (x || []).length; return x; },
      mb: deps.mb ? (n) => Promise.resolve(deps.mb(n)).then((x) => { t.mb = { sumber: ((x && x.sources) || []).length, tautan: ((x && x.links) || []).length }; return x; }) : undefined,
      llm: async (sys, user, e) => {
        await tahap('Menyusun draf dengan AI');
        const t0 = Date.now();
        for (let k = 0; ; k++) {
          try { const r = await deps.llm(sys, user, e); t.model = { ok: true, ms: Date.now() - t0, percobaan: k + 1 }; return r; }
          catch (x) { if (k >= 1) { t.model = { ok: false, ms: Date.now() - t0, percobaan: k + 1, galat: String(x && x.message).slice(0, 120) }; throw x; } await tidur(jeda); }
        }
      }
    })
  };
}

/* Antrean dijeda bila galat terakhir soal kuota/kunci pencarian (kurang dari 3 jam lalu): jatah harian tidak dihabiskan percuma. */
async function dijeda(db) {
  const dari = new Date(Date.now() - 3 * 3600e3).toISOString();
  const r = await db.get('artist_draft_queue?status=eq.failed&finished_at=gte.' + dari + '&select=rincian&order=finished_at.desc&limit=1').catch(() => []);
  const k = r && r[0] && r[0].rincian && r[0].rincian.galat && r[0].rincian.galat.kode;
  return k === 'kuota' || k === 'kunci' || k === 'tanpa_kunci' ? k : null;
}

export async function prosesAntrean(env, deps) {
  if (!env.SUPABASE_SERVICE_KEY) { console.error('ANTREAN_NO_KEY: secret SUPABASE_SERVICE_KEY belum diisi.'); return null; }
  const f = deps.fetch || ((...a) => fetch(...a));
  const db = client(env, f), batas = parseInt(env.ARTIS_PER_HARI, 10) > 0 ? parseInt(env.ARTIS_PER_HARI, 10) : 5;
  const jeda = await dijeda(db);
  if (jeda) { console.error('ANTREAN_JEDA ' + jeda); return null; }
  const [job] = (await db.rpc('artist_draft_claim', { p_batas: batas })) || [];
  if (!job) return null;
  const tahap = (t) => db.patch('artist_draft_queue?id=eq.' + job.id, { tahap: t }).catch(() => {});
  const selesai = (status, pesan, rincian, pencarian) => db.patch('artist_draft_queue?id=eq.' + job.id, { status, pesan: pesan.slice(0, 300), tahap: null, rincian, pencarian, finished_at: new Date().toISOString() });
  const t0 = Date.now(), rj = jejaki(env, deps, f, tahap, deps.jeda), t = rj.t, catat = { isian: [], tautan: [] };
  const dasar = (j) => ({
    ms: Date.now() - t0, cari: t.cari, wiki: t.wiki, mb: t.mb, model: t.model,
    sumber: { dipakai: j ? (j.sources || []).length : 0, daftar: j ? (j.sources || []).slice(0, 12).map((x) => { let h = ''; try { h = new URL(x.url).hostname.replace(/^www\./, ''); } catch (e) {} return { judul: String(x.title || '').slice(0, 80), host: h }; }) : [] },
    isian: catat.isian, tautan: catat.tautan
  });
  const jml = () => t.cari.filter((c) => c.ok || (c.galat && c.galat.reason !== 'no_key')).length;
  let j = null;
  try {
    await tahap('Memuat profil artis');
    const artist = await muatArtis(db, job.id), nama = artist.nama_panggung || artist.name;
    const belajar = await ambilBelajarLayanan(db);
    j = await (deps.build || buildDraft)(nama, '', env, Object.assign({}, rj.deps, { belajar }));
    if (!j.ok) throw new Error(j.message || 'pencarian gagal');
    if (j.modelGagal) throw new Error('Model AI gagal menyusun draf.');
    await tahap(j.ragu ? 'Dea ragu, tidak mengirim' : 'Mengecek tautan dan menilai');
    const kirim = await pilah(artist, j, nama, Object.assign({}, rj.deps, { fetch: f, catat }));
    if (kirim.length) await tahap('Mengirim ' + kirim.length + ' usulan ke database');
    const hit = { tayang: 0, antre: 0, dilewati: 0 }, galat = [];
    for (const k of kirim) {
      try {
        const h = await db.rpc('artist_draft_submit', { p_queue: job.id, p_field: k.field, p_nilai: k.nilai_baru, p_alasan: k.alasan, p_bukti: k.bukti_link, p_tayang: k.tayang });
        hit[h]++;
        catat.isian.push({ field: k.field, hasil: h === 'tayang' ? 'tayang' : h === 'antre' ? 'menunggu' : 'dilewati', alasan: h === 'tayang' ? 'Lolos semua pemeriksaan aman.' : h === 'antre' ? (k.sebab || 'Server menahan untuk persetujuan admin (isian sudah terisi/ada usulan lain).') : 'Server melewati (sudah ada usulan atau isian terisi).' });
      } catch (e) {
        if (/tidak_ada_perubahan/.test(e.message)) catat.isian.push({ field: k.field, hasil: 'dilewati', alasan: 'Tidak ada perubahan dari isi yang sudah ada.' });
        else { galat.push(k.field); catat.isian.push({ field: k.field, hasil: 'gagal', alasan: String(e.message).slice(0, 140) }); }
      }
    }
    const ringkas = j.ragu ? 'Dea ragu: sumbernya mungkin membahas nama lain.' : hit.tayang + ' tayang, ' + hit.antre + ' menunggu persetujuan' + (galat.length ? ', gagal: ' + galat.join(', ') : '') + '.';
    const r = dasar(j); r.ragu = !!j.ragu;
    await selesai('done', ringkas, r, jml());
    return ringkas;
  } catch (e) {
    console.error('ANTREAN_FAIL ' + String(e && e.message).slice(0, 160));
    const r = dasar(j); r.galat = galatDari(e, t.cari);
    await selesai('failed', r.galat.pesan, r, jml()).catch((x) => console.error('ANTREAN_SIMPAN_FAIL ' + String(x && x.message).slice(0, 100)));
    return null;
  }
}
