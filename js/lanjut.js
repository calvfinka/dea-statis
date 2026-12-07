/* Saran Lanjutan: tombol pertanyaan lanjutan di bawah jawaban terakhir Dea (gaya Perplexity/Felo).
   Murni di perangkat: TANPA panggilan model tambahan, jadi tidak menambah biaya; mengetuk satu saran = mengirim satu pesan biasa.
   Saran dipilih dari bentuk jawaban (kode, angka, sumber, langkah, panjang) dan ikut bahasa tampilan (id/en).
   Tidak muncul untuk obrolan perasaan/krisis, jawaban yang masih mengalir, atau jawaban gagal. Logika kirim tetap di app.js. */
(function () {
  "use strict";
  var DEA = (window.DeaLanjut = {});

  var BAHASA = {
    id: {
      kode: ["Jelaskan kode ini langkah demi langkah", "Cari potensi bug atau celahnya", "Buat versi yang lebih ringkas"],
      angka: ["Hitung ulang dan tunjukkan langkahnya", "Sajikan dalam bentuk tabel"],
      sumber: ["Apa yang masih belum pasti dari jawaban ini?", "Ringkas sumber-sumbernya"],
      langkah: ["Jadikan checklist yang bisa aku ikuti", "Bagian mana yang paling sering salah?"],
      panjang: ["Ringkas jadi 3 poin utama"],
      umum: ["Jelaskan lebih sederhana", "Kasih contoh nyata"],
      label: "Saran lanjutan"
    },
    en: {
      kode: ["Explain this code step by step", "Look for possible bugs or weak spots", "Make a shorter version"],
      angka: ["Recalculate and show the steps", "Show it as a table"],
      sumber: ["What is still uncertain in this answer?", "Summarize the sources"],
      langkah: ["Turn it into a checklist I can follow", "Which part do people get wrong most often?"],
      panjang: ["Summarize in 3 key points"],
      umum: ["Explain it more simply", "Give me a real example"],
      label: "Follow-up suggestions"
    }
  };

  /* Obrolan perasaan atau krisis: tidak ada saran (Dea cukup mendengarkan). */
  var RE_PERASAAN = /\b(sedih|nangis|menangis|capek hidup|putus asa|bunuh|mengakhiri hidup|menyakiti diri|kesepian|depresi|cemas|panik|takut|galau|hancur|stres|stress|sakit hati|patah hati|kangen|rindu|sayang|pacar|i feel sad|lonely|anxious|depressed|suicid)/i;

  var RE_SALAM = /^(halo+|hallo|helo|hai+|hi+|hello|hey|woi|yo|p|permisi|assalamualaikum|selamat (pagi|siang|sore|malam))\b/i;

  function pilih(q, a, lang) {
    var L = BAHASA[lang === "en" ? "en" : "id"];
    var tanya = String(q || ""), jawab = String(a || "");
    if (jawab.length < 140) return [];
    if (RE_SALAM.test(tanya.trim()) && tanya.trim().split(/\s+/).length <= 5) return [];   // sapaan: tidak perlu saran
    if (RE_PERASAAN.test(tanya)) return [];
    var out = [];
    var kode = /```/.test(jawab);
    var angka = !kode && (/\bRp\.?\s?\d|\d[\d.,]*\s?(?:%|persen|juta|ribu|rb|jt|km|kg|jam|menit|hari)\b/i.test(jawab) || /\b(hitung|berapa|total|patungan|budget|anggaran|calculate|how much)\b/i.test(tanya));
    var sumber = /\[\d{1,2}\]/.test(jawab);
    var langkah = (jawab.match(/(?:^|\n)\s*(?:\d+[.)]|[-*•])\s+\S/g) || []).length >= 3;
    if (kode) out = out.concat(L.kode.slice(0, 2));
    else if (angka) out = out.concat(L.angka.slice(0, 2));
    else if (sumber) out = out.concat(L.sumber.slice(0, 2));
    else if (langkah) out = out.concat(L.langkah.slice(0, 2));
    if (jawab.length > 700 && !kode) out.push(L.panjang[0]);
    if (out.length < 3) out.push(L.umum[out.length ? 1 : 0]);
    if (out.length < 2) out.push(L.umum[1]);
    var seen = {}, uniq = [];
    out.forEach(function (s) { if (!seen[s]) { seen[s] = 1; uniq.push(s); } });
    return uniq.slice(0, 3);
  }
  DEA.pilih = pilih;

  /* ---- bagian layar (dilewati bila dimuat tanpa halaman, misalnya di tes) ---- */
  var th = document.getElementById && document.getElementById("thread");
  if (!th) return;
  var lang = function () { return window.DeaI18n && window.DeaI18n.lang === "en" ? "en" : "id"; };
  var raf = 0;
  var obs = new MutationObserver(function () { if (raf) return; raf = requestAnimationFrame(function () { raf = 0; pasang(); }); });
  function watch() { obs.observe(th, { childList: true, subtree: true }); }

  function kirim(teks) {
    var input = document.getElementById("chat-input"), form = document.getElementById("chat-form");
    if (!input || !form) return;
    input.value = teks;
    if (form.requestSubmit) form.requestSubmit();
    else form.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
  }

  /* Mencari jawaban terakhir Dea dan saran yang cocok; null bila tidak perlu ada saran. */
  function hitung() {
    var inner = th.querySelector(".thread-inner"); if (!inner) return null;
    var msgs = inner.querySelectorAll(":scope > .msg"); if (!msgs.length) return null;
    var ans = msgs[msgs.length - 1];
    if (ans.classList.contains("user") || ans.classList.contains("live")) return null;   // harus jawaban Dea yang sudah selesai
    if (inner.querySelector(".t-fail")) return null;                                      // jawaban gagal: tombol "Coba lagi" yang tampil
    var b = ans.querySelector(".bubble"); if (!b) return null;
    var jawab = b.dataset.raw != null ? b.dataset.raw : b.textContent;
    if (window.DeaKenal && window.DeaKenal.TANYA && jawab.indexOf(window.DeaKenal.TANYA) === 0) return null; // pertanyaan "namamu siapa?" bukan jawaban
    var q = "";
    for (var i = msgs.length - 2; i >= 0; i--) if (msgs[i].classList.contains("user")) { var qb = msgs[i].querySelector(".bubble"); q = qb ? qb.textContent : ""; break; }
    var list = pilih(q, jawab, lang());
    if (!list.length) return null;
    var bar = ans.nextElementSibling;
    return { list: list, anchor: bar && bar.classList.contains("t-actions") ? bar : ans };
  }

  /* Hanya mengubah tampilan bila perlu. Tanpa ini, perubahan kita memancing dekorasi thread.js, yang memancing kita lagi (saling pancing tanpa henti). */
  function pasang() {
    obs.disconnect();
    try {
      var old = th.querySelector(".t-next");
      var h = hitung();
      if (!h) { if (old) old.remove(); return; }
      var kunci = lang() + "\u0001" + h.list.join("\u0001");
      if (old && old.dataset.k === kunci && h.anchor.nextElementSibling === old) return; // sudah benar: jangan sentuh DOM
      if (old) old.remove();
      var wrap = document.createElement("div");
      wrap.className = "t-next"; wrap.dataset.k = kunci; wrap.setAttribute("role", "group"); wrap.setAttribute("aria-label", BAHASA[lang()].label);
      h.list.forEach(function (s) {
        var btn = document.createElement("button"); btn.type = "button"; btn.className = "t-next-b"; btn.textContent = s;
        btn.addEventListener("click", function () { wrap.remove(); kirim(s); });
        wrap.appendChild(btn);
      });
      h.anchor.after(wrap);
    } finally { watch(); }
  }
  pasang();
})();
