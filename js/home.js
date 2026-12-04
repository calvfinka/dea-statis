/* Halaman awal (versi minimal): logo, sapaan, dan kotak chat. Logika chat tetap di app.js.
   Memakai id lama (demo-form, demo-input, new-chat, open-voice, theme-home, [data-auth]). */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var app = $("home");
  var ta = $("demo-input");
  if (!app || !ta) return;
  var I = window.DeaI18n, EN = !!(I && I.lang === "en");
  var PLACE = I ? I.t("Tanya apa aja ke Dea...") : "Tanya apa aja ke Dea...";

  /* ---- sapaan: tamu "Hai, aku Dea"; setelah login "Selamat <waktu>, <nama>" ---- */
  var greet = $("h-greet");
  function waktu() { var h = new Date().getHours(); if (EN) return h < 4 ? "evening" : h < 12 ? "morning" : h < 18 ? "afternoon" : "evening"; return h < 4 ? "malam" : h < 11 ? "pagi" : h < 15 ? "siang" : h < 18 ? "sore" : "malam"; }
  function paintGreet() {
    if (!greet) return;
    var A = window.DeaAuth;
    var nm = window.DeaKenal ? window.DeaKenal.name() : "";
    if (nm) greet.textContent = EN ? "Hi " + nm + ", what would you like to ask today?" : "Halo " + nm + ", mau tanya apa hari ini?";
    else if (A && A.user) greet.textContent = (EN ? "Good " : "Selamat ") + waktu() + ", " + A.name();
    else greet.textContent = EN ? "Hi, I'm Dea" : "Hai, aku Dea";
  }
  if (window.DeaAuth && window.DeaAuth.onChange) window.DeaAuth.onChange(paintGreet);
  paintGreet();

  /* ---- kotak ketik ---- */
  function grow() { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 180) + "px"; }
  ta.addEventListener("input", grow);
  // app.js menimpa placeholder tiap render; kembalikan ke teks Dea
  function lockPlace() { if (ta.placeholder !== PLACE) ta.placeholder = PLACE; }
  new MutationObserver(lockPlace).observe(ta, { attributes: true, attributeFilter: ["placeholder"] });
  lockPlace();

  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === "i" || e.key === "I") && !app.hidden) { e.preventDefault(); ta.focus(); }
  });

  // kirim dari home = obrolan baru (klik #new-chat dulu, lalu app.js mengirim ke chat baru itu)
  document.addEventListener("submit", function (e) {
    if (e.target !== $("demo-form")) return;
    if (!ta.value.trim()) return;
    var nc = $("new-chat");
    if (nc) nc.click();
  }, true);
})();
