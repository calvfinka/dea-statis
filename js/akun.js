/* Panel akun (sudah login): bahasa mengikuti pilihan ID/EN, header memakai nama panggilan, dan baris menu. */
(function () {
  "use strict";
  var box = document.getElementById("login"), panel = document.getElementById("login-akun");
  if (!box || !panel) return;
  var EN = !!(window.DeaI18n && window.DeaI18n.lang === "en");
  var L = function (id, en) { return EN ? en : id; };
  var head = box.querySelector(".voice-top");

  function row(icon, label, value, target) {
    var b = document.createElement("button"); b.type = "button"; b.className = "akun-row";
    b.innerHTML = '<svg class="lu" aria-hidden="true"><use href="#l-' + icon + '"/></svg><span></span><small></small>';
    b.querySelector("span").textContent = label;
    b.querySelector("small").textContent = value;
    b.addEventListener("click", function () { var t = document.getElementById(target); if (t) t.click(); paint(); });
    return b;
  }
  var menu = document.createElement("div"); menu.className = "akun-menu";
  /* Bahasa: ketuk baris untuk melihat pilihan; baru berganti setelah salah satu bahasa dipilih. */
  var bahasa = row("globe", L("Bahasa", "Language"), L("Indonesia", "English"), "");
  var pilihan = document.createElement("div"); pilihan.className = "akun-pilihan"; pilihan.hidden = true;
  bahasa.setAttribute("aria-expanded", "false");
  function lipat(tutupSaja) { pilihan.hidden = tutupSaja; bahasa.setAttribute("aria-expanded", String(!tutupSaja)); }
  bahasa.addEventListener("click", function () { lipat(!pilihan.hidden); });
  [["id", "Indonesia"], ["en", "English"]].forEach(function (x) {
    var o = document.createElement("button"); o.type = "button"; o.className = "akun-row akun-opsi"; o.textContent = x[1];
    o.setAttribute("aria-pressed", String((x[0] === "en") === EN));
    o.addEventListener("click", function () {
      if ((x[0] === "en") === EN) { lipat(true); return; }
      if (window.DeaI18n) window.DeaI18n.set(x[0]);
    });
    pilihan.appendChild(o);
  });
  menu.appendChild(bahasa); menu.appendChild(pilihan);
  var tema = row("moon", L("Mode gelap", "Dark mode"), "", "theme-home");
  menu.appendChild(tema); panel.appendChild(menu);

  document.getElementById("login-out").textContent = L("Keluar", "Log out");
  var set = document.getElementById("chatlog-set");
  if (set) {
    set.querySelector("b").textContent = L("Catat obrolan saya", "Log my chats");
    var fine = set.querySelector(".fine");
    fine.textContent = L("Pemilik Dea bisa membaca obrolan yang dicatat. Disimpan 90 hari.", "Dea's owner can read logged chats. Kept for 90 days.");
    var more = document.createElement("details"); more.className = "akun-more";
    var sum = document.createElement("summary"); sum.textContent = L("Selengkapnya", "Learn more");
    var p = document.createElement("p");
    p.textContent = L("Dipakai untuk memperbaiki layanan. Disimpan bersama kota kasar (bukan GPS, bukan IP). Hapus kapan saja lewat personal@gowithdme.com.",
      "Used to improve the service. Stored with a rough city (not GPS, not IP). Ask for deletion any time at personal@gowithdme.com.");
    more.appendChild(sum); more.appendChild(p); set.appendChild(more);
  }

  /* ---- hapus riwayat obrolan: selalu lewat konfirmasi ---- */
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  var hapus = el("div", "akun-hapus");
  var buka = el("button", "akun-row", L("Hapus riwayat obrolan", "Delete chat history")); buka.type = "button";
  var tanya = el("div", "akun-tanya"); tanya.hidden = true;
  var ya = el("button", "akun-ya", L("Hapus semua", "Delete all")); ya.type = "button";
  var batal = el("button", "akun-batal", L("Batal", "Cancel")); batal.type = "button";
  var status = el("p", "akun-status"); status.setAttribute("role", "status");
  tanya.appendChild(el("p", "", L(
    "Semua riwayat di akun dan perangkat ini dihapus dan tidak bisa dikembalikan. Catatan obrolan untuk pemilik Dea, jawaban yang kamu nilai, dan ingatan Dea tidak ikut terhapus.",
    "All history in your account and on this device will be deleted for good. Chat logs kept for Dea's owner, answers you rated, and Dea's memory are not deleted.")));
  var aksi = el("div", "akun-aksi"); aksi.appendChild(batal); aksi.appendChild(ya); tanya.appendChild(aksi);
  hapus.appendChild(buka); hapus.appendChild(tanya); hapus.appendChild(status); panel.appendChild(hapus);

  function tutup() { tanya.hidden = true; buka.hidden = false; ya.disabled = batal.disabled = false; }
  buka.addEventListener("click", function () { status.textContent = ""; buka.hidden = true; tanya.hidden = false; batal.focus(); });
  batal.addEventListener("click", tutup);
  ya.addEventListener("click", function () {
    var A = window.DeaAuth;
    ya.disabled = batal.disabled = true;
    status.textContent = L("Lagi dihapus…", "Deleting…");
    A.cloud.removeAll().then(function (r) {
      tutup();
      if (r.error) { status.textContent = L("Belum terhapus. Coba lagi ya.", "Not deleted. Please try again."); return; }
      document.dispatchEvent(new CustomEvent("dea:riwayat-terhapus"));
      status.textContent = L("Riwayat sudah dihapus.", "History deleted.");
    });
  });
  box.addEventListener("click", function (e) { if (e.target.closest("#login-x")) { lipat(true); tutup(); status.textContent = ""; } });

  function paint() {
    var A = window.DeaAuth, on = !box.hidden && !panel.hidden && A && A.user;
    tema.querySelector("small").textContent = document.documentElement.classList.contains("dark") ? L("Aktif", "On") : L("Mati", "Off");
    if (!on) { head.removeAttribute("data-initial"); return; }
    var full = A.name(), nick = (window.DeaKenal && window.DeaKenal.depan(full)) || full;
    var title = document.getElementById("login-title");
    if (title.textContent !== nick) title.textContent = nick;
    head.setAttribute("data-initial", nick.charAt(0).toUpperCase());
  }
  var obs = new MutationObserver(paint);
  obs.observe(box, { attributes: true, attributeFilter: ["hidden"] });
  obs.observe(panel, { attributes: true, attributeFilter: ["hidden"] });
  obs.observe(document.getElementById("login-title"), { childList: true });
  paint();
})();
