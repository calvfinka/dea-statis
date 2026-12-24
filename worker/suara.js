/* Suara Dea: Gemini TTS (utama) lalu Google Cloud Chirp 3 HD (cadangan).
   Akun login: audio disimpan di bucket privat Supabase "dea-suara", namanya dicatat di ai_messages.suara ({"0":"0-gemini.wav"}). */
import { identify, charge, refund, quotaHeaders, denyMessage } from './guard.js';

const GEMINI_TTS = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'];
export const CHIRP = 'id-ID-Chirp3-HD-Leda';
const BUCKET = 'dea-suara';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NAMA = /^[0-7]-(gemini\.(wav|mp3)|chirp\.mp3)$/;
const MIME = { wav: 'audio/wav', mp3: 'audio/mpeg' };
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const bersihkan = (t) => String(t || '').replace(/<!--[\s\S]*?-->/g, '').replace(/[*_`#<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 700);

async function kirim(url, headers, body) {
  return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
}

/* Gaya suara ditentukan dari teksnya, jadi teks sama = suara sama (cocok dengan simpanan bersama). */
export const gayaSuara = (t) => /sedih|maaf|capek|nangis|berat|pelan-pelan|dokter|bidan|darurat/i.test(t) ? 'soft, calm, gentle'
  : /wkwk|haha|hehe|sayang|\bbeb\b|ihh|😜|😘|😆|🤭/i.test(t) ? 'playful, teasing, cute' : 'casual, warm, cheerful';

/* MP3 jauh lebih kecil daripada WAV (suara dan modelnya sama). Bila API menolak MP3 (400), ulang dengan format bawaan (WAV). */
const MP3 = { responseFormat: { audio: { mimeType: 'AUDIO_MP3', bitRate: 48000 } } };
const jenis = (b) => (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 ? 'wav' : 'mp3'); // "RIFF" = WAV

export async function geminiSuara(env, text) {
  if (!env.GEMINI_API_KEY) return null;
  for (const model of new Set([env.GEMINI_TTS_MODEL || GEMINI_TTS[0], GEMINI_TTS[1]])) {
    try {
      const minta = (format) => kirim('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', { 'x-goog-api-key': env.GEMINI_API_KEY }, {
        contents: [{ role: 'user', parts: [{ text, speech_metadata: { style: gayaSuara(text) } }] }],
        generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { voice: env.GEMINI_VOICE || 'Leda' } }, ...format },
      });
      let r = await minta(MP3);
      if (r.status === 400) { console.error('TTS_MP3_DITOLAK', model); r = await minta({}); }
      if (!r.ok) { console.error('TTS_FAIL gemini', model, r.status); continue; }
      const j = await r.json();
      const bytes = b64(j.candidates[0].content.parts[0].inlineData.data);
      return { mesin: 'gemini', ext: jenis(bytes), bytes };
    } catch (e) { console.error('TTS_FAIL gemini', model, e && e.message); }
  }
  return null;
}

export async function chirpSuara(env, text) {
  if (!env.GOOGLE_TTS_API_KEY) return null;
  try {
    const r = await kirim('https://texttospeech.googleapis.com/v1/text:synthesize', { 'x-goog-api-key': env.GOOGLE_TTS_API_KEY }, {
      input: { text }, voice: { languageCode: 'id-ID', name: CHIRP }, audioConfig: { audioEncoding: 'MP3' },
    });
    if (!r.ok) { console.error('TTS_FAIL chirp', r.status); return null; }
    return { mesin: 'chirp', ext: 'mp3', bytes: b64((await r.json()).audioContent) };
  } catch (e) { console.error('TTS_FAIL chirp', e && e.message); return null; }
}

const sb = (env, path, o = {}) => fetch(String(env.SUPABASE_URL).replace(/\/+$/, '') + path, {
  ...o, headers: { apikey: env.SUPABASE_SERVICE_KEY, Authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY, ...o.headers }, signal: AbortSignal.timeout(10000),
});

/* Simpanan bersama: suara Gemini yang pernah jadi disimpan permanen, dipakai ulang untuk teks yang sama persis
   (semua pengguna, termasuk tamu) tanpa memanggil Gemini dan tanpa memotong jatah. Nama berkas = hash suara + teks. */
async function kunciBersama(env, text, ext) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode((env.GEMINI_VOICE || 'Leda') + '\n' + text));
  return `/storage/v1/object/${BUCKET}/_bersama/${[...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, '0')).join('')}.${ext}`;
}
// MP3 dulu, lalu WAV lama yang sudah tersimpan.
async function ambilBersama(env, text) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY) return null;
  for (const ext of ['mp3', 'wav']) {
    try {
      const r = await sb(env, await kunciBersama(env, text, ext));
      if (r.ok) return { body: r.body, ext };
    } catch (e) { return null; }
  }
  return null;
}
async function simpanBersama(env, text, audio) {
  if (audio.mesin !== 'gemini' || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY) return;
  try {
    const r = await sb(env, await kunciBersama(env, text, audio.ext), { method: 'POST', headers: { 'Content-Type': MIME[audio.ext], 'x-upsert': 'true' }, body: audio.bytes });
    if (!r.ok) console.error('SUARA_BERSAMA', r.status);
  } catch (e) { console.error('SUARA_BERSAMA', e && e.message); }
}

/* Pesan milik pengguna ini, atau null (bukan miliknya, belum tersimpan, kolom belum dibuat). */
async function pesanMilik(env, uid, msgId) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY || !UUID.test(msgId || '')) return null;
  try {
    const r = await sb(env, '/rest/v1/ai_messages?select=id,suara,ai_chats!inner(user_id)&id=eq.' + msgId + '&ai_chats.user_id=eq.' + encodeURIComponent(uid));
    if (!r.ok) { console.error('SUARA_DB', r.status); return null; }
    return (await r.json())[0] || null;
  } catch (e) { return null; }
}

async function simpan(env, uid, row, part, audio) {
  const nama = part + '-' + audio.mesin + '.' + audio.ext;
  try {
    const up = await sb(env, `/storage/v1/object/${BUCKET}/${uid}/${row.id}/${nama}`, { method: 'POST', headers: { 'Content-Type': MIME[audio.ext], 'x-upsert': 'true' }, body: audio.bytes });
    if (!up.ok) { console.error('SUARA_SIMPAN', up.status); return false; }
    const p = await sb(env, '/rest/v1/ai_messages?id=eq.' + row.id, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ suara: { ...row.suara, [part]: nama } }) });
    return p.ok;
  } catch (e) { console.error('SUARA_SIMPAN', e && e.message); return false; }
}

export async function layaniSuara(request, env, data, origin, { json, cors }) {
  const gagal = () => json({ code: 'novoice', message: 'Suara lagi nggak bisa. Dea tetap jawab lewat teks.' }, 503, origin);
  const audioRes = (body, mime, mesin, tersimpan, extra) => new Response(body, { status: 200, headers: { 'Content-Type': mime, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Suara-Mesin': mesin, 'X-Suara-Simpan': tersimpan ? '1' : '0', ...cors(origin), ...extra } });
  const who = await identify(request, env);
  const uid = who.kind === 'user' ? who.id.slice(2) : null;
  const part = Number.isInteger(data.part) && data.part >= 0 && data.part < 8 ? data.part : 0;
  const row = uid ? await pesanMilik(env, uid, data.msgId) : null;
  const lama = row && row.suara && row.suara[part];
  const ulang = data.ulang === true && /chirp/.test(lama || '');

  if (lama && NAMA.test(lama) && !ulang) {
    const r = await sb(env, `/storage/v1/object/${BUCKET}/${uid}/${row.id}/${lama}`).catch(() => null);
    if (r && r.ok) return audioRes(r.body, MIME[lama.split('.')[1]], lama.includes('chirp') ? 'chirp' : 'gemini', true);
    // Berkas tercatat tapi tidak terbaca: jangan bikin ulang diam-diam kalau Storage yang gangguan.
    if (!r || (r.status !== 404 && r.status !== 400)) return gagal();
  }

  const text = bersihkan(data.text);
  if (!text) return gagal();
  // tersimpan=false: perangkat ikut menyimpan salinannya di IndexedDB.
  const bersama = await ambilBersama(env, text);
  if (bersama) return audioRes(bersama.body, MIME[bersama.ext], 'gemini', false);
  if (!(env.GEMINI_API_KEY || env.GOOGLE_TTS_API_KEY)) return gagal();
  const used = await charge(env, who, 1);
  if (!used.ok) return json({ code: used.reason, message: denyMessage(used, who.kind) }, 429, origin, quotaHeaders(used));
  // Buat ulang hanya dengan Gemini: kalau gagal, berkas Chirp lama tetap dipakai.
  const audio = (await geminiSuara(env, text)) || (ulang ? null : await chirpSuara(env, text));
  if (!audio) { await refund(env, who, 1); return gagal(); }
  await simpanBersama(env, text, audio);
  const tersimpan = row ? await simpan(env, uid, row, part, audio) : false;
  return audioRes(audio.bytes, MIME[audio.ext], audio.mesin, tersimpan, quotaHeaders(used));
}
