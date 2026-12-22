/* Saran Lanjutan: tombol pertanyaan lanjutan di bawah jawaban terakhir Dea (gaya Perplexity/Felo).
   Murni di perangkat: TANPA panggilan model tambahan, jadi tidak menambah biaya; mengetuk satu saran = mengirim satu pesan biasa.
   Saran dipilih dari ISI jawaban (istilah penting, pilihan yang dibandingkan, pertanyaan "bisa gak?") lalu dilengkapi bentuk jawaban
   (kode, angka, sumber, langkah, panjang), dan ikut bahasa tampilan (id/en). Bila isi tidak punya istilah yang jelas, jatuh ke saran umum seperti sebelumnya.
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
      bahas: "Jelaskan lebih dalam soal {t}",
      pakai: "Contohin cara pakai {t}",
      banding: "Bandingkan {a} vs {b} buat kasus aku",
      aksi: "Yuk kerjain bareng, mulai dari langkah pertama",
      label: "Saran lanjutan"
    },
    en: {
      kode: ["Explain this code step by step", "Look for possible bugs or weak spots", "Make a shorter version"],
      angka: ["Recalculate and show the steps", "Show it as a table"],
      sumber: ["What is still uncertain in this answer?", "Summarize the sources"],
      langkah: ["Turn it into a checklist I can follow", "Which part do people get wrong most often?"],
      panjang: ["Summarize in 3 key points"],
      umum: ["Explain it more simply", "Give me a real example"],
      bahas: "Go deeper on {t}",
      pakai: "Show me how to use {t}",
      banding: "Compare {a} vs {b} for my case",
      aksi: "Let's do it together, starting with step one",
      label: "Follow-up suggestions"
    }
  };

  /* Obrolan perasaan atau krisis: tidak ada saran (Dea cukup mendengarkan). */
  var RE_PERASAAN = /\b(sedih|nangis|menangis|capek hidup|putus asa|bunuh|mengakhiri hidup|menyakiti diri|kesepian|depresi|cemas|panik|takut|galau|hancur|stres|stress|sakit hati|patah hati|kangen|rindu|sayang|pacar|i feel sad|lonely|anxious|depressed|suicid)/i;

  /* ---- istilah dari isi jawaban (markdown asli): teks tebal dan kode sebaris ---- */
  var STOP = /^(tips?|catatan|note|penting|intinya|kesimpulan|ringkasnya|contoh|langkah|kenapa|mengapa|mau|cara|jadi|ini|itu|yang|solusi|opsi|pilihan|alternatif|hasil|why|how|summary|example|steps?)\b/i;
  var UMUM_KODE = /^(true|false|null|undefined|none)$/i;
  function bersih(t) { return String(t).replace(/^[\s\d.)\-•*]+/, "").replace(/[\s:：.,;!]+$/, "").replace(/\s+/g, " ").trim(); }
  function layak(t, kode) {
    if (t.length < 3 || t.length > 32 || /\?/.test(t)) return false;
    if (t.split(" ").length > 4) return false;
    if (kode) return !UMUM_KODE.test(t) && /[_.\/(\-]|[a-z][A-Z]/.test(t);   // kode: hanya yang berbentuk perintah/jalur/nama fungsi, bukan kata biasa
    return !STOP.test(t) && /[A-Za-z]{3}/.test(t);
  }
  function hitungMuncul(teks, t) {
    var h = teks.toLowerCase(), n = t.toLowerCase(), c = 0, i = -1;
    while ((i = h.indexOf(n, i + 1)) !== -1) c++;
    return c;
  }
  /* Istilah paling relevan: sering disebut, nyambung dengan pertanyaan, dan condong ke bagian akhir jawaban (tempat kesimpulan/langkah berikut). */
  function istilah(q, a) {
    var cand = [], seen = {}, m, re = /\*\*([^*\n]{2,60})\*\*|`([^`\n]{2,40})`/g, kata = {};
    String(q).toLowerCase().split(/[^a-z0-9_]+/).forEach(function (w) { if (w.length >= 4) kata[w] = 1; });
    while ((m = re.exec(a))) {
      var kode = m[2] != null, t = bersih(kode ? m[2] : m[1]);
      if (!layak(t, kode) || seen[t.toLowerCase()]) continue;
      seen[t.toLowerCase()] = 1;
      var cocok = 0; t.toLowerCase().split(/[^a-z0-9_]+/).forEach(function (w) { if (kata[w]) cocok++; });
      cand.push({ t: t, kode: kode, pos: m.index / Math.max(a.length, 1), cocok: cocok });
    }
    cand.forEach(function (c) { c.skor = Math.min(hitungMuncul(a, c.t), 6) + 2 * c.cocok + 2 * c.pos; });
    cand.sort(function (x, y) { return y.skor - x.skor; });
    return cand;
  }
  /* Dua pilihan yang disandingkan di jawaban, mis. **Vercel** atau **Netlify**. */
  function pasangan(a) {
    var m = /\*\*([^*\n]{2,24})\*\*\s*(?:atau|dan|or|and|vs\.?|\/|,)\s*\*\*([^*\n]{2,24})\*\*/i.exec(a);
    if (!m) return null;
    var x = bersih(m[1]), y = bersih(m[2]);
    return x && y && x.toLowerCase() !== y.toLowerCase() && !STOP.test(x) && !STOP.test(y) ? [x, y] : null;
  }
  var RE_BISA = /\b(bisa (?:gak|nggak|ga|ngga|tidak)|bisakah|gimana cara|bagaimana cara|how (?:do|can) i|can (?:you|i|we)|is it possible)\b/i;

  /* Obrolan santai: saran berupa balasan yang cocok dengan topik. Topik tak dikenal = tanpa saran (lebih baik daripada ngawur). */
  var RE_INFO = /\b(apa|apakah|gimana|bagaimana|kenapa|mengapa|jelaskan|jelasin|cara|berapa|kapan|dimana|siapa|how|what|why|when|where|who|explain)\b/i;
  var SANTAI = [
    [/\b(mobile legends?|mlbb|mabar|push rank|ff|free fire|pubg|valorant|genshin|game)\b/i, ["Rekomendasiin hero atau role buat aku", "Kasih tips biar menang", "Tadi aku kalah, hibur dong"], ["Recommend a role for me", "Give me tips to win"]],
    [/\b(lagu|musik|album|spotify|playlist|konser|song|music)\b/i, ["Rekomendasiin lagu yang mirip", "Lagu favoritmu apa?"], ["Recommend similar songs", "What's your favorite song?"]],
    [/\b(makan|laper|lapar|kopi|ngopi|cafe|kafe|masak|food|coffee)\b/i, ["Rekomendasiin menu dong", "Enaknya makan apa ya?"], ["Recommend something to eat", "What should I eat?"]],
    [/\b(ngoding|koding|coding|bug|deploy|tugas|kuliah|kerja|belajar|study|homework)\b/i, ["Bantuin aku dong", "Semangatin aku"], ["Help me with it", "Cheer me on"]],
    [/\b(tidur|begadang|ngantuk|capek|sleep|tired)\b/i, ["Temenin ngobrol bentar", "Ingetin aku biar istirahat"], ["Chat with me a bit", "Tell me to rest"]]
  ];
  function santai(tanya, jawab, lang) {
    // pesan user didahulukan; kalau pendek ("iya", "brother"), lihat juga jawaban Dea
    var cocok = function (teks) { for (var i = 0; i < SANTAI.length; i++) if (SANTAI[i][0].test(teks)) return SANTAI[i][lang === "en" ? 2 : 1].slice(0, 3); return null; };
    return cocok(tanya) || cocok(jawab) || [];
  }

  function isi(t, tpl) { return tpl.replace("{t}", t); }

  /* Saran berdasarkan bentuk jawaban (cadangan, sama seperti sebelumnya). */
  function bentuk(tanya, jawab, L) {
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
    return { out: out, langkah: langkah, kode: kode };
  }

  function pilih(q, a, lang) {
    var L = BAHASA[lang === "en" ? "en" : "id"];
    var tanya = String(q || ""), jawab = String(a || "");
    if (jawab.length < 140) return [];
    if (RE_PERASAAN.test(tanya.replace(/\bsayang\b/gi, ""))) return [];
    if (/\b(beb|sayang|wkwk\w*|haha\w*|menurut (km|kamu|lo|lu))\b/i.test(tanya)) return santai(tanya, jawab, lang);
    var b = bentuk(tanya, jawab, L), out = [];

    /* 1) Saran yang nyambung dengan isi jawaban (maks 2), supaya tidak terasa generik. */
    var topik = [], ist = istilah(tanya, jawab), pas = pasangan(jawab);
    if (b.langkah && RE_BISA.test(tanya)) topik.push(L.aksi);
    if (pas) topik.push(L.banding.replace("{a}", pas[0]).replace("{b}", pas[1]));
    var pakaiPas = pas ? pas.join("|").toLowerCase() : "";
    var sisa = ist.filter(function (c) { return pakaiPas.indexOf(c.t.toLowerCase()) === -1; });
    if (sisa[0]) topik.push(isi(sisa[0].t, sisa[0].kode ? L.pakai : L.bahas));
    if (sisa[1] && !pas && !topik.length) topik.push(isi(sisa[1].t, sisa[1].kode ? L.pakai : L.bahas));
    out = topik.slice(0, 2);
    if (!out.length && !b.out.length && !RE_INFO.test(tanya)) return santai(tanya, jawab, lang);

    /* 2) Lengkapi dengan saran bentuk jawaban, lalu saran umum (perilaku lama). */
    out = out.concat(b.out);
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
