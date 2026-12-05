// functions/kirim-event.js — kirim event BARU dari Supabase ke channel Discord GoWithDME.
// Dipanggil berkala (GitHub Actions) dengan: POST /kirim-event   Header: Authorization: Bearer <CRON_SECRET>
// Uji tanpa mengirim apa pun: POST /kirim-event?dry=1
//
// Env wajib : CRON_SECRET, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
// Env webhook (isi yang kamu pakai; minimal satu):
//   DISCORD_WEBHOOK_NEW_EVENT        -> #new-event (semua event baru)
//   DISCORD_WEBHOOK_KONSER           -> #konser    (kategori konser & festival)
//   DISCORD_WEBHOOK_NAIKGUNUNG       -> #naik-gunung (kategori naikgunung)
//   DISCORD_WEBHOOK_KOTA_<SLUG>      -> channel kota, mis. DISCORD_WEBHOOK_KOTA_JAKARTA, _BANDUNG, _YOGYAKARTA

const SITE = 'https://gowithdme.com';
const MAKS_PER_RUN = 5;

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj, null, 2), { status, headers: { 'Content-Type': 'application/json' } });

const sama = (a, b) => {
  a = String(a || ''); b = String(b || '');
  if (!a || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};

const tgl = (s) => {
  if (!s) return null;
  const d = new Date(String(s).slice(0, 10) + 'T12:00:00Z');
  if (isNaN(d)) return null;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
};

const potong = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };

function webhookUntuk(e, env) {
  const urls = [];
  if (env.DISCORD_WEBHOOK_NEW_EVENT) urls.push(env.DISCORD_WEBHOOK_NEW_EVENT);
  if ((e.category === 'konser' || e.category === 'festival') && env.DISCORD_WEBHOOK_KONSER) urls.push(env.DISCORD_WEBHOOK_KONSER);
  if (e.category === 'naikgunung' && env.DISCORD_WEBHOOK_NAIKGUNUNG) urls.push(env.DISCORD_WEBHOOK_NAIKGUNUNG);
  if (e.city_slug) {
    const k = 'DISCORD_WEBHOOK_KOTA_' + String(e.city_slug).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (env[k]) urls.push(env[k]);
  }
  return [...new Set(urls)];
}

function embedEvent(e) {
  const mulai = tgl(e.event_date), selesai = tgl(e.end_date);
  const baris = [];
  if (mulai) baris.push('📅 ' + mulai + (selesai && selesai !== mulai ? ' – ' + selesai : ''));
  if (e.venue || e.city_name) baris.push('📍 ' + [e.venue, e.city_name].filter(Boolean).join(', '));
  if (e.category === 'naikgunung') {
    const g = [e.mountain, e.altitude_mdpl ? e.altitude_mdpl + ' mdpl' : null, e.difficulty].filter(Boolean).join(' · ');
    if (g) baris.push('⛰️ ' + g);
  }
  if (e.price_label) baris.push('🎟️ ' + e.price_label);
  if (e.lineup) baris.push('🎤 ' + potong(e.lineup, 300));
  baris.push('\n🔗 ' + SITE + '/id/e/' + encodeURIComponent(e.slug));

  const emb = {
    title: potong(e.title, 250),
    url: SITE + '/id/e/' + encodeURIComponent(e.slug),
    description: baris.join('\n').slice(0, 3500),
    color: e.category === 'naikgunung' ? 0x2ecc71 : 0xe0287a,
    footer: { text: 'GoWithDME · event baru' },
  };
  if (e.poster_url && /^https:\/\//.test(e.poster_url)) emb.image = { url: e.poster_url };
  return emb;
}

async function kirimKe(url, embed) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'Dea', embeds: [embed], allowed_mentions: { parse: [] } }),
    signal: AbortSignal.timeout(10000),
  });
  return r.ok;
}

export async function onRequestPost({ request, env }) {
  const auth = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!env.CRON_SECRET) return new Response('CRON_SECRET belum terbaca di server (cek Variables Production + retry deployment)', { status: 503 });
  if (!sama(auth, env.CRON_SECRET)) return new Response('unauthorized', { status: 401 });
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return json({ error: 'SUPABASE env kosong' }, 500);

  const dry = new URL(request.url).searchParams.get('dry') === '1';
  const base = env.SUPABASE_URL.replace(/\/$/, '') + '/rest/v1';
  const h = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY, 'Content-Type': 'application/json' };

  let antrean;
  try {
    const r = await fetch(base + '/rpc/discord_antrean_event', {
      method: 'POST', headers: h, body: JSON.stringify({ p_limit: MAKS_PER_RUN }), signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) return json({ error: 'supabase', status: r.status, detail: (await r.text()).slice(0, 500) }, 502);
    antrean = await r.json();
  } catch (e) {
    return json({ error: 'supabase fetch: ' + e.message }, 502);
  }
  if (!Array.isArray(antrean)) antrean = [];

  if (dry) return json({ dry: true, antrean: antrean.map((e) => ({ title: e.title, category: e.category, kota: e.city_name, webhook: webhookUntuk(e, env).length })) });

  const hasil = [];
  for (const e of antrean) {
    const targets = webhookUntuk(e, env);
    let ok = 0;
    for (const u of targets) {
      try { if (await kirimKe(u, embedEvent(e))) ok++; } catch (_) { /* lanjut */ }
      await new Promise((r) => setTimeout(r, 400));
    }
    if (ok > 0) {
      try {
        await fetch(base + '/discord_event_sent', {
          method: 'POST', headers: { ...h, Prefer: 'resolution=ignore-duplicates,return=minimal' },
          body: JSON.stringify({ event_id: e.id }), signal: AbortSignal.timeout(10000),
        });
      } catch (_) { /* akan dicoba lagi di putaran berikutnya */ }
    }
    hasil.push({ title: e.title, dikirim_ke: ok, dari: targets.length });
  }
  return json({ diproses: hasil.length, hasil });
}

// Halaman cek status (bisa dibuka di browser): GET /kirim-event
// Tidak menampilkan isi secret. HAPUS fungsi ini setelah semuanya jalan.
export async function onRequestGet({ env }) {
  return json({
    versi: 'v3-status',
    cron_secret_terbaca: !!env.CRON_SECRET,
    panjang_cron_secret: env.CRON_SECRET ? String(env.CRON_SECRET).length : 0,
    supabase_url: !!env.SUPABASE_URL,
    supabase_service_role_key: !!env.SUPABASE_SERVICE_ROLE_KEY,
    webhook_new_event: !!env.DISCORD_WEBHOOK_NEW_EVENT,
    webhook_konser: !!env.DISCORD_WEBHOOK_KONSER,
    webhook_naikgunung: !!env.DISCORD_WEBHOOK_NAIKGUNUNG,
  });
}
