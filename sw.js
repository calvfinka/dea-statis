/* Service worker Dea: hanya membuat tampilan terbuka cepat dan tetap tampil saat sinyal buruk.
   Tidak menyentuh permintaan ke Worker/Supabase (beda domain). Naikkan CACHE bila ingin membuang cache lama. */
const CACHE = "dea-shell-v2";
self.addEventListener("install", (e) => { self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || u.pathname === "/sw.js") return;
  if (r.mode === "navigate") { /* halaman: jaringan dulu, cadangan dari cache */
    e.respondWith(fetch(r).then((res) => { const c = res.clone(); caches.open(CACHE).then((x) => x.put(r, c)); return res; })
      .catch(() => caches.match(r).then((m) => m || caches.match("/"))));
    return;
  }
  if (/\.(css|js|png|svg|jpg|webp|woff2?)$/.test(u.pathname)) { /* aset: cache dulu, segarkan di belakang */
    e.respondWith(caches.open(CACHE).then((x) => x.match(r).then((m) => {
      const net = fetch(r).then((res) => { if (res.ok) x.put(r, res.clone()); return res; }).catch(() => m);
      return m || net;
    })));
  }
});
