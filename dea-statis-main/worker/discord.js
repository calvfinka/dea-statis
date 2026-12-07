/* Integrasi Discord: perintah slash /dea tanya (server GoWithDME, channel #dea-ai).
   Discord memanggil POST /discord (Interactions Endpoint). Tidak ada bot yang selalu hidup:
   1) tanda tangan Ed25519 DIVERIFIKASI dulu (DISCORD_PUBLIC_KEY); tanpa itu semua permintaan ditolak;
   2) Worker menjawab cepat "Dea lagi mikir..." (type 5), lalu jawaban asli dikirim ke Discord lewat ctx.waitUntil;
   3) pertanyaan dijawab oleh mesin Dea yang SAMA dengan ai.gowithdme.com (persona, data event, batas pemakaian). Tiap pengguna Discord
      mendapat jatah tamu sendiri (kunci "dc-<id Discord>"), jadi tidak bisa menghabiskan kuota orang lain;
   4) obrolan Discord TIDAK masuk log obrolan situs dan TIDAK memakai memori akun (jalur tanpa token login);
   5) mention @everyone/@here/peran dimatikan (allowed_mentions kosong).
   Secret Worker: DISCORD_PUBLIC_KEY (wajib). Opsional: DISCORD_CHANNEL_IDS (id channel dipisah koma; kosong = semua channel).
   Perintah didaftarkan dengan scripts/discord-register.mjs. */

const MAKS_TANYA = 500, MAKS_BALAS = 1900, TOLERANSI_DETIK = 300;
const hex = (s) => { const m = String(s || '').match(/^[0-9a-fA-F]+$/) && String(s).length % 2 === 0 ? String(s).match(/../g) : null; return m ? Uint8Array.from(m.map((h) => parseInt(h, 16))) : null; };

export async function verifikasi(body, sig, ts, publicKeyHex) {
  const k = hex(publicKeyHex), s = hex(sig);
  if (!k || !s || !ts) return false;
  const data = new TextEncoder().encode(String(ts) + body);
  for (const algo of [{ name: 'Ed25519' }, { name: 'NODE-ED25519', namedCurve: 'NODE-ED25519' }]) {
    try {
      const key = await crypto.subtle.importKey('raw', k, algo, false, ['verify']);
      return await crypto.subtle.verify(algo, key, s, data);
    } catch (e) { /* coba nama algoritma berikutnya */ }
  }
  return false;
}

const res = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });
const pribadi = (content) => res({ type: 4, data: { content, flags: 64, allowed_mentions: { parse: [] } } });

/* Ambil teks pertanyaan dari opsi perintah (mendukung /dea tanya pertanyaan:... maupun opsi langsung). */
export function ambilPertanyaan(data) {
  const cari = (opts) => { for (const o of opts || []) { if (o.type === 3 && typeof o.value === 'string') return o.value; const d = cari(o.options); if (d != null) return d; } return null; };
  return cari(data && data.options);
}

export function bersihkanBalasan(teks) {
  let t = String(teks || '').replace(/\r/g, '').replace(/@(everyone|here)/gi, '@\u200b$1').trim();
  if (t.length > MAKS_BALAS) t = t.slice(0, MAKS_BALAS).replace(/\s+\S*$/, '') + '…';
  return t || 'Dea lagi bengong, coba tanya lagi ya.';
}

async function jawab(inter, env, deps) {
  const f = deps.fetch || ((...a) => fetch(...a));
  const uid = (inter.member && inter.member.user && inter.member.user.id) || (inter.user && inter.user.id) || 'x';
  const q = String(ambilPertanyaan(inter.data) || '').replace(/\s+/g, ' ').trim().slice(0, MAKS_TANYA);
  const origin = String(env.ALLOWED_ORIGINS || 'https://ai.gowithdme.com').split(',')[0].trim();
  let isi;
  try {
    const req = new Request('https://dea.internal/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: origin, 'CF-Connecting-IP': 'dc-' + String(uid).replace(/[^0-9a-z]/gi, '').slice(0, 30) },
      body: JSON.stringify({ mode: 'ngobrol', history: [{ role: 'user', content: q }], stream: false, web: false })
    });
    const r = await deps.chat(req);
    const j = await r.json().catch(() => ({}));
    if (r.status === 200 && j && j.text) isi = bersihkanBalasan(j.text);
    else if (r.status === 429 || r.status === 413) isi = bersihkanBalasan(j.message || 'Jatah kamu lagi habis, coba lagi nanti ya.');
    else isi = 'Dea lagi gangguan nih, coba lagi sebentar ya.';
  } catch (e) {
    console.error('DISCORD_JAWAB_FAIL ' + String(e && e.message).slice(0, 120));
    isi = 'Dea lagi gangguan nih, coba lagi sebentar ya.';
  }
  const kutip = '> ' + q.replace(/@/g, '@\u200b').slice(0, 200) + '\n';
  const url = 'https://discord.com/api/v10/webhooks/' + encodeURIComponent(inter.application_id) + '/' + encodeURIComponent(inter.token) + '/messages/@original';
  const out = await f(url, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: (kutip + isi).slice(0, 2000), allowed_mentions: { parse: [] } }) });
  if (out && out.ok === false) console.error('DISCORD_PATCH_FAIL ' + out.status);
}

export async function discordHandler(request, env, ctx, deps = {}) {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  if (!env.DISCORD_PUBLIC_KEY) return res({ code: 'nokey', message: 'DISCORD_PUBLIC_KEY belum diisi di Worker.' }, 503);
  const body = await request.text();
  const ts = request.headers.get('X-Signature-Timestamp') || '', sig = request.headers.get('X-Signature-Ed25519') || '';
  const now = deps.now ? deps.now() : Date.now() / 1000;
  if (!(Math.abs(now - Number(ts)) <= TOLERANSI_DETIK) || !(await verifikasi(body, sig, ts, env.DISCORD_PUBLIC_KEY))) return new Response('Tanda tangan tidak valid.', { status: 401 });
  let inter; try { inter = JSON.parse(body); } catch (e) { return new Response('Bad request', { status: 400 }); }
  if (inter.type === 1) return res({ type: 1 });
  if (inter.type !== 2 || !inter.data || inter.data.name !== 'dea') return pribadi('Perintah itu belum dikenal Dea.');
  const boleh = String(env.DISCORD_CHANNEL_IDS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (boleh.length && !boleh.includes(String(inter.channel_id))) return pribadi('Pakai /dea di channel ' + (/^\d+$/.test(boleh[0]) ? '<#' + boleh[0] + '>' : 'Dea AI') + ' ya, biar rapi.');
  const q = String(ambilPertanyaan(inter.data) || '').trim();
  if (!q) return pribadi('Tanya apa dong? Isi pertanyaannya dulu ya.');
  if (q.length > MAKS_TANYA) return pribadi('Pertanyaanmu kepanjangan (maks ' + MAKS_TANYA + ' karakter). Singkatin dulu ya.');
  const kerja = jawab(inter, env, deps).catch((e) => console.error('DISCORD_RUN_FAIL ' + String(e && e.message).slice(0, 120)));
  if (ctx && ctx.waitUntil) ctx.waitUntil(kerja); else await kerja;
  return res({ type: 5 });
}
