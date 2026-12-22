/* Event otomatis HARIAN (cron Worker). Satu kali sehari Dea mencari event/festival/pameran terbaru (mesin yang SAMA dengan tombol
   "Buat Event Otomatis" di panel admin: event-auto.js, tiap isian harus terbukti di sumber) lalu MENYIMPAN sendiri ke tabel events
   lewat kunci layanan. Tanpa duplikat, berlapis:
     1. klaim harian di database (rpc event_harian_claim): hari yang sama tidak bisa jalan dua kali, juga bila cron ganda;
     2. event yang sudah ada dikirim ke mesin pencari sehingga yang sama dibuang (sameEvent, kembar dengan panel admin);
     3. cek ulang ke database tepat sebelum menyimpan (kalau panel / jalan lain menambah event di sela-sela);
     4. indeks unik events_no_dupe (kota + tanggal + judul) dan slug unik: bentrok = dilewati, bukan galat.
   Terbit hanya bila semua isian pokok terbukti DAN poster dari halaman sumbernya sendiri (tentukanStatus); selain itu DRAFT.
   EVENT_HARIAN_DRAFT = "1" memaksa semuanya draft. EVENT_HARIAN = "off" mematikan. EVENT_HARIAN_MAKS = jumlah maks. event per hari (bawaan 3, tertinggi 8).
   SQL: supabase/event_harian.sql (repo admin). Butuh secret SUPABASE_SERVICE_KEY. */
import { buildEvents, cariDuplikat, ambilGambar, wibToday, addDays } from './event-auto.js';
import { client } from './artis-antrean.js';
import { sbAccess } from './guard.js';
import { ambilBelajarLayanan } from './belajar.js';

const num = (v, d) => { const n = parseInt(v, 10); return n > 0 ? n : d; };
const MAKS_POSTER_BYTE = 4000000; // poster lebih besar dari ini dilewati (panel admin mengecilkannya di browser; Worker tidak bisa)

/* Sama dengan js/event-auto-core.js (repo admin): slug dan baris siap-insert. */
export const slug = (t, d) => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + d;

export function buatBaris(ev, posterUrl, opts = {}) {
  const pameran = ev.category === 'pameran' || ev.category === 'naikgunung';
  const organizer = ev.organizer ? String(ev.organizer).slice(0, 80) : null; // kolom organizer maks. 80 karakter
  const pub = ev.status === 'published' && !opts.semuaDraft && !!organizer && !!posterUrl;
  const d = {
    title: ev.title, city_id: +ev.city_id, event_date: ev.event_date, end_date: ev.end_date || null, price_label: ev.price_label || null, venue: ev.venue || null,
    genre: pameran ? null : (ev.genre || null), lineup: pameran ? null : (ev.lineup || null), organizer, description: ev.description || null,
    poster_url: posterUrl || null, ticket_url: ev.ticket_url || null, source_ig: null, extra_posters: [], category: ev.category, status: pub ? 'published' : 'draft'
  };
  d.slug = slug(d.title + ' ' + (ev.city || ''), d.event_date);
  return d;
}

/* Contoh gaya penulisan: event terbit terbaru yang deskripsinya sudah terisi (bukan pendakian / komunitas). */
export function pilihGaya(rows, n = 6) {
  const ok = (e) => e && e.category !== 'naikgunung' && e.title && String(e.description || '').trim().length >= 40 && !e.is_community;
  const by = (a, b) => String(b.created_at || b.event_date || '').localeCompare(String(a.created_at || a.event_date || ''));
  const pub = (rows || []).filter((e) => ok(e) && e.status === 'published').sort(by), sisa = (rows || []).filter((e) => ok(e) && e.status !== 'published').sort(by);
  return pub.concat(sisa).slice(0, n).map((e) => ({ title: e.title, category: e.category, price_label: e.price_label, venue: e.venue, organizer: e.organizer, lineup: e.lineup, description: e.description }));
}

function akses(env, f) {
  const { base } = sbAccess(env), key = env.SUPABASE_SERVICE_KEY, h = { apikey: key };
  if (/^eyJ/.test(key)) h.Authorization = 'Bearer ' + key; // kunci lama (JWT)
  return { base, h, f };
}

/* Semua event (semua status) untuk cek duplikat, dibaca per 1000 baris. */
async function semuaEvent(db) {
  const kol = 'id,title,city_id,event_date,end_date,status,category,description,price_label,venue,organizer,lineup,is_community,created_at';
  let out = [];
  for (let i = 0; i < 12; i++) {
    const r = (await db.get('events?select=' + kol + '&order=id.asc&limit=1000&offset=' + i * 1000)) || [];
    out = out.concat(r);
    if (r.length < 1000) break;
  }
  return out;
}

/* Simpan satu event. {ok:true} | {dup:true} (indeks unik / slug bentrok = sudah ada) | melempar galat lain. */
export async function sisip(a, row) {
  const r = await a.f(a.base + '/rest/v1/events', { method: 'POST', headers: { ...a.h, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(row) });
  if (r.ok) return { ok: true };
  const t = await r.text();
  if (r.status === 409 || /23505|duplicate key/i.test(t)) return { dup: true };
  throw new Error('insert ' + r.status + ' ' + t.slice(0, 160));
}

/* Poster: unduh (maks. 2 tautan), simpan ke bucket publik "posters" seperti unggahan manual. Gagal semua = '' (event jadi draft). */
export async function unggahPoster(a, ev, deps = {}) {
  const ambil = deps.ambilGambar || ((u) => ambilGambar(u, { fetch: a.f }));
  for (const u of (ev.posters || []).slice(0, 2)) {
    try {
      const g = await ambil(u);
      if (!g || g.buf.length > MAKS_POSTER_BYTE) continue;
      const ext = g.type === 'image/png' ? 'png' : g.type === 'image/webp' ? 'webp' : 'jpg', path = Date.now() + '-' + slug(ev.title, 'auto').slice(0, 60) + '.' + ext;
      const r = await a.f(a.base + '/storage/v1/object/posters/' + path, { method: 'POST', headers: { ...a.h, 'Content-Type': g.type, 'Cache-Control': 'max-age=31536000' }, body: g.buf });
      if (r.ok) return a.base + '/storage/v1/object/public/posters/' + path;
    } catch (e) { /* coba tautan berikutnya */ }
  }
  return '';
}

/* Catat hasil: baris harian (untuk klaim + riwayat) dan dea_log (tampil di tab Log Dea panel admin). Kegagalan mencatat tidak boleh menggagalkan apa pun. */
async function catat(db, a, hari, status, ringkas, detail, dibuat, dilewati, ms, logStatus) {
  try { await db.patch('event_auto_harian?hari=eq.' + hari, { status, selesai: new Date().toISOString(), dibuat, dilewati, ringkas: String(ringkas).slice(0, 400), detail }); } catch (e) { console.error('EVENT_HARIAN_CATAT_FAIL ' + String(e && e.message).slice(0, 120)); }
  try {
    await a.f(a.base + '/rest/v1/dea_log', { method: 'POST', headers: { ...a.h, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ aksi: 'event_harian', status: logStatus, ringkas: String(ringkas).slice(0, 400), ms, detail }) });
  } catch (e) { /* log opsional */ }
}

export async function eventHarian(env, deps = {}) {
  if (!env || !env.SUPABASE_SERVICE_KEY) { console.error('EVENT_HARIAN_NO_KEY: secret SUPABASE_SERVICE_KEY belum diisi.'); return null; }
  if (String(env.EVENT_HARIAN || '').toLowerCase() === 'off') return null;
  const f = deps.fetch || ((...x) => fetch(...x)), db = client(env, f), a = akses(env, f), hari = wibToday(deps.now), t0 = Date.now();

  let boleh;
  try { boleh = await db.rpc('event_harian_claim', { p_hari: hari }); }
  catch (e) { console.error('EVENT_HARIAN_CLAIM_FAIL ' + String(e && e.message).slice(0, 160)); return null; }
  if (boleh !== true) return { lewat: true, pesan: 'Hari ' + hari + ' sudah dikerjakan (atau sedang jalan).' };

  const semuaDraft = String(env.EVENT_HARIAN_DRAFT || '') === '1', maks = Math.min(num(env.EVENT_HARIAN_MAKS, 3), 8);
  try {
    const [kota, existing, belajar] = await Promise.all([db.get('cities?select=id,name&order=name&limit=1000'), semuaEvent(db), ambilBelajarLayanan(db)]);
    const r = await buildEvents({ today: hari, max: maks, belajar, cities: kota || [], existing, style: pilihGaya(existing, 6) }, env, Object.assign({}, deps, { fetch: f }));
    if (!r.ok) {
      await catat(db, a, hari, 'failed', 'Pencarian gagal: ' + (r.message || r.code), { kode: r.code }, 0, 0, Date.now() - t0, 'gagal');
      return { ok: false, pesan: r.message };
    }

    /* Lapis 3: baca lagi event di sekitar tanggal-tanggal yang akan disimpan (sebelumnya sudah dibaca, tetapi panel/jalan lain bisa menambah). */
    let pool = existing.slice();
    if (r.events.length) {
      const dari = addDays(r.events[0].event_date, -46), sampai = addDays(r.events[r.events.length - 1].event_date, 46);
      try { pool = pool.concat((await db.get('events?select=id,title,city_id,event_date,end_date&event_date=gte.' + dari + '&event_date=lte.' + sampai + '&limit=2000')) || []); } catch (e) { /* tetap pakai yang sudah ada */ }
    }

    const dibuat = [], dilewati = (r.skipped || []).map((x) => ({ judul: x.title, alasan: x.alasan })), gagal = [];
    for (const ev of r.events) {
      try {
        const dup = cariDuplikat(pool, ev);
        if (dup) { dilewati.push({ judul: ev.title, alasan: 'sudah ada: "' + dup.title + '"' }); continue; }
        const poster = await unggahPoster(a, ev, deps), row = buatBaris(ev, poster, { semuaDraft });
        const s = await sisip(a, row);
        if (s.dup) { dilewati.push({ judul: ev.title, alasan: 'sudah ada (indeks unik database)' }); continue; }
        pool.push(row);
        dibuat.push({ judul: ev.title, kota: ev.city, tanggal: ev.event_date, status: row.status, poster: !!poster, sumber: ev.source_url, catatan: ev.catatan });
      } catch (e) {
        console.error('EVENT_HARIAN_SIMPAN_FAIL ' + String(e && e.message).slice(0, 160));
        gagal.push({ judul: ev.title, galat: String(e && e.message).slice(0, 160) });
      }
    }
    const ringkas = dibuat.length + ' event dibuat (' + dibuat.filter((x) => x.status === 'published').length + ' terbit, ' + dibuat.filter((x) => x.status === 'draft').length + ' draft), ' + dilewati.length + ' dilewati' + (gagal.length ? ', ' + gagal.length + ' gagal simpan' : '') + '.';
    await catat(db, a, hari, 'done', ringkas, { dibuat, dilewati: dilewati.slice(0, 30), gagal, sumber: r.sumber }, dibuat.length, dilewati.length, Date.now() - t0, gagal.length || !dibuat.length ? 'sebagian' : 'ok');
    return { ok: true, dibuat, dilewati, gagal, ringkas };
  } catch (e) {
    console.error('EVENT_HARIAN_FAIL ' + String(e && e.message).slice(0, 160));
    await catat(db, a, hari, 'failed', 'Galat: ' + String(e && e.message), { galat: String(e && e.message).slice(0, 300) }, 0, 0, Date.now() - t0, 'gagal');
    return { ok: false, pesan: String(e && e.message) };
  }
}
