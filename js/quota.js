/* Sisa jatah chat: membaca header X-Quota-Limit / X-Quota-Remaining dari Worker dan menampilkannya di bawah kotak chat.
   Hanya menampilkan angka dari Worker (tidak menghitung sendiri). Hanya teks biasa, tanpa innerHTML.
   Tidak disimpan di perangkat: angka hanya tampil setelah balasan pertama pada sesi itu, dan disembunyikan bila status login berubah
   (jatah tamu dan user berbeda, jadi angka lama tidak boleh terlihat oleh identitas lain). */
(function () {
  var node = null, btn = null;
  var T = function (s) { return window.DeaI18n ? window.DeaI18n.t(s) : s; };

  function loggedIn() {
    var b = document.querySelector("[data-auth]");
    return !!b && b.textContent.trim() !== T("Masuk");
  }
  function ensure() {
    if (node) return true;
    var fine = document.querySelector(".dock .fine");
    if (!fine) return false;
    node = document.createElement("span");
    node.className = "q-left";
    node.hidden = true;
    btn = document.createElement("button");
    btn.type = "button";
    btn.className = "q-login";
    btn.textContent = T("Masuk untuk jatah lebih besar");
    btn.hidden = true;
    btn.addEventListener("click", function () {
      var b = document.querySelector("[data-auth]");
      if (b) b.click();
    });
    fine.appendChild(document.createElement("br"));
    fine.appendChild(node);
    fine.appendChild(btn);
    return true;
  }
  function paint(limit, left) {
    if (!ensure() || !(limit > 0) || !(left >= 0)) return;
    node.textContent = window.DeaI18n && window.DeaI18n.lang === "en"
      ? "Left today: " + left + " of " + limit + ". "
      : "Sisa jatah hari ini: " + left + " dari " + limit + ". ";
    node.className = "q-left" + (left <= 5 ? " warn" : "");
    node.hidden = false;
    btn.hidden = !(left <= 10 && !loggedIn());
  }
  function read(res) {
    try {
      var l = parseInt(res.headers.get("X-Quota-Limit"), 10);
      var r = parseInt(res.headers.get("X-Quota-Remaining"), 10);
      if (!(l > 0) || isNaN(r)) return;
      paint(l, Math.max(0, r));
    } catch (e) {}
  }
  /* Sembunyikan angka bila status login berubah (label tombol [data-auth] berganti antara \"Masuk\" dan nama akun). */
  function watchAuth() {
    var b = document.querySelector("[data-auth]");
    if (!b || !window.MutationObserver) return;
    var last = loggedIn();
    new MutationObserver(function () {
      var now = loggedIn();
      if (now === last) return;
      last = now;
      if (node) node.hidden = true;
      if (btn) btn.hidden = true;
    }).observe(b, { childList: true, characterData: true, subtree: true });
  }

  window.DeaQuota = { read: read };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watchAuth);
  else watchAuth();
})();
