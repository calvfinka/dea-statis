/* Event dari Instagram lewat INSTAGRAM GRAPH API RESMI (khusus Pemilik). Tanpa login, tanpa kata sandi.
   Rahasia Worker (bukan di database/panel):  IG_ACCESS_TOKEN  dan  IG_USER_ID (ID akun Instagram Business/Creator @gowithdme).
   Opsional: IG_GRAPH_VERSION (mis. "v24.0"; kosong = tanpa versi).
   Sumber: (1) postingan terbaru akun penyelenggara publik yang didaftarkan (Business Discovery), (2) postingan yang men-tag @gowithdme.
   Tiap postingan gambar yang terlihat seperti event dibaca oleh Dea lewat alur yang SAMA dengan event-poster.js, jadi semua batasannya ikut:
   hasil selalu DRAFT, harus kamu setujui di panel, isian tak terbukti dikosongkan, duplikat dicek.
   Pembatas: maks 12 akun, 8 postingan/akun, usia postingan <= 21 hari, maks 6 postingan dibaca Dea per permintaan, video dilewati. */
import { ADMIN_ORIGIN, isOwner } from './artis.js';
import { validIso, wibToday, addDays, clean, ambilGambar, norm } from './event-auto.js';
import { buildPoster, b64 } from './event-poster.js';

const USER = /^[A-Za-z0-9._]{1,30}$/;
const MAX_AKUN = 12, PER_AKUN = 8, MAX_BACA = 6, UMUR_HARI = 21;
const KATA = /\b(festival|fest|pameran|expo|bazar|bazaar|konser|concert|live music|lineup|line up|tiket|ticket|htm|pre ?sale|early bird|gratis|free entry|open gate|market|workshop|exhibition|jazz|musik|stand ?up|comedy|seminar|meetup|gathering)\b/i;
const TGL = /\b\d{1,2}\s*(?:[-–]\s*\d{1,2}\s*)?(?:jan|feb|mar|apr|mei|may|jun|jul|agu|aug|sep|okt|oct|nov|des|dec)\w*/i;
export const miripEvent = (caption) => { const c = String(caption || ''); return KATA.test(c) && TGL.test(c); };

const GRAPH = (env) => 'https://graph.facebook.com/' + (String(env.IG_GRAPH_VERSION || '').match(/^v\d+\.\d+$/) ? env.IG_GRAPH_VERSION + '/' : '');
/* Jangan pernah membocorkan token ke pesan galat/log. */
const aman = (s, env) => String(s || '').split(String(env.IG_ACCESS_TOKEN || '\u0000')).join('***').replace(/access_token=[^&\s"]+/g, 'access_token=***').slice(0, 160);

async function graph(path, env, f) {
  const u = GRAPH(env) + path + (path.includes('?') ? '&' : '?') + 'access_token=' + encodeURIComponent(env.IG_ACCESS_TOKEN);
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await f(u, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) { const e = new Error(aman(j.error && j.error.message || ('HTTP ' + r.status), env)); e.code = j.error && j.error.code; throw e; }
    return j;
  } finally { clearTimeout(t); }
}

export async function ambilPostingan(env, akun, tags, deps) {
  const f = deps.fetch || fetch, out = [], gagal = [];
  const tambah = (list, user) => { for (const m of list || []) if (m && m.permalink && m.media_url && m.media_type === 'IMAGE') out.push({ permalink: m.permalink, caption: String(m.caption || ''), url: m.media_url, ts: m.timestamp || '', user: user || m.username || '' }); };
  await Promise.all(akun.map(async (u) => {
    try {
      const j = await graph(env.IG_USER_ID + '?fields=' + encodeURIComponent('business_discovery.username(' + u + '){username,media.limit(' + PER_AKUN + '){caption,media_type,media_url,permalink,timestamp}}'), env, f);
      tambah(j.business_discovery && j.business_discovery.media && j.business_discovery.media.data, u);
    } catch (e) { gagal.push({ akun: u, alasan: /not.*(business|creator)|cannot|does not exist|Unsupported/i.test(e.message) ? 'bukan akun Business/Creator publik atau tidak ditemukan' : e.message }); }
  }));
  if (tags) {
    try { const j = await graph(env.IG_USER_ID + '/tags?fields=id,caption,media_type,media_url,permalink,timestamp,username&limit=15', env, f); tambah(j.data); }
    catch (e) { gagal.push({ akun: '(tag @gowithdme)', alasan: e.message }); }
  }
  return { posts: out, gagal };
}

export async function buildIg(body, env, deps) {
  if (!env.IG_ACCESS_TOKEN || !env.IG_USER_ID) return { ok: false, code: 'config', message: 'Instagram resmi belum disambungkan: isi rahasia Worker IG_ACCESS_TOKEN dan IG_USER_ID (lihat panduan singkat di bawah tombol).' };
  const today = validIso(body.today) ? body.today : wibToday();
  const akun = [...new Set((Array.isArray(body.accounts) ? body.accounts : []).map((a) => String(a || '').trim().replace(/^@/, '')).filter((a) => USER.test(a)))].slice(0, MAX_AKUN);
  const tags = body.tags !== false;
  if (!akun.length && !tags) return { ok: false, code: 'bad', message: 'Isi minimal satu akun penyelenggara atau aktifkan postingan yang men-tag.' };
  const seen = new Set((Array.isArray(body.seen) ? body.seen : []).slice(0, 2000).map(String));
  const { posts, gagal } = await ambilPostingan(env, akun, tags, deps);
  const batas = addDays(today, -UMUR_HARI), dilewati = [], uniq = new Map();
  for (const p of posts) if (!uniq.has(p.permalink)) uniq.set(p.permalink, p);
  const kandidat = [];
  for (const p of [...uniq.values()].sort((a, b) => String(b.ts).localeCompare(String(a.ts)))) {
    if (seen.has(p.permalink)) { dilewati.push({ permalink: p.permalink, alasan: 'sudah pernah dibaca' }); continue; }
    if (p.ts && p.ts.slice(0, 10) < batas) { dilewati.push({ permalink: p.permalink, alasan: 'lebih lama dari ' + UMUR_HARI + ' hari' }); continue; }
    if (!miripEvent(p.caption)) { dilewati.push({ permalink: p.permalink, alasan: 'keterangan tidak terlihat seperti event (tanpa kata acara + tanggal)' }); continue; }
    kandidat.push(p);
  }
  const hasil = [], dibaca = kandidat.slice(0, MAX_BACA);
  for (const p of kandidat.slice(MAX_BACA)) dilewati.push({ permalink: p.permalink, alasan: 'melebihi batas ' + MAX_BACA + ' per permintaan (coba lagi nanti)' });
  const bacaSatu = async (p) => {
    const g = await (deps.gambar || ambilGambar)(p.url, deps);
    if (!g) return dilewati.push({ permalink: p.permalink, alasan: 'gambar tidak bisa diambil' });
    const r = await buildPoster({ today, cities: body.cities, existing: body.existing, style: body.style, caption: p.caption.slice(0, 1500), images: [{ mime: g.type, data: b64(g.buf) }] }, env, deps);
    if (!r.ok) return dilewati.push({ permalink: p.permalink, alasan: r.message || 'tidak lolos verifikasi' });
    r.event.source_ig = p.user || '';
    r.event.posters = []; r.event.poster_from = 'ig';
    r.event.catatan = [...new Set([...(r.event.catatan || []), 'sumber: ' + p.permalink])];
    hasil.push({ permalink: p.permalink, username: p.user, event: r.event, teks: r.teks, duplikat: r.duplikat, poster_url: p.url });
  };
  for (let i = 0; i < dibaca.length; i += 3) await Promise.all(dibaca.slice(i, i + 3).map((p) => bacaSatu(p).catch((e) => dilewati.push({ permalink: p.permalink, alasan: 'gagal dibaca: ' + aman(e && e.message, env) }))));
  /* satu event bisa muncul dari dua postingan (akun penyelenggara + tag): jangan tampilkan dobel */
  const unik = [];
  for (const h of hasil) if (!unik.some((x) => norm(x.event.title) === norm(h.event.title) && x.event.event_date === h.event.event_date && x.event.city_id === h.event.city_id)) unik.push(h);
  return { ok: true, today, hasil: unik, dilewati: dilewati.slice(0, 30), gagalAkun: gagal, ditemukan: uniq.size, dibaca: dibaca.length };
}

export async function eventIg(request, env, deps) {
  const origin = request.headers.get('Origin') || '';
  const h = { 'Access-Control-Allow-Origin': ADMIN_ORIGIN, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
  const out = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: h });
  if (origin !== ADMIN_ORIGIN) return new Response(null, { status: 403 });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
  if (request.method !== 'POST') return out({ code: 'method', message: 'Gunakan POST.' }, 405);
  if (!(await (deps.owner || isOwner)(request, env))) return out({ code: 'owner', message: 'Khusus Pemilik. Masuk dulu di panel admin.' }, 403);
  let d; try { d = JSON.parse((await request.text()).slice(0, 700000)); } catch (e) { return out({ code: 'bad', message: 'Permintaan tidak valid.' }, 400); }
  try { const r = await buildIg(d || {}, env, deps); return out(r, r.ok ? 200 : r.code === 'config' ? 503 : r.code === 'bad' ? 422 : 502); }
  catch (e) { console.error('EVENT_IG_FAIL ' + aman(e && e.message, env)); return out({ code: 'error', message: 'Gagal membaca Instagram. Coba lagi.' }, 502); }
}
