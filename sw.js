/* Service worker Dea. Hanya mengurus berkas dari domain sendiri; Worker/Supabase tidak disentuh. */
const CACHE = "dea-shell-v4";
const ASET = /\.(css|js|png|svg|jpg|webp|woff2?|webmanifest)$/;
const OFFLINE = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Dea</title><body style="font-family:system-ui;text-align:center;padding:20vh 24px"><h1>Sedang offline</h1><p>Sambungkan internet, lalu coba lagi.</p><p><a href="/">Coba lagi</a></p>';

async function simpan(req, res) {
  if (!res.ok || res.redirected) return;
  const c = await caches.open(CACHE), path = new URL(req.url || req, location.origin).pathname;
  await c.delete(req, { ignoreSearch: true }); /* buang versi lama */
  await c.put(req.mode === "navigate" ? path : req, res);
}
async function siapkan() {
  const res = await fetch("/", { cache: "no-cache" });
  if (!res.ok) return;
  const html = await res.clone().text();
  await simpan("/", res);
  const daftar = [...html.matchAll(/(?:href|src)="(\/?(?:css|js|assets)\/[^"]+)"/g)].map((m) => new URL(m[1], location.origin + "/").href);
  for (const n of ["ramah", "mikir"]) daftar.push(location.origin + "/assets/maskot/dea-" + n + ".svg");
  const c = await caches.open(CACHE);
  await Promise.allSettled(daftar.map((u) => c.add(u)));
}
self.addEventListener("install", (e) => { e.waitUntil(siapkan().catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || u.pathname === "/sw.js") return;
  if (r.mode === "navigate") { /* jaringan dulu; bila gagal atau lebih dari 5 detik, pakai cache */
    const net = fetch(r);
    e.waitUntil(net.then((res) => simpan(r, res.clone())).catch(() => {}));
    const cadangan = () => caches.match(u.pathname, { ignoreSearch: true });
    const lambat = new Promise((ok) => setTimeout(ok, 5000)).then(cadangan).then((m) => m || net);
    e.respondWith(Promise.race([net, lambat]).catch(async () =>
      (await cadangan()) || (await caches.match("/")) || new Response(OFFLINE, { headers: { "Content-Type": "text/html; charset=utf-8" } })));
    return;
  }
  if (ASET.test(u.pathname)) { /* cache dulu, segarkan di belakang */
    const net = fetch(r).then(async (res) => { await simpan(r, res.clone()); return res; });
    e.waitUntil(net.catch(() => {}));
    e.respondWith(caches.match(r).then((m) => m || net.catch(async () => (await caches.match(r, { ignoreSearch: true })) || Response.error())));
  }
});
