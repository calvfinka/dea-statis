/* Skrip awal (sinkron, di <head>): tema gelap tanpa kedip + noindex untuk tautan ?q=.
   Dipisah dari HTML supaya Content-Security-Policy bisa melarang skrip inline (lihat _headers). */
(function () {
  try {
    var t = localStorage.getItem("dea-theme");
    var dark = t === "dark" || (t !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
    if (dark) document.documentElement.classList.add("dark");
  } catch (e) {}
  try {
    /* Tautan dengan ?q= (dari search.gowithdme.com) berisi pertanyaan seseorang: jangan diindeks. */
    if (/[?&]q=/.test(location.search)) {
      var m = document.querySelector('meta[name="robots"]');
      if (m) m.setAttribute("content", "noindex, follow");
    }
  } catch (e) {}
})();
