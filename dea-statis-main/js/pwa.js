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
