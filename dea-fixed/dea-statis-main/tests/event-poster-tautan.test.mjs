/* Uji baca tautan tanpa unggah: node worker/event-poster-tautan.test.mjs */
import { bacaTautan, buildPoster, kodeIg } from '../worker/event-poster.js';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('GAGAL  ' + m); } else console.log('ok     ' + m); };
const mk = (map) => async (url) => { const k = Object.keys(map).find((x) => url.startsWith(x)); if (!k) return new Response('x', { status: 404 }); return new Response(map[k].body, { status: 200, headers: { 'content-type': map[k].type } }); };
ok(kodeIg(new URL('https://www.instagram.com/p/ABC12345/')) === 'ABC12345' && kodeIg(new URL('https://www.instagram.com/reel/XYZ98765/')) === 'XYZ98765', 'kode postingan IG terbaca');
ok((await bacaTautan('https://cdn.test/p.jpg', { fetch: mk({}) })).image === 'https://cdn.test/p.jpg', 'tautan gambar langsung dipakai apa adanya');
const ig = mk({ 'https://www.instagram.com/p/ABC12345/embed': { type: 'text/html', body: '<img class="EmbeddedMediaImage" src="https://scontent.cdninstagram.com/a.jpg?x=1&amp;y=2"><div class="Caption"><a>kotahits</a> Night Market 12 Desember<br/>HTM Rp25.000<div class="CaptionComments"></div></div><span class="UsernameText">kotahits</span>' }, 'https://www.instagram.com/p/ABC12345': { type: 'text/html', body: '<html>login</html>' } });
const r = await bacaTautan('https://www.instagram.com/p/ABC12345/', { fetch: ig });
ok(r && r.image === 'https://scontent.cdninstagram.com/a.jpg?x=1&y=2' && /Night Market/.test(r.caption) && r.handle === 'kotahits', 'IG: cadangan halaman embed memberi gambar, keterangan, akun');
ok((await bacaTautan('http://x.test/a', { fetch: mk({}) })) === null, 'http biasa ditolak');
const f = mk({ 'https://e.test/': { type: 'text/html', body: '<meta property="og:image" content="https://e.test/i.jpg"><meta property="og:title" content="Fest (@abc) on Instagram">' } });
const deps = { fetch: f, gambar: async () => ({ type: 'image/jpeg', buf: new Uint8Array([0xff, 0xd8, 1, 2, 3]) }), vision: async () => JSON.stringify({ teks: 'BANDUNG NIGHT MARKET 12 DESEMBER 2026 Festival Bandung HTM Rp25.000 Gasibu Kota Hits', event: { title: 'Bandung Night Market', category: 'festival', city: 'Bandung', start: '2026-12-12', end: '', venue: 'Gasibu', price: 'Rp25.000', organizer: 'Kota Hits', genre: '', lineup: '', description: '', ticket_url: '' } }) };
const j = await buildPoster({ today: '2026-12-02', link: 'https://e.test/', cities: [{ id: 1, name: 'Bandung' }], existing: [], style: [] }, {}, deps);
ok(j.ok && j.event.status === 'draft' && j.event.posters[0] === 'https://e.test/i.jpg' && j.event.source_ig === 'abc', 'hanya tautan -> event draft + poster dari og:image + akun IG');
let n = 0;
const k = await buildPoster({ today: '2026-12-02', link: 'https://e.test/', cities: [{ id: 1, name: 'Bandung' }] }, {}, { ...deps, vision: async () => { n++; throw new Error('HTTP 429'); } });
ok(!k.ok && n === 2 && /429/.test(k.message), 'model gagal -> diulang sekali, alasan singkat ditampilkan');
console.log(bad ? '\nAda yang gagal.' : '\nSemua lolos.'); process.exit(bad ? 1 : 0);
