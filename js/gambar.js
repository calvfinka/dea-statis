/* Generate gambar di sisi klien: deteksi niat, panggil Worker, kartu gambar + unduh, simpan di riwayat akun. */
(function () {
  const WORKER = "https://dme-ai.calvfinka.workers.dev";
  const T = (s) => (window.DeaI18n ? window.DeaI18n.t(s) : s);

  /* Sengaja ketat: hanya permintaan di AWAL pesan, supaya obrolan biasa ("gambaran biaya trip", "gambar ini bagus ga?") tetap ke chat. */
  const SAPA = "(?:(?:hai|halo|hei|dea|beb|tolong|coba|dong|please|pls|bisa(?:kah)?|boleh|aku|saya|gue|gw|mau|pengen|ingin)[\\s,]+)*";
  const BENDA = "(?:gambar|ilustrasi)"; // gambarin / gambarkan ditangani pola di atasnya
  const POLA = [
    new RegExp("^" + SAPA + "(?:buatin|buatkan|bikinin|bikinkan|buat|bikin|generate|minta|kasih)(?:\\s+(?:aku|saya|gue|gw|dong|in|sebuah|satu|1))*\\s+(?:gambar|ilustrasi)\\b", "i"),
    new RegExp("^" + SAPA + "(?:gambarin|gambarkan|lukisin|lukiskan|ilustrasikan|ilustrasiin)\\b(?!\\s+(?:secara|situasi|kondisi|keadaan|bagaimana|gimana|alur|perasaan))", "i"),
    new RegExp("^" + SAPA + BENDA + "\\b(?!\\s+(?:ini|itu|tadi|yang|apa|siapa|di\\s|dari))", "i"),
    /^(?:please\s+|can you\s+)?(?:draw|illustrate)\b|^(?:please\s+|can you\s+)?(?:generate|create|make)\s+(?:me\s+)?(?:an?\s+)?(?:image|picture|illustration|drawing)\b/i,
  ];
  function niat(text) {
    const t = String(text || "").trim();
    if (!t || t.length > 600) return false;
    if (!POLA.some((p) => p.test(t))) return false;
    if (/\?\s*$/.test(t) && /\b(gimana|bagaimana|kenapa|apa|how|what|why)\b/i.test(t)) return false; // pertanyaan, bukan permintaan gambar
    return !/^\S+\s*$/.test(t); // satu kata saja ("gambar") belum jelas mau apa
  }

  /* Gambar Pollinations baru dibuat saat URL dibuka, jadi ditunggu sampai termuat. */
  function muat(url) {
    return new Promise((ok, gagal) => {
      const img = new Image();
      const timer = setTimeout(() => { img.src = ""; gagal(new Error("timeout")); }, 90000);
      img.onload = () => { clearTimeout(timer); ok(); };
      img.onerror = () => { clearTimeout(timer); gagal(new Error("gagal")); };
      img.src = url;
    });
  }

  /* -> { img } | { pesan } (ditolak / jatah: tampil sebagai balasan) | { gagal:true, pesan } (bisa dicoba lagi) */
  async function minta(q, token) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 90000);
    try {
      const res = await fetch(WORKER, {
        method: "POST",
        headers: Object.assign({ "Content-Type": "application/json" }, token ? { Authorization: "Bearer " + token } : {}),
        body: JSON.stringify({ gambar: true, q }),
        signal: ctl.signal,
      });
      if (window.DeaQuota) window.DeaQuota.read(res);
      const j = await res.json().catch(() => ({}));
      if (res.status === 429 || res.status === 403 || res.status === 400) return { pesan: j.message || T("Permintaan ini belum bisa diproses.") };
      const g = j.gambar;
      if (!res.ok || !g || !aman(g.url)) return { gagal: true, pesan: j.message };
      await muat(g.url);
      return { img: { url: g.url, anatomi: !!g.anatomi } };
    } catch (e) {
      return { gagal: true };
    } finally { clearTimeout(timer); }
  }

  const aman = (u) => typeof u === "string" && /^https:\/\//i.test(u) && u.length < 4000;

  async function unduh(url, box) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "dea-gambar-" + Date.now() + (/png/.test(blob.type) ? ".png" : /webp/.test(blob.type) ? ".webp" : ".jpg");
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (e) {
      // unduh langsung diblokir: beri tautan, pengguna bisa menyimpan dari tab baru
      if (box.querySelector(".d-img-alt")) return;
      const a = document.createElement("a");
      a.className = "d-img-alt"; a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer";
      a.textContent = T("Unduhan gagal. Buka gambarnya, lalu tekan lama untuk menyimpan.");
      box.appendChild(a);
    }
  }

  function tombol(label, fn) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "d-img-btn"; b.textContent = T(label);
    b.addEventListener("click", (e) => { e.stopPropagation(); fn(b); });
    return b;
  }

  function kartu(data, alt) {
    const box = document.createElement("figure");
    box.className = "d-img";
    if (!data || !aman(data.url)) return box;
    const img = new Image();
    img.width = 1024; img.height = 1024; img.alt = alt || T("Gambar buatan Dea");
    const retry = tombol("Muat ulang gambar", () => { box.classList.remove("rusak"); img.src = ""; img.src = data.url; });
    retry.classList.add("d-img-retry");
    img.onerror = () => box.classList.add("rusak");
    img.onload = () => box.classList.remove("rusak");
    img.src = data.url;
    box.appendChild(img);
    if (data.anatomi) {
      const c = document.createElement("figcaption");
      c.textContent = T("Ilustrasi buatan AI. Bentuk dan labelnya bisa salah, cocokkan dengan buku atau sumber medis.");
      box.appendChild(c);
    }
    box.appendChild(retry);
    const dl = tombol("Unduh gambar", () => unduh(data.url, box));
    dl.classList.add("d-img-dl");
    box.appendChild(dl);
    return box;
  }

  /* Riwayat akun: URL disimpan sebagai penanda di ujung content. */
  function kemas(text, img) {
    return text + "\n<!--img:" + encodeURIComponent(JSON.stringify({ url: img.url, anatomi: !!img.anatomi })) + "-->";
  }
  function bongkar(msg) {
    const m = /\n<!--img:([^\s>]+)-->$/.exec(msg.content || "");
    if (!m) return msg;
    try {
      const img = JSON.parse(decodeURIComponent(m[1]));
      if (aman(img.url)) msg.img = img;
    } catch (e) {}
    msg.content = msg.content.slice(0, m.index);
    return msg;
  }

  window.DeaGambar = { niat, minta, kartu, kemas, bongkar };
})();
