/* Sidebar permanen ala Claude (desktop >= 1024px): Obrolan baru, cari, riwayat berkelompok, akun + tema.
   Riwayat dilukis oleh app.js (paintHistory -> #sb-history); berkas ini hanya urusan tampilan:
   ciut/lebar (ingat di perangkat), pencarian, kartu akun. Di HP laci lama tetap dipakai. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var sb = $("sb");
  if (!sb) return;
  var KEY = "dea-sb";
  var root = document.documentElement;

  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function put(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  /* ---- ciut / lebar ---- */
  var tg = $("sb-toggle");
  function setCollapsed(c, remember) {
    root.classList.toggle("sb-collapsed", c);
    tg.setAttribute("aria-expanded", c ? "false" : "true");
    tg.setAttribute("aria-label", c ? "Lebarkan sidebar" : "Ciutkan sidebar");
    if (remember) put(c ? "0" : "1");
  }
  setCollapsed(get() === "0", false);
  tg.addEventListener("click", function () { setCollapsed(!root.classList.contains("sb-collapsed"), true); });
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === "b" || e.key === "B")) {
      if (window.innerWidth < 1024) return;
      e.preventDefault(); tg.click();
    }
    if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K") && window.innerWidth >= 1024) {
      e.preventDefault(); openSearch();
    }
  });

  /* ---- obrolan baru ---- */
  $("sb-new").addEventListener("click", function () { var n = $("new-chat"); if (n) n.click(); });

  /* ---- cari ---- */
  var box = $("sb-search"), q = $("sb-q"), list = $("sb-history");
  function openSearch() {
    if (root.classList.contains("sb-collapsed")) setCollapsed(false, true);
    box.hidden = false; q.focus(); q.select();
  }
  function filter() {
    var t = q.value.trim().toLowerCase();
    var any = false, grp = null, grpShown = false;
    Array.prototype.forEach.call(list.children, function (n) {
      if (n.classList.contains("hist-group")) {
        if (grp) grp.hidden = !grpShown;
        grp = n; grpShown = false; n.hidden = false; return;
      }
      if (!n.classList.contains("hist")) return;
      var hit = !t || n.textContent.toLowerCase().indexOf(t) !== -1;
      n.hidden = !hit;
      if (hit) { grpShown = true; any = true; }
    });
    if (grp) grp.hidden = !grpShown;
    var none = list.querySelector(".sb-none");
    if (t && !any) {
      if (!none) { none = document.createElement("p"); none.className = "fine sb-none"; none.textContent = "Tidak ada obrolan yang cocok."; list.appendChild(none); }
    } else if (none) none.remove();
  }
  $("sb-search-btn").addEventListener("click", function () { box.hidden ? openSearch() : (box.hidden = true, q.value = "", filter()); });
  q.addEventListener("input", filter);
  q.addEventListener("keydown", function (e) { if (e.key === "Escape") { q.value = ""; box.hidden = true; filter(); } });
  document.addEventListener("dea:history", function () { if (q.value) filter(); });

  /* ---- kartu akun ---- */
  var av = $("sb-av"), nm = $("sb-name"), sub = $("sb-sub");
  function paintAcct() {
    var A = window.DeaAuth;
    if (A && A.user) {
      var n = A.name() || "Akun";
      nm.textContent = n;
      sub.textContent = (A.user.email || "").slice(0, 32) || "Akun tersambung";
      av.textContent = n.charAt(0).toUpperCase();
    } else {
      nm.textContent = "Tamu"; sub.textContent = "Masuk untuk menyimpan riwayat"; av.textContent = "D";
    }
  }
  $("sb-acct").addEventListener("click", function () {
    var b = document.querySelector("[data-auth]"); if (b) b.click();
  });
  if (window.DeaAuth && window.DeaAuth.onChange) window.DeaAuth.onChange(paintAcct);
  paintAcct();

  /* ---- tema ---- */
  $("sb-theme").addEventListener("click", function () { var t = $("theme-home"); if (t) t.click(); });
})();
