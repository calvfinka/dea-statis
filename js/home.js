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

  /* ---- jalan pintas: 4 pertanyaan awal yang paling relevan dengan Dea (gunung, konser, trip, curhat). Ketuk = kirim; hilang setelah obrolan dimulai. ---- */
  var form = $("demo-form");
  if (form && !$("h-chips")) {
    var CH = EN
      ? [["Hiking", "Plan an easy 2-day hike for a beginner"], ["Concerts", "How do I plan a night out at a concert without overspending?"], ["Trips", "Plan a relaxed 3-day trip to Yogyakarta"], ["Just talk", "I'm tired today, can I vent for a bit?"]]
      : [["Gunung", "Susunin rencana naik gunung 2 hari buat pemula"], ["Konser", "Gimana cara nonton konser tanpa bikin dompet jebol?"], ["Trip", "Bikinin itinerary Jogja 3 hari 2 malam yang santai"], ["Curhat", "Gue lagi capek banget hari ini, boleh curhat?"]];
    var ICONS = ["mountain", "music", "map", "heart"]; // ikon ada di sprite index.html
    var box = document.createElement("div");
    box.id = "h-chips"; box.className = "h-chips";
    box.setAttribute("role", "group"); box.setAttribute("aria-label", EN ? "Quick starts" : "Mulai cepat");
    CH.forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button"; b.title = c[1];
      var ic = ICONS[CH.indexOf(c)];
      if (ic) {
        var NS = "http://www.w3.org/2000/svg", sv = document.createElementNS(NS, "svg"), us = document.createElementNS(NS, "use");
        sv.setAttribute("class", "lu"); sv.setAttribute("aria-hidden", "true");
        us.setAttribute("href", "#l-" + ic); sv.appendChild(us); b.appendChild(sv);
      }
      var lb = document.createElement("span"); lb.textContent = c[0]; b.appendChild(lb);
      b.addEventListener("click", function () {
        ta.value = c[1];
        ta.dispatchEvent(new Event("input", { bubbles: true }));
        if (form.requestSubmit) form.requestSubmit(); else form.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
      });
      box.appendChild(b);
    });
    form.insertAdjacentElement("afterend", box);
  }
})();
