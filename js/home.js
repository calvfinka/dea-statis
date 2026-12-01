/* Halaman awal (tahap 1). Hanya mengurus tampilan home; logika chat tetap di app.js.
   Memakai id lama (demo-form, demo-input, new-chat, history, open-voice, theme-home, [data-auth]). */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var app = $("home");
  if (!app) return;
  var KEY = "dea-pack-v1";
  var PLACE = "Tanya apa aja ke Dea...";
  var narrow = function () { return window.matchMedia("(max-width: 860px)").matches; };
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  /* ---- sidebar: collapse (desktop) / drawer (HP) ---- */
  function setCollapsed(on) { app.classList.toggle("collapsed", on); if (!narrow()) store("dea-home-side", on ? "0" : "1"); }
  function openDrawer() { app.classList.add("drawer"); app.classList.remove("collapsed"); $("h-scrim").hidden = false; }
  function closeDrawer() { app.classList.remove("drawer"); app.classList.add("collapsed"); $("h-scrim").hidden = true; }
  if (narrow() || read("dea-home-side") === "0") app.classList.add("collapsed");
  $("h-collapse").addEventListener("click", function () { narrow() ? closeDrawer() : setCollapsed(true); });
  $("h-open").addEventListener("click", function () { narrow() ? openDrawer() : setCollapsed(false); });
  $("h-scrim").addEventListener("click", closeDrawer);
  window.addEventListener("resize", function () {
    if (!narrow()) { app.classList.remove("drawer"); $("h-scrim").hidden = true; app.classList.toggle("collapsed", read("dea-home-side") === "0"); }
    else if (!app.classList.contains("drawer")) app.classList.add("collapsed");
  });

  /* ---- menu ---- */
  function focusInput() { var t = $("demo-input"); t.focus(); }
  $("h-newchat").addEventListener("click", function () { if (narrow()) closeDrawer(); focusInput(); });
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === "i" || e.key === "I") && !app.hidden) { e.preventDefault(); focusInput(); }
  });
  $("h-more").addEventListener("click", function () {
    var open = $("h-more").getAttribute("aria-expanded") !== "true";
    $("h-more").setAttribute("aria-expanded", String(open));
    $("h-more-list").hidden = !open;
  });
  $("h-more-voice").addEventListener("click", function () { $("open-voice").click(); });
  $("h-more-theme").addEventListener("click", function () { $("theme-home").click(); });
  $("h-settings").addEventListener("click", function () { var b = document.querySelector(".h-login [data-auth]"); if (b) b.click(); });

  /* ---- riwayat: 5 chat terakhir dari localStorage ---- */
  function chats() {
    try { var s = JSON.parse(read(KEY) || "null"); return (s && s.chats) || []; } catch (e) { return []; }
  }
  function paintHist() {
    var box = $("h-hist");
    var list = chats().filter(function (c) { return (c.msgs && c.msgs.length) || c.cloud; }).slice(0, 5);
    box.innerHTML = "";
    if (!list.length) { var p = document.createElement("p"); p.textContent = "Belum ada obrolan."; box.appendChild(p); return; }
    list.forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button"; b.textContent = c.title || "Obrolan"; b.title = c.title || "";
      b.addEventListener("click", function () {
        var row = document.querySelector('#history .hist[data-id="' + c.id + '"] .open');
        if (row) row.click();
        closeDrawerIfNarrow();
      });
      box.appendChild(b);
    });
  }
  function closeDrawerIfNarrow() { if (narrow()) { app.classList.remove("drawer"); $("h-scrim").hidden = true; } }
  var hist = $("history");
  if (hist && window.MutationObserver) new MutationObserver(paintHist).observe(hist, { childList: true });
  paintHist();

  /* ---- nama di profil / tombol login (diisi auth.js lewat [data-auth]) ---- */
  var loginBtn = document.querySelector(".h-login [data-auth]");
  function paintMe() {
    var t = loginBtn ? loginBtn.textContent.trim() : "";
    $("h-me-name").textContent = t && t !== "Masuk" && t !== "Login" ? t : "Tamu";
  }
  if (loginBtn && window.MutationObserver) new MutationObserver(paintMe).observe(loginBtn, { childList: true, characterData: true, subtree: true });
  paintMe();

  /* ---- search box ---- */
  var ta = $("demo-input");
  function grow() { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 180) + "px"; }
  ta.addEventListener("input", grow);
  // app.js menimpa placeholder tiap render; kembalikan ke teks Dea
  function lockPlace() { if (ta.placeholder !== PLACE) ta.placeholder = PLACE; }
  new MutationObserver(lockPlace).observe(ta, { attributes: true, attributeFilter: ["placeholder"] });
  lockPlace();

  // kirim dari home = obrolan baru (klik #new-chat dulu, lalu app.js mengirim ke chat baru itu)
  document.addEventListener("submit", function (e) {
    if (e.target !== $("demo-form")) return;
    if (!ta.value.trim()) return;
    var nc = $("new-chat");
    if (nc) nc.click();
  }, true);

  function toast(msg) {
    var old = document.querySelector(".h-toast"); if (old) old.remove();
    var t = document.createElement("div"); t.className = "h-toast"; t.setAttribute("role", "status"); t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2200);
  }
  document.querySelectorAll("a[data-soon]").forEach(function (a) {
    a.addEventListener("click", function (e) { e.preventDefault(); toast(a.getAttribute("data-soon")); });
  });
  $("h-create").addEventListener("click", function () { $("h-create").classList.toggle("on"); toast($("h-create").classList.contains("on") ? "Mode Create aktif (tampilan saja dulu)." : "Mode Create mati."); });
  $("h-web").setAttribute("aria-pressed", String(read("dea-web") !== "0"));
  $("h-web").addEventListener("click", function () {
    var on = $("h-web").getAttribute("aria-pressed") !== "true";
    $("h-web").setAttribute("aria-pressed", String(on)); store("dea-web", on ? "1" : "0");
    toast(on ? "Pencarian web aktif (otomatis bila perlu)." : "Pencarian web dimatikan.");
  });
  var pro = $("h-pro");
  pro.setAttribute("aria-checked", read("dea-home-pro") === "1" ? "true" : "false");
  pro.addEventListener("click", function () {
    var on = pro.getAttribute("aria-checked") !== "true";
    pro.setAttribute("aria-checked", String(on)); store("dea-home-pro", on ? "1" : "0");
  });
  $("h-hint-x").addEventListener("click", function () { $("h-hint").remove(); });
  $("h-agent").addEventListener("click", focusInput);

  /* ---- chips: pilih mode lewat pill tersembunyi milik app.js, isi prompt ---- */
  var MODE_LABEL = { ngobrol: "Ngobrol", gunung: "Gunung", konser: "Konser", trip: "Trip" };
  function setMode(id) {
    var btns = document.querySelectorAll("#mode-pills button");
    for (var i = 0; i < btns.length; i++) if (btns[i].textContent === MODE_LABEL[id]) { btns[i].click(); break; }
  }
  document.querySelectorAll(".h-chip[data-q]").forEach(function (c) {
    c.addEventListener("click", function () {
      setMode(c.getAttribute("data-mode"));
      ta.value = c.getAttribute("data-q"); grow(); focusInput();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    });
  });
  $("h-chip-more").addEventListener("click", function () {
    var b = $("h-chip-more"), open = b.getAttribute("aria-expanded") !== "true";
    b.setAttribute("aria-expanded", String(open)); $("h-chip-extra").hidden = !open;
  });
  /* ---- teks bergantian (tahap 13c): sapaan, kalimat pembuka, dan petunjuk Dea Agent ----
     Pelan dan tidak mengganggu: berhenti saat pengguna mengetik/menyorot, tab tersembunyi, atau gerak dikurangi.
     Isi hanya hal yang benar-benar bisa dilakukan Dea; teks awal di HTML tetap jadi cadangan tanpa JS. */
  var tkLead = $("tk-lead"), tkSub = $("tk-sub"), tkHint = $("tk-hint");
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (tkLead && tkSub && tkHint) { // gerak dikurangi: tetap bergilir, tapi langsung ganti tanpa animasi
    var loggedIn = function () { return !!(window.DeaAuth && window.DeaAuth.user); };
    var hour = function () { return new Date().getHours(); };
    function waktu() { var h = hour(); return h < 4 ? "Malam" : h < 11 ? "Pagi" : h < 15 ? "Siang" : h < 18 ? "Sore" : "Malam"; }
    function leads() { return ["Hai", waktu(), "Halo"]; }
    function subs() {
      var l = ["Semua jawaban. Semua teman jalan. Dalam satu tempat.",
        "Cari konser, festival, dan teman nonton.",
        "Susun itinerary dan hitung patungan trip.",
        "Rencana naik gunung: jalur, checklist, dan persiapan.",
        "Jawaban bersumber, lengkap dengan kartu sumbernya."];
      if (hour() >= 20 || hour() < 4) l.push("Lagi capek atau pengen curhat? Dea dengerin.");
      l.push(loggedIn() ? "Deep Research siap untuk topik yang butuh riset." : "Masuk untuk menyimpan riwayat dan memakai Deep Research.");
      return l;
    }
    var HINTS = [
      { t: "AI teman jalan yang lebih pintar" },
      { t: "Coba: Itinerary Jogja 3 hari", q: "Itinerary Jogja 3 hari 2 malam", m: "trip" },
      { t: "Coba: Budget nonton festival", q: "Budget nonton festival di Jakarta", m: "konser" },
      { t: "Coba: Checklist naik gunung", q: "Checklist perlengkapan naik gunung", m: "gunung" },
      { t: "Coba: Hitung patungan trip", q: "Hitung patungan trip 4 orang", m: "trip" }
    ];
    var hintNow = HINTS[0];
    function paused() {
      return document.hidden || app.hidden || ta.value.length > 0 || document.activeElement === ta || tkHold;
    }
    var tkHold = false;
    [tkLead, tkSub, tkHint].forEach(function (n) {
      // hanya untuk perangkat dengan kursor; di layar sentuh "hover" menempel setelah diketuk dan akan menghentikan teks selamanya
      if (window.matchMedia && window.matchMedia("(hover: hover)").matches) {
        n.addEventListener("mouseenter", function () { tkHold = true; });
        n.addEventListener("mouseleave", function () { tkHold = false; });
      }
    });
    // type = efek mengetik (typewriter) dengan kursor berkedip; selain itu memudar. Gerak dikurangi: langsung ganti.
    function swap(node, text, after, type) {
      if (node.textContent === text) return;
      if (reduce) { node.textContent = text; if (after) after(); return; }
      node.classList.add("out");
      setTimeout(function () {
        node.classList.remove("out");
        if (!type) { node.textContent = text; if (after) after(); return; }
        var i = 0; node.textContent = ""; node.classList.add("typing");
        var t = setInterval(function () {
          i++; node.textContent = text.slice(0, i);
          if (i >= text.length) { clearInterval(t); node.classList.remove("typing"); if (after) after(); }
        }, 30);
      }, 260);
    }
    function ticker(node, items, every, start, type) {
      var i = 0;
      setTimeout(function loop() {
        if (!paused()) { var list = items(); i = (i + 1) % list.length; var it = list[i]; swap(node, typeof it === "string" ? it : it.t, typeof it === "string" ? null : function () { hintNow = it; }, type); }
        setTimeout(loop, every);
      }, start);
    }
    ticker(tkLead, leads, 9000, 5000);
    ticker(tkSub, subs, 6500, 3500, true);
    ticker(tkHint, function () { return HINTS; }, 7000, 6000);
    // Dea Agent: bila petunjuk yang tampil adalah contoh pertanyaan, ketukan mengisinya ke kotak ketik (mode ikut menyesuaikan)
    $("h-agent").addEventListener("click", function () {
      if (!hintNow.q) return;
      setMode(hintNow.m);
      ta.value = hintNow.q; grow(); ta.setSelectionRange(ta.value.length, ta.value.length);
    });
  }
})();
