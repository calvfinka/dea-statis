/* PWA: daftarkan service worker + samakan warna bilah status dengan tema aplikasi. */
(function () {
  var meta = document.querySelector('meta[name="theme-color"]:not([media])');
  function sync() {
    var dark = document.documentElement.classList.contains("dark");
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) { m.setAttribute("content", dark ? "#1b1a18" : "#f0eee9"); });
  }
  sync();
  try { new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] }); } catch (e) {}
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", function () { navigator.serviceWorker.register("/sw.js").catch(function () {}); });
  }
})();

/* Tombol pasang aplikasi + penanda offline. */
(function () {
  var app = matchMedia("(display-mode: standalone)").matches || navigator.standalone || document.referrer.indexOf("android-app://") === 0;
  if (app) document.documentElement.classList.add("is-app");
  function el(tag, cls, teks) { var x = document.createElement(tag); x.className = cls; if (teks) x.textContent = teks; return x; }
  var off = el("div", "pwa-off", "Sedang offline. Pesan belum bisa dikirim.");
  off.setAttribute("role", "status");
  function cek() { off.hidden = navigator.onLine; }
  document.body.appendChild(off); cek();
  addEventListener("online", cek); addEventListener("offline", cek);

  var kotak;
  function ditolak() { try { return Date.now() - localStorage.getItem("dea_pasang") < 7 * 864e5; } catch (e) { return false; } }
  function tutup() { if (kotak) kotak.remove(); kotak = null; }
  function tawarkan(teks, pasang) {
    if (app || kotak || ditolak()) return;
    kotak = el("div", "pwa-pasang");
    kotak.appendChild(el("span", "", teks));
    if (pasang) { var y = el("button", "ya", "Pasang"); y.type = "button"; y.onclick = function () { tutup(); pasang(); }; kotak.appendChild(y); }
    var t = el("button", "", "Nanti"); t.type = "button";
    t.onclick = function () { try { localStorage.setItem("dea_pasang", Date.now()); } catch (e) {} tutup(); };
    kotak.appendChild(t); document.body.appendChild(kotak);
  }
  addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); tawarkan("Pasang Dea sebagai aplikasi", function () { e.prompt(); }); });
  addEventListener("appinstalled", tutup);
  if (/android/i.test(navigator.userAgent) && !/DeaApp/.test(navigator.userAgent)) tawarkan("Aplikasi Android Dea tersedia", function () { location.href = "/unduh/"; });
  if (/iphone|ipad|ipod/i.test(navigator.userAgent)) tawarkan("Pasang Dea: tekan Bagikan, lalu Tambah ke Layar Utama");
})();
