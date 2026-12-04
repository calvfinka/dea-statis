/* Cek tautan profil artis di server (khusus Pemilik): halaman ada atau tidak, dan nama apa yang tertulis di sana.
   Hanya alamat platform yang dikenal yang dibuka. Tidak menulis apa pun ke database.
   `mirip` harus sama dengan admin/js/link-cek.js. */
import { isOwner, ADMIN_ORIGIN } from './artis.js';

const HOSTS = { instagram: ['instagram.com'], x: ['x.com', 'twitter.com'], tiktok: ['tiktok.com'], youtube: ['youtube.com'], linktree: ['linktr.ee'], spotify: ['open.spotify.com'], applemusic: ['music.apple.com'] };
const GENERIK = /^(instagram|tiktok|x|twitter|youtube|linktree|log ?in|sign ?up|just a moment|before you continue|access denied|error|page not found)\b|make your day/i;

const norm = (s) => String(s == null ? '' : s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const kunci = (s) => norm(s).replace(/[^\p{L}\p{N}]+/gu, '');
const token = (s) => norm(s).split(/[^\p{L}\p{N}]+/u).filter((t) => t.length >= 3);
function jarak(a, b) {
  const p = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) { let prev = p[0]; p[0] = i; for (let j = 1; j <= b.length; j++) { const t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; } }
  return p[b.length];
}
export function mirip(teks, nama) {
  const k = kunci(nama), t = kunci(teks);
  if (!k || !t) return 0;
  if (k.length < 5) return t === k ? 2 : (t.includes(k) ? 1 : 0);
  if (t.includes(k)) return 2;
  const tk = token(nama);
  if (tk.length) { const hit = tk.filter((x) => t.includes(x)).length; if (hit === tk.length) return 2; if (hit > 0) return 1; }
  if (jarak(t, k) <= Math.max(1, Math.floor(k.length * 0.2))) return 2;
  return t.length >= 4 && k.includes(t) ? 1 : 0;
}

export function aman(platform, url) {
  let u; try { u = new URL(url); } catch (e) { return null; }
  const h = u.hostname.replace(/^www\./, '').replace(/^(m|mobile)\./, '');
  const ok = Object.hasOwn(HOSTS, platform) && HOSTS[platform].includes(h);
  return ok && u.protocol === 'https:' && !u.port && !u.username && !u.password && String(url).length <= 300 ? u : null;
}

const entitas = (s) => s.replace(/&#(x?)([0-9a-f]+);/gi, (m, x, n) => { const c = parseInt(n, x ? 16 : 10); return c <= 0x10ffff ? String.fromCodePoint(c) : m; })
  .replace(/&quot;/g, '"').replace(/&amp;/g, '&');
export function judul(html) {
  const m = /<meta[^>]+property=["']og:title["'][^>]+content=(["'])(.*?)\1/i.exec(html) || /<title[^>]*>()([^<]*)<\/title>/i.exec(html);
  return m ? entitas(m[2]).replace(/\s+/g, ' ').trim().slice(0, 120) : '';
}

async function awal(res, max = 300000) {
  if (!res.body) return (await res.text()).slice(0, max);
  const r = res.body.getReader(), d = new TextDecoder(); let s = '';
  while (s.length < max) { const { done, value } = await r.read(); if (done) break; s += d.decode(value, { stream: true }); }
  r.cancel().catch(() => {});
  return s;
}

/* dibaca = true hanya bila server benar-benar mendapat jawaban yang berarti. */
const hasil = (status, alasan, dibaca = true) => ({ status, alasan, dibaca });
const gagal = (a) => hasil('ragu', a, false);
function nilai(sumber, tulisan, nama, resmi) {
  const m = mirip(tulisan, nama);
  if (m === 2) return hasil('cocok', sumber + ' menyebut "' + tulisan + '".');
  if (m === 1 || !resmi) return hasil('ragu', sumber + ' menyebut "' + tulisan + '", perlu dicek.');
  return hasil('salah', sumber + ' menyebut "' + tulisan + '", beda dengan ' + nama + '.');
}

export async function cekSatu(platform, url, nama, f = fetch) {
  const u = aman(platform, url);
  if (!u) return gagal('Alamat tidak bisa dicek server.');
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 6000);
  const opt = { signal: ctl.signal, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; GoWithDME-Dea/1.0; +https://gowithdme.com)', 'Accept-Language': 'id,en;q=0.8' } };
  try {
    if (platform === 'applemusic') {
      const id = (/\/artist\/(?:[^/]+\/)?(\d+)\/?$/.exec(u.pathname) || [])[1];
      if (!id) return gagal('Nomor artis Apple Music tidak ditemukan.');
      const cc = (/^\/([a-z]{2})\//.exec(u.pathname) || [])[1] || 'id';
      const r = await f('https://itunes.apple.com/lookup?id=' + id + '&country=' + cc, opt);
      if (!r.ok) return gagal('Apple tidak menjawab (HTTP ' + r.status + ').');
      const a = ((await r.json()).results || [])[0];
      return a && a.artistName ? nilai('Apple Music', a.artistName, nama, true) : gagal('Apple tidak menemukan data artis ini.');
    }
    const spotify = platform === 'spotify';
    const r = await f(spotify ? 'https://open.spotify.com/oembed?url=' + encodeURIComponent(u.href) : u.href, opt);
    if (r.status === 404 || r.status === 410) return hasil('salah', 'Halaman tidak ditemukan (HTTP ' + r.status + ').');
    if (!r.ok) return gagal('Halaman tidak bisa dibuka server (HTTP ' + r.status + ').');
    if (spotify) { const j = await r.json(); return j && j.title ? nilai('Spotify', j.title, nama, true) : gagal('Spotify tidak memberi nama artis.'); }
    if (r.url && !aman(platform, r.url)) return gagal('Halaman dialihkan ke alamat lain.');
    if (r.url && /\/(accounts\/login|login|consent)/i.test(new URL(r.url).pathname)) return gagal('Halaman meminta login.');
    const j = judul(await awal(r));
    if (!j || GENERIK.test(j)) return gagal('Nama pada halaman tidak terbaca (kemungkinan diblokir).');
    /* Akun dalam kurung dibuang: yang dinilai nama tampilannya. Halaman biasa tidak pernah divonis "salah" dari judul saja. */
    return nilai('Halaman', j.replace(/\(@[^)]*\)/g, '').trim(), nama, false);
  } catch (e) { return gagal('Server gagal membuka halaman.'); } finally { clearTimeout(t); }
}

export async function artisCek(request, env, deps = {}) {
  const origin = request.headers.get('Origin') || '';
  const h = { 'Access-Control-Allow-Origin': ADMIN_ORIGIN, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
  const out = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: h });
  if (origin !== ADMIN_ORIGIN) return new Response(null, { status: 403 });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
  if (request.method !== 'POST') return out({ code: 'method', message: 'Gunakan POST.' }, 405);
  if (!(await (deps.owner || isOwner)(request, env))) return out({ code: 'owner', message: 'Khusus Pemilik.' }, 403);
  let d; try { d = JSON.parse((await request.text()).slice(0, 6000)); } catch (e) { d = null; }
  const nama = String((d && d.name) || '').trim().slice(0, 80);
  if (nama.length < 2 || !Array.isArray(d.links)) return out({ code: 'bad', message: 'Permintaan tidak valid.' }, 400);
  const hasilCek = await Promise.all(d.links.slice(0, 10).map(async (l) => {
    const p = String((l && l.platform) || ''), url = String((l && l.url) || '');
    return { url, ...(await cekSatu(p, url, nama, deps.fetch || fetch)) };
  }));
  return out({ ok: true, hasil: hasilCek });
}
