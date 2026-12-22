/* Suara Dea lewat Worker (Gemini, cadangan Chirp 3 HD; tidak ada suara bawaan browser).
   Akun login: berkas tersimpan di server. Tamu (atau gagal tersimpan): IndexedDB, maksimal SIMPAN potongan.
   Jawaban panjang dibacakan per potongan (tiap potongan 1 jatah); potongan berikutnya disiapkan selagi yang sekarang diputar.
   Status: diam -> muat -> main <-> jeda, atau gagal (bisa dicoba lagi dari potongan yang sama). */
(function () {
  const WORKER = "https://dme-ai.calvfinka.workers.dev";
  const HENING = "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==";
  const PANJANG = 600, MAKS_POTONG = 8, LAJU = [1, 1.25, 1.5], SIMPAN = 30;
  const chirp = new Set(); // id pesan / teks yang suaranya buatan Chirp
  const T = (s) => (window.DeaI18n ? window.DeaI18n.t(s) : s);
  const audio = new Audio();
  const cache = new Map(); // potongan teks -> Promise URL audio, supaya putar ulang tidak memotong jatah lagi
  const pemutar = new Set();
  let giliran = 0, status = "diam", teks = "", potong = [], ke = 0, laju = 0, pesan = "", urlKini = "", mid = "", buatUlang = false;

  const svg = (d) => '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + "</svg>";
  const IKON = {
    suara: svg('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 6a9 9 0 0 1 0 12"/>'),
    jeda: svg('<path d="M9 5v14M15 5v14"/>'),
    putar: svg('<path d="M7 5v14l11-7z" fill="currentColor"/>'),
    stop: svg('<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>'),
  };

  /* Buang markdown, tautan, dan emoji, lalu pecah di batas kalimat. */
  function pecah(mentah) {
    const bersih = String(mentah || "")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/https?:\/\/\S+/g, " ")
      .replace(/\[\d{1,2}\]/g, "")
      .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "")
      .replace(/^\s*([-•]|\d+\.)\s+/gm, "")
      .replace(/[*_`#<>|]/g, "")
      .replace(/([^.!?:;,\s])[ \t]*\n+/g, "$1. ")
      .replace(/\s+/g, " ").trim();
    const hasil = [];
    let sisa = bersih;
    while (sisa.length > PANJANG && hasil.length < MAKS_POTONG) {
      const jendela = sisa.slice(0, PANJANG);
      let n = Math.max(jendela.lastIndexOf(". "), jendela.lastIndexOf("! "), jendela.lastIndexOf("? ")) + 1;
      if (n < PANJANG / 3) n = jendela.lastIndexOf(" ") + 1 || PANJANG;
      hasil.push(sisa.slice(0, n).trim());
      sisa = sisa.slice(n).trim();
    }
    if (sisa && hasil.length < MAKS_POTONG) hasil.push(sisa);
    return hasil;
  }

  /* IndexedDB: kunci = teks potongan. Semua galat diabaikan supaya suara tetap jalan. */
  function db(mode, kerja) {
    return new Promise((selesai) => {
      try {
        const o = indexedDB.open("dea-suara", 1);
        o.onupgradeneeded = () => o.result.createObjectStore("a", { keyPath: "k" }).createIndex("t", "t");
        o.onerror = () => selesai(null);
        o.onsuccess = () => {
          const tx = o.result.transaction("a", mode);
          const r = kerja(tx.objectStore("a"));
          tx.oncomplete = () => { o.result.close(); selesai(r && r.result); };
          tx.onerror = tx.onabort = () => { o.result.close(); selesai(null); };
        };
      } catch (e) { selesai(null); }
    });
  }
  const taruh = (isi) => db("readwrite", (s) => {
    s.put(isi);
    const n = s.count();
    n.onsuccess = () => {
      let lebih = n.result - SIMPAN;
      if (lebih > 0) s.index("t").openCursor().onsuccess = (e) => {
        const c = e.target.result;
        if (c && lebih-- > 0) { c.delete(); c.continue(); }
      };
    };
  });

  async function minta(bagian, id, part, ulang) {
    const token = window.DeaAuth ? await window.DeaAuth.token() : null;
    const tandai = (m) => chirp[m === "chirp" ? "add" : "delete"](id || bagian);
    if (!ulang) {
      const ada = await db("readonly", (s) => s.get(bagian));
      if (ada) { if (ada.mesin === "chirp") tandai("chirp"); return URL.createObjectURL(ada.blob); }
    }
    // tunggu pesan selesai disimpan dulu, supaya Worker bisa mencatat nama berkasnya
    const cloud = token && window.DeaAuth.cloud;
    if (cloud && cloud.selesai) await cloud.selesai();
    const res = await fetch(WORKER, {
      method: "POST",
      headers: Object.assign({ "Content-Type": "application/json" }, token ? { Authorization: "Bearer " + token } : {}),
      body: JSON.stringify({ voice: true, text: bagian, msgId: id || undefined, part, ulang: ulang || undefined }),
      signal: AbortSignal.timeout(75000),
    });
    if (window.DeaQuota) window.DeaQuota.read(res);
    if (!res.ok || !/audio|octet/.test(res.headers.get("Content-Type") || "")) {
      const j = await res.json().catch(() => null);
      const e = new Error("tanpa suara");
      e.pesan = j && j.message;
      throw e;
    }
    const blob = await res.blob(), mesin = res.headers.get("X-Suara-Mesin") || "gemini";
    tandai(mesin);
    if (res.headers.get("X-Suara-Simpan") !== "1") await taruh({ k: bagian, blob, mesin, t: Date.now() });
    else if (ulang) await db("readwrite", (s) => s.delete(bagian));
    return URL.createObjectURL(blob);
  }
  function ambil(i, ulang) {
    const bagian = potong[i], k = mid + "|" + i + "|" + bagian;
    let p = cache.get(k);
    if (p && !ulang) return p;
    const lama = p;
    p = minta(bagian, mid, i, ulang);
    cache.set(k, p);
    p.catch(() => { if (lama) cache.set(k, lama); else cache.delete(k); });
    if (cache.size > 24) {
      const tua = cache.keys().next().value;
      cache.get(tua).then((u) => URL.revokeObjectURL(u), () => {});
      cache.delete(tua);
    }
    return p;
  }

  function atur(s) { status = s; pemutar.forEach(gambar); }

  async function mainkan(i, ulang) {
    const mine = ++giliran;
    ke = i; urlKini = "";
    audio.pause();
    atur("muat");
    try {
      const url = await ambil(i, ulang);
      if (mine !== giliran) return; // sudah dihentikan atau diganti
      urlKini = url;
      audio.src = url;
      audio.playbackRate = LAJU[laju];
      try { await audio.play(); }
      catch (e) {
        if (mine !== giliran) return;
        if (e.name !== "NotAllowedError") throw e;
        return atur("jeda"); // browser menolak putar otomatis: tinggal ketuk putar
      }
      if (mine !== giliran) return;
      atur("main");
      if (potong[i + 1]) ambil(i + 1, ulang).catch(() => {});
    } catch (e) {
      if (mine !== giliran) return;
      pesan = e.pesan || T("Suara lagi nggak bisa.");
      atur("gagal");
    }
  }

  function stop() {
    giliran++;
    audio.pause();
    teks = ""; potong = []; ke = 0; urlKini = "";
    atur("diam");
  }
  function ucap(mentah, id, ulang) {
    stop();
    mid = id || ""; buatUlang = !!ulang;
    teks = String(mentah || "");
    potong = pecah(teks);
    if (potong.length) mainkan(0, buatUlang);
  }

  /* HP hanya mengizinkan audio yang dimulai dari ketukan: buka kunci saat tombol ditekan. */
  function buka() {
    audio.src = HENING;
    const p = audio.play();
    if (p) p.catch(() => {});
  }

  /* Klip hening pembuka kunci juga memicu event: abaikan yang bukan potongan yang sedang diputar. */
  audio.addEventListener("ended", () => {
    if (!urlKini || audio.src !== urlKini) return;
    if (ke + 1 < potong.length) mainkan(ke + 1, buatUlang); else stop();
  });
  audio.addEventListener("pause", () => { if (status === "main" && !audio.ended) atur("jeda"); });
  audio.addEventListener("play", () => { if (status === "jeda" && urlKini) atur("main"); });
  audio.addEventListener("timeupdate", () => { if (status === "main" || status === "jeda") pemutar.forEach(maju); });

  function maju(el) {
    if (el.dataset.teks !== teks) return;
    const bar = el.querySelector(".ds-isi");
    if (bar) bar.style.width = (100 * (ke + (audio.duration ? audio.currentTime / audio.duration : 0)) / potong.length) + "%";
  }

  function tombolKecil(kelas, isi, label, aksi) {
    const b = document.createElement("button");
    b.type = "button"; b.className = kelas; b.innerHTML = isi;
    b.setAttribute("aria-label", label); b.title = label;
    b.addEventListener("click", (e) => { e.stopPropagation(); aksi(); });
    return b;
  }
  const span = (kelas, isi) => { const s = document.createElement("span"); s.className = kelas; if (isi) s.textContent = isi; return s; };
  const mulai = (el, ulang) => () => { buka(); ucap(el.dataset.teks, el.dataset.mid, ulang); };

  function gambar(el) {
    const s = teks && el.dataset.teks === teks ? status : "diam";
    el.dataset.status = s;
    el.textContent = "";
    if (s === "diam") {
      const b = tombolKecil("ds-dengar", IKON.suara, T("Dengar"), mulai(el));
      b.appendChild(span("", T("Dengar")));
      el.appendChild(b);
      if (chirp.has(el.dataset.mid || pecah(el.dataset.teks)[0])) el.appendChild(tombolKecil("ds-ulang", T("Buat ulang suara"), T("Buat ulang suara pakai Gemini"), mulai(el, true)));
      return;
    }
    const henti = tombolKecil("ds-ikon", IKON.stop, T("Berhenti dengar"), stop);
    if (s === "gagal") {
      const info = span("ds-info", pesan);
      info.setAttribute("role", "status");
      el.append(info, tombolKecil("ds-ulang", T("Coba lagi"), T("Coba lagi"), () => { buka(); mainkan(ke, buatUlang); }), henti);
      return;
    }
    if (s === "muat") {
      el.append(span("ds-putaran"), span("ds-info", T("Menyiapkan suara…")), henti);
      return;
    }
    const jalan = s === "main";
    const gelombang = span("ds-gelombang");
    gelombang.append(span(""), span(""), span(""), span(""));
    const jalur = span("ds-jalur");
    jalur.appendChild(span("ds-isi"));
    el.append(
      tombolKecil("ds-ikon ds-utama", jalan ? IKON.jeda : IKON.putar, T(jalan ? "Jeda" : "Lanjutkan"), () => {
        if (audio.paused) audio.play().catch(() => {}); else audio.pause();
      }),
      gelombang, jalur,
      tombolKecil("ds-laju", String(LAJU[laju]).replace(".", ",") + "×", T("Kecepatan"), () => {
        laju = (laju + 1) % LAJU.length;
        audio.playbackRate = LAJU[laju];
        pemutar.forEach(gambar);
      }),
      henti
    );
    maju(el);
  }

  function tombol(isi, m) {
    pemutar.forEach((p) => { if (p.dataset.dipasang && !p.isConnected) pemutar.delete(p); });
    const el = document.createElement("div");
    el.className = "d-suara";
    el.dataset.teks = String(isi || "");
    el.dataset.mid = (m && m.id) || "";
    if (m && m.suara && Object.values(m.suara).some((n) => /chirp/.test(n))) chirp.add(el.dataset.mid);
    el.addEventListener("click", (e) => e.stopPropagation());
    pemutar.add(el);
    gambar(el);
    requestAnimationFrame(() => { el.dataset.dipasang = "1"; });
    return el;
  }

  document.addEventListener("click", (e) => {
    const t = e.target.closest ? e.target.closest("#stop, #close-voice, #new-chat, #listen, .hist") : null;
    if (!t) return;
    stop();
    if (t.id === "listen") buka();
  }, true);

  window.DeaSuara = { ucap, stop, tombol, pecah };
})();
