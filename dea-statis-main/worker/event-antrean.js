/* Antrean "Lengkapi event" di latar belakang (cron 10 menit + tombol "Jalankan sekarang" di panel admin).
   Pemilik menyerahkan event lewat panel (RPC event_lengkapi_enqueue), lalu boleh menutup halaman. Di sini Dea mengambil pekerjaan satu per satu,
   memakai mesin yang SAMA dengan tombol manual (event-lengkapi.js: sumber harus memuat judul + tanggal, yang tidak terbukti dikosongkan),
   dan menyimpan USULAN ke database. Worker TIDAK pernah menulis ke tabel events: Pemilik yang menyetujui di panel (RPC event_lengkapi_terapkan).
   SQL: supabase/event_lengkapi_queue.sql (repo admin). Butuh secret SUPABASE_SERVICE_KEY. Batas harian: LENGKAPI_PER_HARI (bawaan 40),
   per jalan: LENGKAPI_PER_JALAN (bawaan 2, menjaga batas subrequest Worker). */
import { buildLengkapi } from './event-lengkapi.js';
import { client } from './artis-antrean.js';
import { ambilBelajarLayanan } from './belajar.js';
import { wibToday } from './event-auto.js';
import { ADMIN_ORIGIN, isOwner } from './artis.js';

const num = (v, d) => { const n = parseInt(v, 10); return n > 0 ? n : d; };

/* Contoh gaya penulisan: event terbit terbaru yang deskripsinya sudah panjang. */
async function contohGaya(db) {
  try {
    const rows = await db.get('events?status=eq.published&description=not.is.null&select=title,price_label,lineup,description&order=event_date.desc&limit=40');
    return (rows || []).filter((r) => String(r.description || '').length >= 100).slice(0, 5);
  } catch (e) { return []; }
}

/* Kerjakan satu pekerjaan yang sudah diklaim. Mengembalikan ringkasan teks. */
export async function kerjakan(db, job, ctx, env, deps) {
  const lapor = (status, pesan, hasil, ulang) => db.rpc('event_lengkapi_selesai', { p_id: job.job_id, p_status: status, p_pesan: String(pesan).slice(0, 300), p_hasil: hasil || null, p_ulang: !!ulang });
  try {
    const r = await buildLengkapi({ today: ctx.today, events: [job.evt], style: ctx.contoh, belajar: ctx.belajar }, env, deps);
    if (!r.ok) { await lapor('failed', r.message || 'Pencarian gagal.', null, r.code === 'search' || r.code === 'llm' || r.code === 'error'); return null; }
    const h = r.hasil[0] || {};
    if (h.gagal) { await lapor('failed', h.gagal === 'search' ? 'Pencarian internet gagal.' : 'Model gagal membaca sumber.', null, true); return null; }
    const n = Object.keys(h.fields || {}).length;
    const ringkas = n ? n + ' isian diusulkan, menunggu persetujuan.' : (h.catatan && h.catatan[0]) || 'Tidak ada yang terbukti di sumber.';
    await lapor('done', ringkas, { fields: h.fields || {}, catatan: h.catatan || [] });
    return ringkas;
  } catch (e) {
    console.error('EVENT_ANTREAN_FAIL ' + String(e && e.message).slice(0, 160));
    try { await lapor('failed', String(e && e.message), null, true); } catch (er) { /* dikembalikan oleh klaim setelah 15 menit */ }
    return null;
  }
}

/* Ambil sampai `maks` pekerjaan. Aman dipanggil bersamaan (klaim memakai kunci di database). */
export async function prosesAntreanEvent(env, deps = {}) {
  if (!env || !env.SUPABASE_SERVICE_KEY) { console.error('EVENT_ANTREAN_NO_KEY: secret SUPABASE_SERVICE_KEY belum diisi.'); return null; }
  const f = deps.fetch || ((...a) => fetch(...a));
  const db = client(env, f), batas = num(env.LENGKAPI_PER_HARI, 40), maks = Math.min(num(env.LENGKAPI_PER_JALAN, 2), 5);
  const hasil = [];
  let ctx = null;
  for (let i = 0; i < maks; i++) {
    let job;
    try { [job] = (await db.rpc('event_lengkapi_claim', { p_batas: batas })) || []; }
    catch (e) { console.error('EVENT_ANTREAN_CLAIM_FAIL ' + String(e && e.message).slice(0, 160)); break; }
    if (!job) break;
    if (!ctx) ctx = { today: wibToday(), contoh: await contohGaya(db), belajar: await ambilBelajarLayanan(db) };
    hasil.push(await kerjakan(db, job, ctx, env, Object.assign({}, deps, { fetch: f })));
  }
  return hasil.length ? hasil : null;
}

/* Tombol "Jalankan sekarang" di panel: menjawab langsung (202), pekerjaan jalan terus di Worker walau halaman ditutup. Khusus Pemilik. */
export async function eventAntreanJalan(request, env, ctx, deps = {}) {
  const origin = request.headers.get('Origin') || '';
  const h = { 'Access-Control-Allow-Origin': ADMIN_ORIGIN, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
  const out = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: h });
  if (origin !== ADMIN_ORIGIN) return new Response(null, { status: 403 });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
  if (request.method !== 'POST') return out({ code: 'method', message: 'Gunakan POST.' }, 405);
  if (!(await (deps.owner || isOwner)(request, env))) return out({ code: 'owner', message: 'Khusus Pemilik. Masuk dulu di panel admin.' }, 403);
  if (!env.SUPABASE_SERVICE_KEY) return out({ code: 'nokey', message: 'Secret SUPABASE_SERVICE_KEY belum diisi di Worker.' }, 503);
  const job = (deps.proses || prosesAntreanEvent)(env, deps).catch((e) => console.error('EVENT_ANTREAN_RUN_FAIL ' + String(e && e.message).slice(0, 160)));
  if (ctx && ctx.waitUntil) ctx.waitUntil(job); else await job;
  return out({ ok: true, message: 'Dea mulai bekerja di latar belakang.' }, 202);
}
