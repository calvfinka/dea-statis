// functions/kirim-event.js — kirim event BARU dari Supabase ke channel Discord GoWithDME.
// Dipanggil berkala (GitHub Actions): POST /kirim-event   Header: Authorization: Bearer <CRON_SECRET>
// Uji tanpa mengirim apa pun: POST /kirim-event?dry=1
//
// Env wajib : CRON_SECRET, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
// Otomatis  : DISCORD_BOT_TOKEN -> bot mencari channel BERDASARKAN NAMA di server (tanpa webhook/ID):
//             new-event (semua event), konser (konser+festival), naik-gunung (naikgunung),
//             dan channel kota dengan nama = slug kota (jakarta, bandung, semarang, ...).
// Opsional  : DISCORD_GUILD_ID (kalau bot ada di banyak server), dan webhook per channel
//             (DISCORD_WEBHOOK_NEW_EVENT, _KONSER, _NAIKGUNUNG, DISCORD_WEBHOOK_KOTA_<SLUG>);
//             kalau webhook ada untuk suatu channel, webhook dipakai (bukan bot) agar tidak dobel.

const SITE = 'https://gowithdme.com';
const DISCORD = 'https://discord.com/api/v10';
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

// ---------- peta channel (nama -> id), di-cache 10 menit ----------
let cache = { at: 0, map: null };

async function petaChannel(env) {
  if (!env.DISCORD_BOT_TOKEN) return {};
  if (cache.map && Date.now() - cache.at < 600000) return cache.map;
  try {
    const H = { Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN };
    let gid = env.DISCORD_GUILD_ID;
    if (!gid) {
      const r = await fetch(DISCORD + '/users/@me/guilds', { headers: H, signal: AbortSignal.timeout(8000) });
      if (!r.ok) return {};
      const gs = await r.json();
      const g = gs.find((x) => /gowithdme/i.test(x.name)) || (gs.length === 1 ? gs[0] : null);
      if (!g) return {};
      gid = g.id;
    }
    const r2 = await fetch(`${DISCORD}/guilds/${gid}/channels`, { headers: H, signal: AbortSignal.timeout(8000) });
    if (!r2.ok) return {};
    const chs = await r2.json();
    const map = {};
    for (const c of chs) {
      if (c.type === 0 || c.type === 5) map[String(c.name).toLowerCase().replace(/^[^a-z0-9]+/, '')] = c.id;
    }
    cache = { at: Date.now(), map };
    return map;
  } catch (_) {
    return {};
  }
}

const webhookEnv = (k, env) => {
  if (k === 'new-event') return env.DISCORD_WEBHOOK_NEW_EVENT;
  if (k === 'konser') return env.DISCORD_WEBHOOK_KONSER;
  if (k === 'naik-gunung') return env.DISCORD_WEBHOOK_NAIKGUNUNG;
  return env['DISCORD_WEBHOOK_KOTA_' + String(k).toUpperCase().replace(/[^A-Z0-9]/g, '')];
};

function targetUntuk(e, env, peta) {
  const keys = ['new-event'];
  if (e.category === 'konser' || e.category === 'festival') keys.push('konser');
  if (e.category === 'naikgunung') keys.push('naik-gunung');
  if (e.city_slug) keys.push(String(e.city_slug).toLowerCase());
  const out = [];
  for (const k of [...new Set(keys)]) {
    const wh = webhookEnv(k, env);
    if (wh) out.push({ nama: k, via: 'webhook', url: wh });
    else if (peta[k]) out.push({ nama: k, via: 'bot', id: peta[k] });
  }
  return out;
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

async function kirimKe(t, embed, env) {
  if (t.via === 'webhook') {
    const r = await fetch(t.url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'Dea', embeds: [embed], allowed_mentions: { parse: [] } }),
      signal: AbortSignal.timeout(10000),
    });
    return r.ok;
  }
  const r = await fetch(`${DISCORD}/channels/${t.id}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN },
    body: JSON.stringify({ embeds: [embed], allowed_mentions: { parse: [] } }),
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

  const peta = await petaChannel(env);

  if (dry) {
    return json({
      dry: true,
      channel_terbaca_bot: Object.keys(peta).length,
      antrean: antrean.map((e) => ({ title: e.title, kota: e.city_name, target: targetUntuk(e, env, peta).map((t) => t.nama + '(' + t.via + ')') })),
    });
  }

  const hasil = [];
  for (const e of antrean) {
    const targets = targetUntuk(e, env, peta);
    let ok = 0;
    const gagal = [];
    for (const t of targets) {
      try { if (await kirimKe(t, embedEvent(e), env)) ok++; else gagal.push(t.nama); } catch (_) { gagal.push(t.nama); }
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
    hasil.push({ title: e.title, dikirim_ke: ok, dari: targets.length, ...(gagal.length ? { gagal } : {}) });
  }
  return json({ diproses: hasil.length, hasil });
}

// Halaman cek status (bisa dibuka di browser): GET /kirim-event
// Tidak menampilkan isi secret. HAPUS fungsi ini setelah semuanya jalan.
export async function onRequestGet({ env }) {
  const peta = await petaChannel(env);
  return json({
    versi: 'v4-bot-otomatis',
    cron_secret_terbaca: !!env.CRON_SECRET,
    supabase_url: !!env.SUPABASE_URL,
    supabase_service_role_key: !!env.SUPABASE_SERVICE_ROLE_KEY,
    bot_token: !!env.DISCORD_BOT_TOKEN,
    channel_terbaca_bot: Object.keys(peta).length,
    channel_ditemukan: ['new-event', 'konser', 'naik-gunung', 'jakarta', 'bandung', 'semarang', 'yogyakarta', 'bogor', 'malang', 'surabaya'].filter((k) => peta[k]),
    webhook_new_event: !!env.DISCORD_WEBHOOK_NEW_EVENT,
  });
}
