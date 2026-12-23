/* Panel riwayat di HP/tablet: tekan lama (atau "Pilih") untuk memilih banyak lalu hapus sekaligus.
   Daftar tetap dilukis app.js; penghapusan memakai tombol hapus bawaan tiap baris. */
(function () {
  "use strict";
  var EN = !!(window.DeaI18n && window.DeaI18n.lang === "en");
  var L = function (id, en) { return EN ? en : id; };

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function btn(cls, text, icon, label) {
    var b = el("button", cls, text); b.type = "button";
    if (icon) b.insertAdjacentHTML("afterbegin", '<svg class="lu" aria-hidden="true"><use href="#l-' + icon + '"/></svg>');
    if (label) b.setAttribute("aria-label", label);
    return b;
  }

  function pasang(list) {
    if (!list) return;
    var panel = list.closest("aside");
    var mode = false, pilih = {}, timer = 0, awal = null, telan = false;
    panel.classList.add("rw");
    list.setAttribute("data-label", L("Terbaru", "Recents"));

    var bar = el("div", "rw-bar");
    var mulai = btn("rw-mulai", L("Pilih", "Select"));
    var tutup = btn("rw-ico rw-batal", "", "x", L("Batal memilih", "Cancel selection"));
    var jumlah = el("span", "rw-jumlah"); jumlah.setAttribute("role", "status");
    var semua = btn("rw-semua", L("Semua", "All"));
    var buang = btn("rw-ico rw-buang", "", "trash", L("Hapus yang dipilih", "Delete selected"));
    [mulai, tutup, jumlah, semua, buang].forEach(function (x) { bar.appendChild(x); });

    var tanya = el("div", "rw-tanya"); tanya.hidden = true;
    var teks = el("p"), aksi = el("div", "rw-aksi");
    var tidak = btn("", L("Batal", "Cancel")), ya = btn("rw-ya", L("Hapus", "Delete"));
    aksi.appendChild(tidak); aksi.appendChild(ya); tanya.appendChild(teks); tanya.appendChild(aksi);
    list.before(bar, tanya);

    var bawah = el("div", "rw-bawah");
    var akun = btn("rw-ico", "", "user", L("Akun", "Account"));
    var baru = btn("rw-baru", L("Obrolan baru", "New chat"), "pen");
    bawah.appendChild(akun); bawah.appendChild(baru); list.after(bawah);

    function baris() { return Array.prototype.slice.call(list.querySelectorAll(".hist[data-id]")); }
    function paint() {
      var semuaBaris = baris(), ada = {};
      semuaBaris.forEach(function (r) {
        var id = r.getAttribute("data-id"), on = mode && !!pilih[id];
        if (pilih[id]) ada[id] = 1;
        r.classList.toggle("rw-on", on);
        var o = r.querySelector(".open");
        if (mode) o.setAttribute("aria-pressed", String(on)); else o.removeAttribute("aria-pressed");
      });
      pilih = ada;
      var n = Object.keys(pilih).length;
      panel.classList.toggle("rw-memilih", mode);
      mulai.hidden = mode || !semuaBaris.length;
      tutup.hidden = jumlah.hidden = semua.hidden = buang.hidden = !mode;
      jumlah.textContent = n + L(" dipilih", " selected");
      buang.disabled = !n;
      if (!n) tanya.hidden = true;
      teks.textContent = L("Hapus " + n + " obrolan? Tidak bisa dibatalkan.", "Delete " + n + (n === 1 ? " chat" : " chats") + "? This can't be undone.");
    }
    function setMode(v) { mode = v; if (!v) pilih = {}; tanya.hidden = true; paint(); }
    function balik(id) { if (pilih[id]) delete pilih[id]; else pilih[id] = 1; tanya.hidden = true; paint(); }

    mulai.addEventListener("click", function () { setMode(true); });
    tutup.addEventListener("click", function () { setMode(false); });
    semua.addEventListener("click", function () { baris().forEach(function (r) { pilih[r.getAttribute("data-id")] = 1; }); paint(); });
    buang.addEventListener("click", function () { tanya.hidden = false; });
    tidak.addEventListener("click", function () { tanya.hidden = true; });
    ya.addEventListener("click", function () {
      Object.keys(pilih).forEach(function (id) {
        var del = baris().filter(function (r) { return r.getAttribute("data-id") === id; }).map(function (r) { return r.querySelector(".icon-btn"); })[0];
        if (del) del.click(); // daftar dilukis ulang tiap kali, jadi dicari lagi per id
      });
      setMode(false);
    });

    function batalTahan() { clearTimeout(timer); awal = null; }
    list.addEventListener("pointerdown", function (e) {
      telan = false;
      var r = e.target.closest(".hist[data-id]"); if (!r || mode || e.button > 0) return;
      awal = { x: e.clientX, y: e.clientY };
      var id = r.getAttribute("data-id");
      timer = setTimeout(function () { telan = true; pilih[id] = 1; setMode(true); if (navigator.vibrate) navigator.vibrate(15); }, 500);
    });
    list.addEventListener("pointermove", function (e) { if (awal && Math.abs(e.clientX - awal.x) + Math.abs(e.clientY - awal.y) > 10) batalTahan(); });
    ["pointerup", "pointercancel", "pointerleave", "scroll"].forEach(function (ev) { list.addEventListener(ev, batalTahan); });
    list.addEventListener("contextmenu", function (e) { if (e.target.closest(".hist")) e.preventDefault(); });
    list.addEventListener("click", function (e) {
      var r = e.target.closest(".hist[data-id]");
      if (!r || e.target.closest(".icon-btn")) return;
      if (!telan && !mode) return; // ketuk biasa: buka obrolan seperti semula
      e.preventDefault(); e.stopPropagation();
      if (telan) { telan = false; return; }
      balik(r.getAttribute("data-id"));
    }, true);

    function tutupLaci() { var x = panel.querySelector("#h-close-hist, #close-rail"); if (x) x.click(); }
    akun.addEventListener("click", function () { tutupLaci(); var a = document.querySelector("[data-auth]"); if (a) a.click(); });
    baru.addEventListener("click", function () { tutupLaci(); var n = document.getElementById("new-chat"); if (n) n.click(); });

    new MutationObserver(paint).observe(list, { childList: true });
    new MutationObserver(function () { if (mode && !panel.classList.contains("open")) setMode(false); }).observe(panel, { attributes: true, attributeFilter: ["class"] });
    paint();
  }

  pasang(document.getElementById("h-history"));
  pasang(document.getElementById("history"));
})();
