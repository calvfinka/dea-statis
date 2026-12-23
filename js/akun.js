/* Halaman Pengaturan (roda gigi di panel riwayat, atau tombol nama akun). Menggantikan panel akun lama.
   Ingatan, saklar catat obrolan, dan tombol Keluar tetap memakai elemen + logika aslinya. */
(function () {
  "use strict";
  var box = document.getElementById("login"), panel = document.getElementById("login-akun");
  if (!box || !panel) return;
  var EN = !!(window.DeaI18n && window.DeaI18n.lang === "en");
  var L = function (id, en) { return EN ? en : id; };

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function svg(icon) { return '<svg class="lu" aria-hidden="true"><use href="#l-' + icon + '"/></svg>'; }
  function row(icon, label, value) {
    var b = el("button", "st-row"); b.type = "button";
    b.innerHTML = svg(icon);
    b.appendChild(el("span", "", label)); b.appendChild(el("small", "", value || ""));
    return b;
  }
  function grup(judul) {
    var s = el("section", "st-grup"), k = el("div", "st-kartu");
    s.appendChild(el("h3", "", judul)); s.appendChild(k); isi.appendChild(s);
    return { s: s, k: k };
  }

  var page = el("div", "st"); page.id = "setel"; page.hidden = true;
  page.setAttribute("role", "dialog"); page.setAttribute("aria-modal", "true"); page.setAttribute("aria-labelledby", "st-judul");
  var isi = el("div", "st-isi");
  var x = el("button", "st-x"); x.type = "button"; x.innerHTML = svg("x"); x.setAttribute("aria-label", L("Tutup pengaturan", "Close settings"));
  var h = el("h2", "", L("Pengaturan", "Settings")); h.id = "st-judul";
  isi.appendChild(x); isi.appendChild(h); page.appendChild(isi); document.body.appendChild(page);

  /* profil */
  var profil = el("div", "st-kartu st-profil"), av = el("b", "st-av"), teks = el("div"), nama = el("strong"), email = el("small");
  teks.appendChild(nama); teks.appendChild(email); profil.appendChild(av); profil.appendChild(teks); isi.appendChild(profil);
  var masukKartu = el("div", "st-kartu"), masuk = row("user", L("Masuk atau daftar", "Sign in or sign up"));
  masukKartu.appendChild(masuk); isi.appendChild(masukKartu);

  /* tampilan */
  var tampil = grup(L("Tampilan", "Appearance"));
  var tema = row("moon", L("Mode gelap", "Dark mode"));
  var bahasa = row("globe", L("Bahasa", "Language"), L("Indonesia", "English"));
  var pilihan = el("div", "st-pilihan"); pilihan.hidden = true;
  function lipat(tutup) { pilihan.hidden = tutup; bahasa.setAttribute("aria-expanded", String(!tutup)); }
  lipat(true);
  bahasa.addEventListener("click", function () { lipat(!pilihan.hidden); });
  [["id", "Indonesia"], ["en", "English"]].forEach(function (p) {
    var o = el("button", "st-row st-opsi", p[1]); o.type = "button";
    o.setAttribute("aria-pressed", String((p[0] === "en") === EN));
    o.addEventListener("click", function () {
      if ((p[0] === "en") === EN) return lipat(true);
      if (window.DeaI18n) window.DeaI18n.set(p[0]);
    });
    pilihan.appendChild(o);
  });
  tema.addEventListener("click", function () { var t = document.getElementById("theme-home"); if (t) t.click(); paint(); });
  tampil.k.appendChild(tema); tampil.k.appendChild(bahasa); tampil.k.appendChild(pilihan);

  /* Dea kamu: daftar ingatan (js/ingatan.js) dipindah ke sini */
  var dea = grup(L("Dea kamu", "Your Dea"));
  var ingat = document.getElementById("ingat-set");
  if (ingat) dea.k.appendChild(ingat);

  /* privasi: saklar catat obrolan + hapus riwayat */
  var privasi = grup(L("Privasi", "Privacy"));
  var catat = document.getElementById("chatlog-set");
  if (catat) {
    catat.querySelector("b").textContent = L("Catat obrolan saya", "Log my chats");
    var fine = catat.querySelector(".fine");
    fine.textContent = L("Pemilik Dea bisa membaca obrolan yang dicatat. Disimpan 90 hari.", "Dea's owner can read logged chats. Kept for 90 days.");
    var more = el("details", "st-more");
    more.appendChild(el("summary", "", L("Selengkapnya", "Learn more")));
    more.appendChild(el("p", "", L("Dipakai untuk memperbaiki layanan. Disimpan bersama kota kasar (bukan GPS, bukan IP). Hapus kapan saja lewat personal@gowithdme.com.",
      "Used to improve the service. Stored with a rough city (not GPS, not IP). Ask for deletion any time at personal@gowithdme.com.")));
    catat.appendChild(more); privasi.k.appendChild(catat);
  }
  var hapus = el("div"), buka = row("trash", L("Hapus riwayat obrolan", "Delete chat history")), tanya = el("div", "st-tanya");
  var ya = el("button", "st-ya", L("Hapus semua", "Delete all")), batal = el("button", "", L("Batal", "Cancel")), status = el("p", "st-status");
  ya.type = batal.type = "button"; status.setAttribute("role", "status"); tanya.hidden = true; buka.classList.add("st-bahaya");
  tanya.appendChild(el("p", "", L(
    "Semua riwayat di akun dan perangkat ini dihapus dan tidak bisa dikembalikan. Catatan obrolan untuk pemilik Dea, jawaban yang kamu nilai, dan ingatan Dea tidak ikut terhapus.",
    "All history in your account and on this device will be deleted for good. Chat logs kept for Dea's owner, answers you rated, and Dea's memory are not deleted.")));
  var aksi = el("div", "st-aksi"); aksi.appendChild(batal); aksi.appendChild(ya); tanya.appendChild(aksi);
  hapus.appendChild(buka); hapus.appendChild(tanya); hapus.appendChild(status); privasi.k.appendChild(hapus);
  function tutupTanya() { tanya.hidden = true; buka.hidden = false; ya.disabled = batal.disabled = false; }
  buka.addEventListener("click", function () { status.textContent = ""; buka.hidden = true; tanya.hidden = false; batal.focus(); });
  batal.addEventListener("click", tutupTanya);
  ya.addEventListener("click", function () {
    ya.disabled = batal.disabled = true;
    status.textContent = L("Lagi dihapus…", "Deleting…");
    window.DeaAuth.cloud.removeAll().then(function (r) {
      tutupTanya();
      if (r.error) { status.textContent = L("Belum terhapus. Coba lagi ya.", "Not deleted. Please try again."); return; }
      document.dispatchEvent(new CustomEvent("dea:riwayat-terhapus"));
      status.textContent = L("Riwayat sudah dihapus.", "History deleted.");
    });
  });

  /* tentang */
  var tentang = grup(L("Tentang", "About"));
  [["book", L("Kebijakan privasi", "Privacy policy"), "https://gowithdme.com/privacy"], ["globe", "GoWithDME", "https://gowithdme.com"]].forEach(function (t) {
    var a = el("a", "st-row"); a.href = t[2]; a.target = "_blank"; a.rel = "noopener";
    a.innerHTML = svg(t[0]); a.appendChild(el("span", "", t[1])); tentang.k.appendChild(a);
  });

  var keluarKartu = el("div", "st-kartu"), keluar = row("logout", L("Keluar", "Log out"));
  keluar.classList.add("st-bahaya"); keluarKartu.appendChild(keluar); isi.appendChild(keluarKartu);

  function paint() {
    var A = window.DeaAuth, u = A && A.user;
    tema.querySelector("small").textContent = document.documentElement.classList.contains("dark") ? L("Aktif", "On") : L("Mati", "Off");
    profil.hidden = keluarKartu.hidden = dea.s.hidden = hapus.hidden = !u;
    masukKartu.hidden = !!u;
    if (!u) return;
    var full = A.name(), nick = (window.DeaKenal && window.DeaKenal.depan(full)) || full;
    nama.textContent = nick; email.textContent = u.email || ""; av.textContent = nick.charAt(0).toUpperCase();
  }
  var dorong = false;
  function bukaHal() {
    if (!page.hidden) return;
    status.textContent = ""; tutupTanya(); lipat(true); paint();
    page.hidden = false; page.scrollTop = 0; document.body.classList.add("st-buka");
    try { history.pushState({ dea: "setel" }, ""); dorong = true; } catch (e) {}
    x.focus();
  }
  function sembunyi() { page.hidden = true; document.body.classList.remove("st-buka"); }
  function tutupHal() { sembunyi(); if (dorong) { dorong = false; history.back(); } }
  window.addEventListener("popstate", function () { dorong = false; sembunyi(); }); // tombol kembali HP
  x.addEventListener("click", tutupHal);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !page.hidden) tutupHal(); });
  masuk.addEventListener("click", function () { tutupHal(); var a = document.querySelector("[data-auth]"); if (a) a.click(); });
  keluar.addEventListener("click", function () { tutupHal(); document.getElementById("login-out").click(); });
  if (window.DeaAuth && window.DeaAuth.onChange) window.DeaAuth.onChange(function () { if (!page.hidden) paint(); });

  /* tombol nama akun membuka panel akun lama: alihkan ke halaman ini */
  function alih() {
    if (box.hidden || panel.hidden) return;
    var tutup = document.getElementById("login-x"); if (tutup) tutup.click();
    bukaHal();
  }
  var obs = new MutationObserver(alih);
  obs.observe(box, { attributes: true, attributeFilter: ["hidden"] });
  obs.observe(panel, { attributes: true, attributeFilter: ["hidden"] });

  window.DeaSetel = { buka: bukaHal };
})();
