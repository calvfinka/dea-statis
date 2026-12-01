/* Sisa jatah chat: membaca header X-Quota-Limit / X-Quota-Remaining dari Worker dan menampilkannya di bawah kotak chat.
   Hanya menampilkan angka dari Worker (tidak menghitung sendiri). Hanya teks biasa, tanpa innerHTML.
   Disimpan di localStorage per hari WIB supaya tetap terlihat setelah muat ulang; otomatis hilang saat jatah reset 00.00 WIB. */
(function () {
  var KEY = "dea-quota";
  var node = null, btn = null;

  function wibDay() { return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10); }
  function loggedIn() {
    var b = document.querySelector("[data-auth]");
    return !!b && b.textContent.trim() !== "Masuk";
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
    btn.textContent = "Masuk untuk jatah lebih besar";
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
    node.textContent = "Sisa jatah hari ini: " + left + " dari " + limit + ". ";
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
      try { localStorage.setItem(KEY, JSON.stringify({ d: wibDay(), l: l, r: Math.max(0, r) })); } catch (e) {}
    } catch (e) {}
  }
  function restore() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY) || "null");
      if (v && v.d === wibDay()) paint(v.l, v.r);
    } catch (e) {}
  }

  window.DeaQuota = { read: read };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", restore);
  else restore();
})();
