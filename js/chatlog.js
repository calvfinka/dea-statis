/* Persetujuan pencatatan obrolan (ai.gowithdme.com). Tanpa "Boleh", Worker tidak mencatat isi obrolan apa pun.
   Pilihan bisa diubah kapan saja lewat saklar "Catat obrolan saya" di jendela profil (#chatlog-toggle). */
(function (w) {
  "use strict";
  var K = "dea_chatlog";
  var EN = !!(w.DeaI18n && w.DeaI18n.lang === "en");
  function get() { try { return localStorage.getItem(K); } catch (e) { return null; } }
  function sync() {
    var on = get() === "1";
    var t = document.getElementById("chatlog-toggle");
    if (t) t.checked = on;
    var s = document.getElementById("chatlog-state");
    if (s) s.textContent = on ? (EN ? "On: your chats are logged." : "Menyala: obrolanmu dicatat.") : get() === "0"
      ? (EN ? "Off: your chats are not logged." : "Mati: obrolanmu tidak dicatat.")
      : (EN ? "Not chosen yet, so nothing is logged." : "Belum dipilih, jadi tidak dicatat.");
  }
  function set(v) {
    try { localStorage.setItem(K, v); } catch (e) {}
    var bar = document.getElementById("chatlogBar");
    if (bar) bar.remove();
    sync();
  }

  w.DeaChatLog = {
    allowed: function () { return get() === "1"; },
    /* Bidang tambahan untuk body permintaan ke Worker. */
    fields: function (chatId, persona) { return get() === "1" ? { chat_log: true, chat_id: chatId || undefined, persona: persona || undefined } : {}; },
    set: set
  };

  function bind() {
    var t = document.getElementById("chatlog-toggle");
    if (t && !t.dataset.bound) {
      t.dataset.bound = "1";
      t.addEventListener("change", function () { set(t.checked ? "1" : "0"); });
    }
    sync();
    // Segarkan tampilan saklar setiap jendela profil dibuka.
    // Selama jendela profil terbuka, sembunyikan kotak persetujuan (saklar di jendela itu sudah mewakili pilihan yang sama dan kotak tidak boleh menutupinya).
    var dlg = document.getElementById("login");
    function onDlg() { sync(); var bar = document.getElementById("chatlogBar"); if (bar && dlg) bar.hidden = !dlg.hidden; }
    if (dlg && window.MutationObserver) new MutationObserver(onDlg).observe(dlg, { attributes: true, attributeFilter: ["hidden"] });
  }

  function show() {
    if (get() !== null || document.getElementById("chatlogBar")) return;
    var bar = document.createElement("div");
    bar.id = "chatlogBar";
    bar.className = "chatlog-bar";
    bar.setAttribute("role", "dialog");
    bar.setAttribute("aria-label", EN ? "Chat logging" : "Pencatatan obrolan");
    bar.innerHTML = (EN
      ? '<p>May we log your chats with Dea? Dea\'s owner can read them to improve the service. They are kept for 90 days with a rough city (not GPS, not IP). Ask for deletion any time at <b>personal@gowithdme.com</b>. Details in <a href="https://gowithdme.com/privacy" target="_blank" rel="noopener">Privacy</a>.</p>' +
        '<div class="cl-row"><button type="button" class="cl-no" data-v="0">No</button><button type="button" class="cl-yes" data-v="1">Allow</button></div>'
      : '<p>Boleh obrolanmu dengan Dea dicatat? Pemilik Dea bisa membacanya untuk memperbaiki layanan. Disimpan 90 hari bersama kota kasar (bukan GPS, bukan IP). Hapus kapan saja lewat <b>personal@gowithdme.com</b>. Detail di <a href="https://gowithdme.com/privacy" target="_blank" rel="noopener">Privasi</a>.</p>' +
      '<div class="cl-row"><button type="button" class="cl-no" data-v="0">Tidak</button><button type="button" class="cl-yes" data-v="1">Boleh</button></div>');
    bar.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-v]");
      if (!b) return;
      set(b.getAttribute("data-v"));
      bar.remove();
    });
    document.body.appendChild(bar);
    var dl = document.getElementById("login");
    if (dl && !dl.hidden) bar.hidden = true; // jendela Masuk sedang terbuka: jangan menimpanya
  }
  function start() { bind(); setTimeout(show, 1200); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})(window);
