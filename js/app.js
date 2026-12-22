(function () {
  const KEY = "dea-pack-v1";
  const PERSONAS = {
    ceria: { label: "Ceria", blurb: "Hangat, ringan, nemenin kayak bestie yang lagi semangat.", sample: "Hai. Aku Dea. Cerita aja, aku dengerin sambil senyum." },
    galak: { label: "Galak", blurb: "Tegas dan to the point. Tetap sayang, tidak menghina.", sample: "Duduk dulu. Cerita yang jujur, jangan muter-muter." },
    manja: { label: "Manja", blurb: "Lembut dan nempel. Minta perhatian, tetap sopan.", sample: "Jangan pergi dulu. Aku mau nemenin kamu hari ini." },
  };
  const MODES = {
    ngobrol: { label: "Ngobrol", title: "Mau ngobrol apa hari ini?", hint: "Curhat, jokes, atau sekadar ditemenin. Dea tidak buru-buru.", placeholder: "Curhat aja…", prompts: ["Lagi capek banget nih", "Temenin ngobrol dong", "Bikinin jokes receh"] },
    gunung: { label: "Gunung", title: "Mau naik gunung mana?", hint: "Kerangka itinerary, checklist, dan hal yang wajib dicek di pengelola.", placeholder: "Tanya soal pendakian…", prompts: ["Itinerary Gunung Prau 2 hari", "Gunung apa yang cocok untuk pemula?", "Checklist perlengkapan naik gunung"] },
    konser: { label: "Konser", title: "Konser mana yang mau kamu datangi?", hint: "Budget, cara pergi, dan titik kumpul. Tanggal pasti dicek di sumber resmi.", placeholder: "Tanya soal konser…", prompts: ["Budget nonton festival di Jakarta", "Tips pergi konser sendirian", "Cara patungan tiket sama teman"] },
    trip: { label: "Trip", title: "Mau jalan ke mana kali ini?", hint: "Rute harian dan hitungan patungan, tanpa mengarang harga kaku.", placeholder: "Mau trip ke mana?", prompts: ["Itinerary Jogja 3 hari 2 malam", "Hitung patungan trip 4 orang", "Spot santai dekat Bandung"] },
  };
  const CRISIS = "Aku di sini, dan kamu nggak harus nanggung ini sendirian. Kalau pikiran menyakiti diri muncul, hubungi orang yang kamu percaya sekarang, atau layanan darurat 119 / 112. Aku teman ngobrol, bukan pengganti bantuan profesional. Mau cerita pelan-pelan, aku tetap dengerin.";

  const CRISIS_EN = "I'm here, and you don't have to carry this alone. If thoughts of hurting yourself come up, contact someone you trust now, or your local emergency number (112 in many countries, 119 or 112 in Indonesia). I'm someone to talk to, not a replacement for professional help. Take your time telling me, I'm still listening.";
  const T = (s) => (window.DeaI18n ? window.DeaI18n.t(s) : s);
  const EN = !!(window.DeaI18n && window.DeaI18n.lang === "en");
  // tampilan saja: id persona/mode yang dikirim ke Worker tidak berubah
  Object.values(PERSONAS).forEach((p) => { p.label = T(p.label); p.blurb = T(p.blurb); p.sample = T(p.sample); });
  Object.values(MODES).forEach((m) => { ["label", "title", "hint", "placeholder"].forEach((k) => { m[k] = T(m[k]); }); m.prompts = m.prompts.map(T); });

  const $ = (id) => document.getElementById(id);
  let state = load();
  let kenalBaru = false; // pesan ini = jawaban nama dari tamu (Dea baru kenalan)
  let pending = false;
  let liveText = ""; // teks jawaban yang sedang mengalir dari Worker (kosong = belum ada / tidak streaming)
  let liveShown = false;
  let gen = 0;
  let rec = null;
  let heard = "";
  let failure = null; // jawaban gagal diambil di ai.gowithdme.com: {chatId, msgId, text, files, opts}
  const ONLINE_HOST = location.hostname === "ai.gowithdme.com";

  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === "x" ? r : (r & 3) | 8).toString(16); });
  }
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const AUTH = () => window.DeaAuth || null;
  const signedIn = () => !!(AUTH() && AUTH().user);
  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || "null");
      if (raw && raw.persona && raw.mode) { raw.persona = "ceria"; (raw.chats || []).forEach((c) => { c.persona = "ceria"; }); return raw; } // satu suasana saja: semua obrolan lama dipaksa ke satu gaya
    } catch (e) {}
    return { persona: "ceria", mode: "ngobrol", chats: [], activeId: null };
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(state)); }
  function theme() { return document.documentElement.classList.contains("dark") ? "dark" : "light"; }
  function setTheme(next) {
    document.documentElement.classList.toggle("dark", next === "dark");
    localStorage.setItem("dea-theme", next);
    document.querySelectorAll("#theme-home, #theme-chat").forEach((b) => {
      b.setAttribute("aria-label", T(next === "dark" ? "Mode terang" : "Mode gelap"));
    });
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", next === "dark" ? "#1f1e1c" : "#faf9f6");
  }
  function active() { return state.chats.find((c) => c.id === state.activeId) || null; }
  function ensure() {
    if (active()) return state.activeId;
    const chat = { id: uid(), title: "Obrolan baru", persona: state.persona, mode: state.mode, msgs: [], updated: Date.now() };
    state.chats.unshift(chat);
    state.chats = state.chats.slice(0, 40);
    state.activeId = chat.id;
    save();
    return chat.id;
  }

  function pick(arr, seed) {
    let h = 0;
    for (let i = 0; i < seed.length; i++) h = (h + seed.charCodeAt(i) * (i + 1)) % 997;
    return arr[h % arr.length];
  }
  function echo(text) {
    const t = text.replace(/\s+/g, " ").trim();
    if (!t) return "itu";
    return t.length > 84 ? t.slice(0, 81) + "…" : t;
  }
  function detect(q, mode) {
    if (/bunuh diri|pengen mati|nyakitin diri|self harm|mengakhiri hidup/.test(q)) return "crisis";
    if (/joke|jokes|lucu|receh|lawak/.test(q)) return "joke";
    if (mode === "gunung" || /gunung|pendakian|summit|basecamp|prau|semeru|bromo|rinjani|merbabu|checklist perlengkapan/.test(q)) return "gunung";
    if (mode === "konser" || /konser|festival|tiket|lineup|nonton/.test(q)) return "konser";
    if (mode === "trip" || /trip|itinerary|jalan-jalan|liburan|jogja|bandung|bali|patungan/.test(q)) return "trip";
    if (/capek|lelah|burnout|pegal|ngantuk banget/.test(q)) return "capek";
    if (/sedih|galau|nangis|putus|kesepian|hampa/.test(q)) return "sedih";
    if (/^(hai|halo|hai dea|hei|pagi|siang|malam)\b/.test(q) || q.length < 8) return "halo";
    if (/tugas|deadline|skripsi|kerjaan|produktif|to-do|todo|rapihin/.test(q)) return "tugas";
    return "default";
  }
  function mountain(q) {
    if (q.includes("prau")) return "Gunung Prau cocok buat yang baru mulai. Jalur yang sering dipakai dari Dieng (Patak Banteng atau Kalilembu), biasanya 1–2 hari, puncaknya ramai karena sunrise. Bawa jaket angin, headlamp, jas hujan, dan air cukup. Kuota dan status buka dicek ke pengelola sebelum berangkat, jangan andalin kabar di story orang.";
    if (q.includes("semeru")) return "Semeru bukan gunung santai. Butuh simaksi, kuota, dan cek status aktivitas vulkanik di PVMBG atau pengelola. Jalur umum lewat Ranu Pane. Kalau cuaca atau status naik, jangan nekat. Aku bisa susunkan kerangka hari, tapi keputusan aman tetap di kamu dan aturan resmi.";
    if (q.includes("bromo")) return "Bromo lebih ke kawasan sunrise daripada pendakian teknis. Penanjakan subuh, lautan pasir, lalu kawah. Bawa jaket tebal, datang lebih awal, dan hormati warga Tengger. Jeep sering dipatungan. Cek jam buka dan cuaca, kabut bisa bikin view hilang total.";
    if (/pemula/.test(q)) return "Buat pemula, pilih yang durasinya pendek dan pengelolanya jelas: Prau, Papandayan, atau Andong sering jadi langkah pertama. Hindari yang butuh simaksi ketat kalau kamu belum pernah kemah. Yang penting sepatu sudah dipakai jalan, bukan baru dibeli di hari H.";
    return "Sebut nama gunung, jumlah hari, dan kamu pemula atau sudah biasa. Nanti aku pecah jadi jam berangkat, pos, dan checklist. Harga tiket dan status buka berubah, jadi aku kasih kerangka, bukan angka palsu.";
  }
  function concert(q) {
    const city = /jakarta/.test(q) ? "Jakarta" : /bandung/.test(q) ? "Bandung" : /surabaya/.test(q) ? "Surabaya" : "kotamu";
    return "Oke, kerangka nonton di " + city + ". Pecah duit jadi empat: tiket (hanya kanal resmi), pulang-pergi, makan, dan darurat. Datang lebih awal, bawa powerbank, tentukan titik kumpul yang bukan pintu keluar, dan rencanakan pulang sebelum ojol menghilang. Aku tidak mengarang tanggal atau harga. Kasih tahu artis atau festivalnya, nanti aku bantu susun malamnya.";
  }
  function trip(q) {
    if (/jogja|yogyakarta/.test(q)) return "Jogja 3 hari 2 malam, versi santai.\n\nHari 1: sampai, cuci muka, Malioboro sore dan makan warmindo atau gudeg.\nHari 2: Keraton dan Taman Sari pagi, Prambanan sore kalau kaki masih kuat.\nHari 3: hutan pinus atau pantai selatan, pilih satu saja.\n\nPatungan 4 orang: satu penginapan, makan warung, motor opsional. Angka kamar cek di hari itu, aku tidak mengunci harga.";
    if (/bandung/.test(q)) return "Bandung enak kalau tidak dipaksa keliling semua spot foto. Pilih satu arah per hari: utara (Dago, lalu satu tempat alam seperti Tangkuban atau Kawah Putih) atau selatan yang lebih sepi. Sisakan sore buat duduk, bukan buat macet. Mau aku susunkan 2 hari berdasarkan kamu naik apa: kereta atau mobil?";
    if (/patungan/.test(q)) return "Patungan yang tidak berantem: tulis dulu penginapan, makan, bensin atau tiket, dan dana darurat. Bagi rata yang bersama, yang pribadi (oleh-oleh, kopi sendiri) tidak masuk. Satu orang pegang catatan, bukan empat orang ingat-ingat. Kasih angka kasar kamu, nanti aku bantu bagi.";
    return "Mau ke mana, berapa hari, dan berapa orang? Aku susun ritme paginya jalan, sorenya istirahat. Satu kota yang kamu sebut, aku kasih kerangka hari tanpa mengarang harga hotel.";
  }
  function localReply(persona, mode, history) {
    const last = [...history].reverse().find((m) => m.role === "user");
    const text = last ? last.content : "";
    const q = text.toLowerCase();
    const kind = detect(q, mode);
    if (kind === "crisis") return EN ? CRISIS_EN : CRISIS;
    let body = "";
    if (kind === "joke") body = pick(["Kenapa pendaki bawa jaket dua? Satu buat dingin, satu buat gaya di basecamp. Yang kedua lebih berat, anehnya.", "Deadline itu kayak sunrise di Prau: kelihatan indah dari jauh, pas deket baru sadar kamu belum siap.", "Aku tadi mau bikin jokes konser, tapi tiketnya sold out. Ya sudah, yang ini gratis."], text);
    else if (kind === "gunung") body = /checklist/.test(q) ? "Checklist naik gunung, versi yang benar-benar kepake:\n\n- Sepatu yang sudah dipakai, bukan baru\n- Jaket angin dan lapisan dalam\n- Headlamp plus baterai cadangan\n- Jas hujan, air, dan camilan asin\n- Kantong sampah, obat pribadi, powerbank\n- Cek status gunung dan surat izin kalau wajib\n\nMau aku sesuaikan buat 1 hari atau menginap?" : mountain(q);
    else if (kind === "konser") body = concert(q);
    else if (kind === "trip") body = trip(q);
    else if (kind === "capek") body = persona === "galak" ? "Berhenti dulu. Kamu bukan mesin. Sebut satu hal yang paling nguras hari ini, nanti aku potong jadi langkah 20 menit. Sisanya tidak harus selesai malam ini." : "Capek itu tanda kamu sudah berusaha, bukan tanda kamu lemah. Tarik napas bentar. Mau cerita isi harinya, atau mau aku susunkan istirahat 20 menit yang masuk akal?";
    else if (kind === "sedih") body = "Sedihnya valid, tidak usah dirapikan dulu. Aku tidak akan buru-buru kasih solusi. Kalau mau, cerita satu bagian yang paling berat. Kalau belum sanggup, kita diam bareng sebentar juga tidak apa-apa.";
    else if (kind === "halo") body = persona === "manja" ? "Akhirnya kamu datang. Mau curhat, atau aku yang mulai dengan nanya harimu?" : "Hai, aku Dea dari GoWithDME. Mau curhat, atau dibantu rencanain gunung, konser, atau trip?";
    else if (kind === "tugas") body = "Kita pecah biar kepala enteng.\n\n1. Versi jelek yang selesai dalam 25 menit.\n2. Satu bagian yang benar-benar dinilai orang.\n3. Sisanya dijadwalkan jamnya, bukan 'nanti'.\n\nMau mulai dari yang mana?";
    else body = 'Aku denger: "' + echo(text) + '". Mau aku tanggepin sebagai teman, atau kamu butuh langkah praktisnya? Satu saja, biar tidak berantakan.';
    if (persona === "galak" && kind !== "halo") return "Oke. " + body + " Jangan nanggung semuanya sendiri.";
    if (persona === "manja") return "Hei, aku di sini ya. " + body;
    return body;
  }

  /* Balasan dari Worker `dme-ai`. "" = pakai otak lokal. Login = kirim token supaya jatah dihitung per akun. */
  /* Penanda dari Worker: jawaban terputus di tengah dan tidak ada model yang bisa melanjutkan. Catatan ini jujur, bukan jawaban "lengkap" palsu. */
  const CUT_RE = /<!--cut-->/;
  const CUT_NOTE = "\n\n(Jawaban ini terputus karena koneksi. Ketik \"lanjutkan\" supaya Dea meneruskannya.)";
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function remoteReply(history, onChunk, onSources, files) {
    if (location.hostname !== "ai.gowithdme.com") return "";
    const message = history[history.length - 1].content;
    const ctrl = new AbortController();
    // Batas DIAM: abort hanya bila 45 dtk tidak ada byte baru (bukan batas total), jadi jawaban panjang yang terus mengalir tidak terpotong.
    let timer = setTimeout(() => ctrl.abort(), 60000);
    const bump = () => { clearTimeout(timer); timer = setTimeout(() => ctrl.abort(), 60000); };
    let raw = "";
    try {
      const token = AUTH() ? await AUTH().token() : null;
      const res = await fetch("https://dme-ai.calvfinka.workers.dev", {
        method: "POST",
        headers: Object.assign({ "Content-Type": "application/json" }, token ? { Authorization: "Bearer " + token } : {}),
        body: JSON.stringify(Object.assign({
          message,
          mode: "ngobrol", // satu mode: Dea mengenali topik gunung/konser/trip sendiri di server
          history: history.map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.content })),
          stream: true,
          attachments: files && files.length ? files : undefined,
          web: !($("h-web") && $("h-web").getAttribute("aria-pressed") === "false"),
          user_id: userId(),
          nama: window.DeaKenal && window.DeaKenal.name() ? window.DeaKenal.name() : undefined, // hanya nama panggilan
          kenal_baru: kenalBaru || undefined,
        }, window.DeaChatLog ? window.DeaChatLog.fields(state.activeId, state.persona) : {})),
        signal: ctrl.signal,
      });
      if (window.DeaQuota) window.DeaQuota.read(res);
      if (!res.ok) {
        // 429 (jatah/menit) dan 400 (pesan terlalu panjang) membawa pesan ramah dari Worker
        if (res.status === 429 || res.status === 400 || res.status === 413 || res.status === 403) {
          try { const d = await res.json(); if (d && d.message) return String(d.message); } catch (e) {}
        }
        return "";
      }
      if (!res.body || !res.body.getReader) { const tx = await res.text(); return cleanReply(tx) + (CUT_RE.test(tx) ? CUT_NOTE : ""); }
      const reader = res.body.getReader();
      const dec = new TextDecoder("utf-8");
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        bump();
        raw += dec.decode(value, { stream: true });
        if (onChunk && onChunk(cleanReply(raw)) === false) { ctrl.abort(); return ""; }
      }
      raw += dec.decode();
      if (onSources) onSources(readSources(raw));
      return cleanReply(raw) + (CUT_RE.test(raw) ? CUT_NOTE : "");
    } catch (e) {
      // putus di tengah jalan: pakai teks yang sudah datang (dengan catatan terputus). Kalau belum ada teks sama sekali: "" = gagal, akan dicoba ulang
      if (onSources) onSources(readSources(raw));
      const part = cleanReply(raw);
      return part ? part + CUT_NOTE : "";
    } finally {
      clearTimeout(timer);
    }
  }
  /* Daftar sumber dari penanda <!--src:...--> milik Worker. Hanya tautan http(s). */
  function readSources(raw) {
    const m = /<!--src:([^>]*?)-->/.exec(raw);
    if (!m) return [];
    try {
      // urutan dipertahankan supaya nomor kartu cocok dengan [n]
      return JSON.parse(decodeURIComponent(m[1])).map((s) => ({ t: String((s && s.t) || ""), u: String((s && s.u) || "") }));
    } catch (e) { return []; }
  }
  function userId() {
    try {
      let id = localStorage.getItem("dme_user_id");
      if (!id) { id = uid(); localStorage.setItem("dme_user_id", id); }
      return id;
    } catch (e) { return "web"; }
  }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  /* Streaming: bubble Dea yang tumbuh selagi jawaban datang (liveNode ada di blok "Teks mengalir halus" di bawah). */
  function failNode() {
    const box = el("div", "t-fail");
    box.setAttribute("role", "alert");
    const offline = typeof navigator.onLine === "boolean" && !navigator.onLine;
    box.appendChild(el("p", "", offline
      ? T("Sepertinya kamu sedang offline. Cek koneksi, lalu coba lagi.")
      : failure.pesan ? failure.pesan
      : failure.files && failure.files.length
        ? T("Dea belum bisa memproses lampirannya. Koneksi terputus atau terlalu lama. Lampirannya ikut dikirim ulang.")
        : T("Dea belum bisa menjawab. Koneksi ke server terputus atau terlalu lama.")));
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = T("Coba lagi");
    b.addEventListener("click", () => { const f = failure; if (f) send(f.text, Object.assign({}, f.opts, { retry: f })); });
    box.appendChild(b);
    return box;
  }
  /* Teks mengalir halus (v18): kecepatan tampil mengikuti jam (bukan jumlah frame), kata muncul utuh, potongan baru memudar masuk,
     **tebal** dan [n] langsung jadi elemen saat mengalir (tidak lompat saat jawaban selesai), dan DOM hanya ditambah, tidak ditulis ulang tiap frame.
     Layar hanya ikut turun bila pembaca memang sedang di bawah. */
  let liveShownLen = 0, livePrev = "", liveRaf = 0, liveLast = 0, liveAcc = 0, liveEpoch = 0;
  const calm = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const LIVE_BITS = /(\*\*|\[\d{1,2}\])/;
  function liveSync() {
    if (!liveText) { liveShownLen = 0; livePrev = ""; liveAcc = 0; liveEpoch++; return; }
    if (livePrev && !liveText.startsWith(livePrev.slice(0, Math.min(liveShownLen, livePrev.length)))) { liveShownLen = 0; liveAcc = 0; liveEpoch++; }
    livePrev = liveText;
    if (calm || liveShownLen > liveText.length) liveShownLen = liveText.length;
  }
  /* Susun teks ke bubble secara bertahap. Aturan **tebal** dan [n] sama dengan rich() di thread.js (tebal tidak melewati baris baru). */
  function liveUnwrap(st) {
    const s = st.strong;
    if (!s) return;
    s.replaceWith(document.createTextNode("**" + s.textContent));
    st.strong = null; st.cur = st.box;
  }
  function liveAdd(st, t, quiet) {
    if (!t) return;
    const s = document.createElement("span");
    if (!quiet) s.className = "nw";
    s.textContent = t;
    st.cur.appendChild(s);
  }
  function liveFill(b, quiet) {
    // penanda yang belum lengkap di ujung ("*" atau "[1") ditahan sampai utuh
    const head = liveText.slice(0, liveShownLen).replace(/\[\d{0,2}$/, "").replace(/([^*])\*$/, "$1");
    let st = b._lv;
    if (!st || st.epoch !== liveEpoch || st.pos > head.length) {
      b.textContent = "";
      st = b._lv = { pos: 0, epoch: liveEpoch, box: b, cur: b, strong: null };
      quiet = true; // isi ulang (node dibuat ulang / teks berganti): langsung tampil, tanpa memudar
    }
    if (head.length <= st.pos) return;
    const chunk = head.slice(st.pos);
    st.pos = head.length;
    chunk.split(LIVE_BITS).forEach((p) => {
      if (!p) return;
      if (p === "**") {
        if (!st.strong) {
          const s = document.createElement("strong");
          st.box.appendChild(s); st.strong = s; st.cur = s;
        } else if (!st.strong.textContent) {
          liveUnwrap(st); liveAdd(st, "**", quiet);
        } else { st.strong = null; st.cur = st.box; }
        return;
      }
      const c = /^\[(\d{1,2})\]$/.exec(p);
      if (c && !st.strong) {
        const sp = document.createElement("sup");
        sp.className = "cite"; sp.textContent = c[1];
        st.box.appendChild(sp);
        return;
      }
      if (st.strong) {
        const k = p.search(/[\n*]/);
        if (k > -1) { liveAdd(st, p.slice(0, k), quiet); liveUnwrap(st); liveAdd(st, p.slice(k), quiet); return; }
      }
      liveAdd(st, p, quiet);
    });
  }
  function liveNode() {
    liveSync();
    const n = msgNode({ role: "dea", content: "" });
    n.classList.add("live");
    liveFill(n.querySelector(".bubble"), true);
    return n;
  }
  function livePaint() {
    const boxes = Array.prototype.slice.call(document.querySelectorAll("#thread, #demo-log"));
    const stick = boxes.map((s) => s.scrollHeight - s.scrollTop - s.clientHeight < 140);
    document.querySelectorAll(".msg.live .bubble").forEach((b) => liveFill(b, calm));
    boxes.forEach((s, i) => { if (stick[i]) s.scrollTop = s.scrollHeight; });
  }
  function liveStep(ts) {
    liveRaf = 0;
    const dt = Math.min(80, liveLast ? ts - liveLast : 16);
    liveLast = ts;
    const total = liveText.length, back = total - liveShownLen;
    if (back > 0) {
      // makin banyak antrean, makin cepat mengejar (maks ~1,5 dtk tertinggal), tapi pelan dan rata saat antrean sedikit
      liveAcc += Math.min(2600, Math.max(70, back * 2.4)) * dt / 1000;
      const n = Math.floor(liveAcc);
      if (n > 0) {
        liveAcc -= n;
        let to = Math.min(total, liveShownLen + n);
        // kata yang sedang tampil diselesaikan bila sisanya sudah ada di antrean
        if (to < total && !/\s/.test(liveText[to - 1]) && !/\s/.test(liveText[to])) {
          const sp = liveText.slice(to, to + 14).search(/\s/);
          if (sp > -1) to += sp;
        }
        liveShownLen = to;
      }
    }
    livePaint();
    if (liveShownLen < liveText.length) liveRaf = requestAnimationFrame(liveStep);
    else liveLast = 0;
  }
  function updateLive() {
    liveSync();
    if (calm) { livePaint(); return; }
    if (!liveRaf) liveRaf = requestAnimationFrame(liveStep);
  }
  /* Setelah aliran selesai, habiskan antrean dulu (maks 1,8 dtk) supaya ujung jawaban tidak muncul tiba-tiba. */
  function liveDrain(token) {
    if (calm || !liveText || liveShownLen >= liveText.length) return Promise.resolve();
    return new Promise((done) => {
      const t0 = Date.now();
      const tick = () => { if (token !== gen || liveShownLen >= liveText.length || Date.now() - t0 > 1800) done(); else setTimeout(tick, 30); };
      tick();
    });
  }
  /* Bersihkan penanda Worker. Aman untuk teks yang belum lengkap (penanda terpotong tidak bocor ke layar). */
  function cleanReply(t) {
    let out = String(t)
      .replace(/<!--[\s\S]*?-->\n?/g, "")
      .replace(/<!--[\s\S]*$/, "")
      .replace(/<!?-?$/, "")
      .replace(/^\s*_Dea lagi mikir\.\.\._\s*/, "")
      .trim();
    if (out && "_Dea lagi mikir..._".startsWith(out)) out = "";
    return out;
  }
  function msgNode(m) {
    const art = el("article", "msg" + (m.role === "user" ? " user" : ""));
    if (m.role !== "user" && m.id) art.dataset.mid = m.id; // dibaca thread.js untuk tombol 👍/👎
    art.appendChild(el("p", "who", m.role === "user" ? "Kamu" : "Dea"));
    const bubble = el("p", "bubble", m.content);
    if (m.src && m.src.length) bubble.dataset.src = JSON.stringify(m.src);
    if (m.role === "dea") {
      const name = el("div", "dea-name");
      name.appendChild(el("span", "logo"));
      name.appendChild(document.createTextNode("Dea"));
      art.insertBefore(name, art.firstChild);
      art.querySelector(".who").remove();
    }
    art.appendChild(bubble);
    if (window.DeaSuara && m.role === "dea" && !m.img) art.appendChild(window.DeaSuara.tombol(m.content, speakBrowser));
    if (m.img && window.DeaGambar) art.appendChild(window.DeaGambar.kartu(m.img, m.content));
    return art;
  }
  function paintPicks(root, compact) {
    /* Dea kini satu gaya saja: pilihan suasana (Ceria/Galak/Manja) tidak ditampilkan lagi. Id persona tetap "ceria" ke Worker. */
    root.innerHTML = ""; root.hidden = true;
    return;
    Object.keys(PERSONAS).forEach((id) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pick";
      b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", String(state.persona === id));
      const strong = el("strong", "", PERSONAS[id].label);
      b.appendChild(strong);
      if (!compact) b.appendChild(el("span", "", PERSONAS[id].blurb));
      b.addEventListener("click", () => {
        state.persona = id;
        const chat = active();
        if (chat) chat.persona = id;
        save();
        render();
      });
      root.appendChild(b);
    });
  }
  function paintPills(root) {
    root.innerHTML = "";
    Object.keys(MODES).forEach((id) => {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", String(state.mode === id));
      b.textContent = MODES[id].label;
      b.addEventListener("click", () => {
        state.mode = id;
        const chat = active();
        if (chat) chat.mode = id;
        save();
        render();
      });
      root.appendChild(b);
    });
  }
  function paintLog(node, msgs, welcome) {
    node.innerHTML = "";
    const list = msgs.length ? msgs.slice(-6) : [{ role: "dea", content: welcome }];
    list.forEach((m) => node.appendChild(m.role === "dea" && !msgs.length ? simpleDea(m.content) : msgNode(m)));
    if (pending && liveText) {
      node.appendChild(liveNode());
    } else if (pending) {
      const t = el("div", "typing");
      t.appendChild(el("i")); t.appendChild(el("i")); t.appendChild(el("i"));
      node.appendChild(t);
    }
    node.scrollTop = node.scrollHeight;
  }
  function simpleDea(text) {
    const art = el("article", "msg");
    art.appendChild(el("p", "who", "Dea"));
    art.appendChild(el("p", "bubble", text));
    return art;
  }
  function when(ts) {
    const d = Date.now() - ts;
    if (d < 60000) return T("baru saja");
    if (d < 3600000) return Math.floor(d / 60000) + (EN ? " min" : " mnt");
    if (d < 86400000) return Math.floor(d / 3600000) + (EN ? " hr" : " jam");
    return new Date(ts).toLocaleDateString(EN ? "en-GB" : "id-ID", { day: "numeric", month: "short" });
  }
  function paintHistory(hist) {
    if (!hist) return;
    hist.innerHTML = "";
    const shown = state.chats.filter((c) => c.msgs.length || c.cloud);
    if (!shown.length) hist.appendChild(el("p", "fine", signedIn() ? T("Belum ada riwayat. Percakapan tersimpan di akunmu.") : T("Belum ada riwayat. Percakapan tersimpan di perangkat ini. Masuk untuk menyimpannya di akun.")));
    shown.forEach((c) => {
      const row = el("div", "hist" + (c.id === state.activeId ? " on" : ""));
      row.setAttribute("data-id", c.id);
      const open = document.createElement("button");
      open.type = "button";
      open.className = "open";
      open.appendChild(el("span", "t", c.title === "Obrolan baru" ? T(c.title) : c.title));
      open.appendChild(el("span", "m", when(c.updated)));
      open.addEventListener("click", () => {
        state.activeId = c.id;
        state.persona = c.persona;
        state.mode = c.mode;
        save();
        closeRail();
        show("chat");
        render();
        cloudOpen(c);
      });
      const del = document.createElement("button");
      del.type = "button";
      del.className = "icon-btn";
      del.setAttribute("aria-label", T("Hapus ") + c.title);
      del.innerHTML = '<span class="i-x"></span>';
      del.addEventListener("click", () => {
        if (c.cloud && AUTH() && AUTH().user) AUTH().cloud.remove(c.id);
        state.chats = state.chats.filter((x) => x.id !== c.id);
        if (state.activeId === c.id) state.activeId = state.chats[0] ? state.chats[0].id : null;
        save();
        render();
      });
      row.appendChild(open);
      row.appendChild(del);
      hist.appendChild(row);
    });
  }

  function render() {
    const mode = MODES[state.mode];
    const persona = PERSONAS[state.persona];
    $("demo-meta").textContent = persona.label + " · " + mode.label;
    $("persona-quote").textContent = "“" + persona.sample + "”";
    $("demo-input").placeholder = T("Tanya apa aja ke Dea…");
    $("chat-input").placeholder = T("Tanya apa aja ke Dea…");
    paintPicks($("persona-picks"), false);
    paintPicks($("persona-side"), true);
    paintPills($("mode-pills"));
    $("mode-bar").innerHTML = ""; // pilihan mode disembunyikan: satu mode untuk semua topik
    const cards = $("mode-cards");
    cards.innerHTML = "";
    Object.keys(MODES).forEach((id) => {
      const a = el("article", "card");
      a.appendChild(el("h3", "", MODES[id].label));
      a.appendChild(el("p", "", MODES[id].hint));
      cards.appendChild(a);
    });
    const chips = $("demo-chips");
    chips.innerHTML = "";
    mode.prompts.slice(0, 2).forEach((p) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = p;
      b.addEventListener("click", () => send(p));
      chips.appendChild(b);
    });
    const chat = active();
    paintLog($("demo-log"), chat ? chat.msgs : [], persona.sample);
    const thread = $("thread");
    thread.innerHTML = "";
    const inner = el("div", "thread-inner");
    if (!chat || !chat.msgs.length) {
      const empty = el("div", "empty");
      empty.appendChild(el("h1", "", mode.title));
      empty.appendChild(el("p", "sub", mode.hint));
      empty.appendChild(el("p", "", persona.sample));
      mode.prompts.forEach((p) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "prompt";
        b.textContent = p;
        b.addEventListener("click", () => send(p));
        empty.appendChild(b);
      });
      inner.appendChild(empty);
    } else {
      chat.msgs.forEach((m) => inner.appendChild(msgNode(m)));
    }
    if (pending && liveText) {
      inner.appendChild(liveNode());
    } else if (!pending && failure && chat && failure.chatId === chat.id && chat.msgs.length && chat.msgs[chat.msgs.length - 1].id === failure.msgId) {
      inner.appendChild(failNode());
    } else if (pending) {
      const t = el("div", "typing");
      t.appendChild(el("i")); t.appendChild(el("i")); t.appendChild(el("i"));
      inner.appendChild(t);
    }
    thread.appendChild(inner);
    thread.scrollTop = thread.scrollHeight;
    paintHistory($("history"));
    paintHistory($("h-history"));
    $("stop").hidden = !pending;
  }

  /* ---- riwayat di akun (hanya bila login; tamu tetap di localStorage) ---- */
  function cloudSave(chat, msg) {
    const A = AUTH();
    if (!A || !A.user || !UUID.test(chat.id)) return;
    if (!chat.cloud) { chat.cloud = true; A.cloud.saveChat(chat); }
    A.cloud.saveMessage(chat.id, msg);
  }
  async function cloudSync() {
    const A = AUTH();
    if (!A || !A.user) return;
    const list = await A.cloud.list();
    let changed = false;
    list.forEach((c) => {
      const have = state.chats.find((x) => x.id === c.id);
      if (have) { have.cloud = true; return; }
      state.chats.push({ id: c.id, title: c.title, persona: state.persona, mode: c.mode, msgs: [], updated: c.at, cloud: true, loaded: false });
      changed = true;
    });
    state.chats.sort((a, b) => b.updated - a.updated);
    state.chats = state.chats.slice(0, 40);
    if (changed) { save(); render(); }
  }
  async function cloudOpen(chat) {
    if (!chat.cloud || chat.loaded !== false || !AUTH() || !AUTH().user) return;
    const msgs = await AUTH().cloud.messages(chat.id);
    if (msgs) { chat.msgs = msgs; chat.loaded = true; save(); }
    render();
  }
  function cloudForget() {
    // keluar: chat milik akun dibuang dari perangkat; chat tamu tetap
    state.chats = state.chats.filter((c) => !c.cloud);
    if (!active()) state.activeId = state.chats[0] ? state.chats[0].id : null;
    save();
    render();
  }

  function show(view) {
    $("home").hidden = view === "chat";
    $("studio").hidden = view !== "chat";
    if (view === "home") closeRail();
  }
  function closeRail() {
    $("rail").classList.remove("open");
    $("scrim").hidden = true;
    closeHomeHist();
  }
  function openHomeHist() {
    $("h-drawer").classList.add("open");
    $("h-scrim").hidden = false;
    $("h-open-hist").setAttribute("aria-expanded", "true");
    cloudSync();
  }
  function closeHomeHist() {
    $("h-drawer").classList.remove("open");
    $("h-scrim").hidden = true;
    $("h-open-hist").setAttribute("aria-expanded", "false");
  }
  function openVoice() {
    show("chat");
    $("voice").hidden = false;
    $("voice-kicker").textContent = "Suara Dea";
    $("voice-note").textContent = "Tekan tombol, bicara dalam bahasa Indonesia, lalu diam. Dea akan menjawab dengan suara.";
  }
  /* Suara Dea: pilih suara perempuan Indonesia yang ada di perangkat (Google/Microsoft/Apple), lalu atur nada dan kecepatan per persona. */
  const FEMALE = /female|perempuan|wanita|gadis|damayanti|andika|indah|google bahasa indonesia|microsoft (gadis|indah)/i;
  const MALE = /\bmale\b|\bpria\b|\bardi\b|rizki/i;
  function pickVoice() {
    const all = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith("id"));
    if (!all.length) return null;
    return all.find((v) => FEMALE.test(v.name) && !MALE.test(v.name)) || all.find((v) => !MALE.test(v.name)) || all[0];
  }
  function speak(text) {
    if (window.DeaSuara) window.DeaSuara.ucap(text, speakBrowser);
    else speakBrowser(text);
  }
  function speakBrowser(text) {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const clean = String(text || "").replace(/<!--[\s\S]*?-->/g, "").replace(/[*_`#>]/g, "").replace(/\s+/g, " ").trim();
    if (!clean) return;
    const u = new SpeechSynthesisUtterance(clean.slice(0, 500));
    u.lang = "id-ID";
    // Nada tinggi dan tempo sedikit cepat: terdengar muda, ceria, lembut.
    u.pitch = 1.25;
    u.rate = 1.08;
    const v = pickVoice();
    if (v) u.voice = v;
    window.speechSynthesis.speak(u);
  }
  // Daftar suara di sebagian browser baru terisi belakangan; muat ulang saat siap.
  if (window.speechSynthesis && "onvoiceschanged" in window.speechSynthesis) window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();

  /* Buat ulang: tombol di bawah jawaban terakhir. Jawaban terakhir dibuang dari riwayat lalu pertanyaannya dikirim lagi lewat jalur "coba lagi" (pesan tidak dobel). */
  document.addEventListener("dea:regen", () => {
    if (pending) return;
    const chat = active();
    if (!chat || chat.msgs.length < 2) return;
    const last = chat.msgs[chat.msgs.length - 1], q = chat.msgs[chat.msgs.length - 2];
    if (last.role !== "dea" || q.role !== "user") return;
    chat.msgs.pop();
    send(q.content, { retry: { text: q.content, files: [], msgId: q.id, opts: {} } });
  });

  async function send(raw, opts) {
    const retry = opts && opts.retry ? opts.retry : null;
    const text = retry ? retry.text : (raw || "").trim();
    if (!text || pending) return;
    if (AUTH() && AUTH().user && typeof AUTH().blocked === "function") {
      let stopped = false;
      try { stopped = await AUTH().blocked(); } catch (e) { stopped = false; }
      if (stopped) {
        ensure();
        const chat = active();
        chat.msgs.push({ id: uid(), role: "dea", content: "Akun ini sedang diblokir, jadi aku nggak bisa bales dulu.", at: Date.now() });
        chat.updated = Date.now();
        save();
        render();
        return;
      }
    }
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    const id = ensure();
    const chat = active();
    chat.persona = state.persona;
    chat.mode = state.mode;
    failure = null;
    const files = retry ? retry.files || [] : window.DeaAttach ? window.DeaAttach.take() : [];
    const note = files.length ? "\n[Lampiran: " + files.map((f) => f.name.replace(/[\[\]]/g, "")).join(", ") + "]" : "";
    const mintaGambar = !files.length && !!window.DeaGambar && window.DeaGambar.niat(text);
    if (mintaGambar) chat.askName = false;
    /* Kenalan (js/kenal.js): login memakai nama akun; tamu ditanya SEKALI di pesan pertama (tanpa memanggil Worker, jadi jatah tidak terpotong). */
    const K = window.DeaKenal;
    const firstMsg = !chat.msgs.length;
    kenalBaru = false;
    if (K && !retry && !files.length && !mintaGambar) {
      if (chat.askName) {
        chat.askName = false;
        const r = K.baca(text);
        if (r.nama) { K.simpan(r.nama); kenalBaru = true; } else if (r.tolak) K.lewati();
      } else if (!EN && firstMsg && !K.name() && K.perluTanya(text) && !K.sebut(text)) {
        const q = { id: uid(), role: "user", content: text.slice(0, 2000), at: Date.now() };
        chat.msgs.push(q);
        chat.title = text.replace(/\s+/g, " ").slice(0, 42);
        cloudSave(chat, q);
        const ask = { id: uid(), role: "dea", content: K.TANYA, at: Date.now() };
        chat.msgs.push(ask);
        chat.askName = true;
        K.lewati(); // sudah ditanya sekali: tidak ditanya lagi di obrolan lain sampai dijawab (atau 30 hari)
        chat.updated = Date.now();
        $("demo-input").value = "";
        $("chat-input").value = "";
        save();
        render();
        return;
      } else if (!K.name()) {
        const n = K.sebut(text);
        if (n) K.simpan(n);
      }
    }
    let userMsg;
    if (retry) {
      // coba lagi: pesan yang sama dipakai ulang, tidak dibuat dobel di riwayat
      userMsg = chat.msgs[chat.msgs.length - 1];
      if (!userMsg || userMsg.id !== retry.msgId) return;
    } else {
      userMsg = { id: uid(), role: "user", content: text.slice(0, 2000 - note.length) + note, at: Date.now() };
      chat.msgs.push(userMsg);
      if (chat.title === "Obrolan baru") chat.title = text.replace(/\s+/g, " ").slice(0, 42);
      if (kenalBaru) userMsg.kenalBaru = true;
      cloudSave(chat, userMsg);
    }
    if (retry && userMsg.kenalBaru) kenalBaru = true;
    chat.updated = Date.now();
    if (!retry) {
      $("demo-input").value = "";
      $("chat-input").value = "";
    }
    pending = true;
    const token = ++gen;
    save();
    render();
    if (mintaGambar) return sendGambar(chat, userMsg, text, token, opts);
    // setelah kenalan: kirim pertanyaan pertamanya saja (bukan tanya-jawab nama), nama lewat field `nama` + `kenal_baru`
    const history = kenalBaru && chat.msgs.length >= 3 ? chat.msgs.slice(0, 1) : chat.msgs.slice(-24);
    let answer = "";
    let src = [];
    const web = !($("h-web") && $("h-web").getAttribute("aria-pressed") === "false");
    liveText = files.length ? "Dea lagi baca lampiranmu…"
      : web && state.mode === "ngobrol" && /^\s*(tolong\s+)?(riset mendalam|deep research)\s+\S/i.test(text) ? "Dea lagi riset, tunggu sebentar ya…" : "Dea lagi ngetik…";
    liveShown = true;
    render();
    let gotText = false;
    // Worker tidak mengirim kabar tahapan, jadi status hanya berdasar lama menunggu (jujur, bukan tahapan palsu)
    const slow1 = setTimeout(() => { if (!gotText && token === gen) { liveText = "Masih diproses, sebentar lagi ya…"; updateLive(); } }, 8000);
    const slow2 = setTimeout(() => { if (!gotText && token === gen) { liveText = "Agak lebih lama dari biasanya. Tunggu sebentar, atau tekan Berhenti lalu coba lagi."; updateLive(); } }, 25000);
    const onChunk = (t) => {
      if (token !== gen) return false;
      if (!t) return true; // belum ada jawaban: biarkan tulisan status tetap tampil
      gotText = true;
      liveText = t;
      if (!liveShown) { liveShown = true; render(); } else updateLive();
      return true;
    };
    let failed = false;
    try {
      answer = await remoteReply(history, onChunk, (s) => { src = s; }, files);
      /* Gagal sebelum ada teks (jaringan goyang / server sibuk sesaat): coba ulang otomatis SEKALI. Jatah tidak terpotong karena Worker mengembalikannya bila gagal. */
      if (!answer && ONLINE_HOST && !gotText && token === gen && (typeof navigator.onLine !== "boolean" || navigator.onLine)) {
        await wait(1500);
        if (token === gen) answer = await remoteReply(history, onChunk, (s) => { src = s; }, files);
      }
      if (!answer) {
        // di ai.gowithdme.com jawaban kosong = gagal sungguhan: jangan menyamar jadi jawaban bawaan
        if (ONLINE_HOST) failed = true;
        else answer = files.length ? "Lampirannya gagal diproses. Coba kirim ulang ya." : localReply(state.persona, state.mode, history);
      }
    } catch (e) {
      if (ONLINE_HOST) failed = true;
      else answer = localReply(state.persona, state.mode, history);
    }
    clearTimeout(slow1);
    clearTimeout(slow2);
    if (gotText && !failed && answer) await liveDrain(token);
    liveText = "";
    liveShown = false;
    if (token !== gen) { pending = false; render(); return; }
    if (failed) {
      failure = { chatId: chat.id, msgId: userMsg.id, text, files, opts: { speak: !!(opts && opts.speak) } };
      pending = false;
      save();
      render();
      return;
    }
    const deaMsg = { id: uid(), role: "dea", content: answer, at: Date.now() };
    if (src.length) deaMsg.src = src;
    chat.msgs.push(deaMsg);
    cloudSave(chat, deaMsg);
    chat.msgs = chat.msgs.slice(-80);
    chat.updated = Date.now();
    pending = false;
    save();
    render();
    if (opts && opts.speak) speak(answer);
  }

  /* Jalur gambar (js/gambar.js). "Dea lagi gambar..." tampil sampai gambarnya benar-benar termuat. */
  async function sendGambar(chat, userMsg, text, token, opts) {
    liveText = T("Dea lagi gambar...");
    liveShown = true;
    render();
    updateLive(); // tanpa ini bubble status masih kosong
    let r;
    try { r = await window.DeaGambar.minta(text, AUTH() ? await AUTH().token() : null); }
    catch (e) { r = { gagal: true }; }
    if (token !== gen) return; // ditekan Berhenti
    liveText = "";
    liveShown = false;
    pending = false;
    if (r.gagal) {
      failure = { chatId: chat.id, msgId: userMsg.id, text, files: [], opts: {}, pesan: r.pesan || T("Gambarnya gagal dibuat. Coba lagi sebentar ya.") };
    } else {
      const deaMsg = { id: uid(), role: "dea", content: r.img ? T("Ini gambarnya.") : r.pesan, at: Date.now() };
      if (r.img) deaMsg.img = r.img;
      chat.msgs.push(deaMsg);
      cloudSave(chat, deaMsg);
      chat.msgs = chat.msgs.slice(-80);
      chat.updated = Date.now();
      if (opts && opts.speak) speak(deaMsg.content);
    }
    save();
    render();
  }

  function listen() {
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) {
      $("voice-note").textContent = "Browser ini belum bisa mendengar. Ketik aja, Dea tetap di sini.";
      return;
    }
    heard = "";
    rec = new Ctor();
    rec.lang = "id-ID";
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (ev) => {
      let text = "";
      for (let i = 0; i < ev.results.length; i++) text += ev.results[i][0].transcript;
      heard = text.trim();
      $("voice-note").textContent = heard || "Dea lagi dengerin…";
    };
    rec.onerror = () => { $("voice-note").textContent = "Mikrofon tidak kebaca. Cek izin browser, lalu coba lagi."; };
    rec.onend = () => {
      $("listen").textContent = "Mulai bicara";
      const said = heard.trim();
      heard = "";
      if (said) send(said, { speak: true });
    };
    $("listen").textContent = "Selesai bicara";
    $("voice-note").textContent = "Dea lagi dengerin…";
    try { rec.start(); } catch (e) { $("voice-note").textContent = "Suara belum bisa dimulai. Coba sekali lagi."; }
  }

  document.querySelectorAll("[data-open-chat]").forEach((b) => b.addEventListener("click", () => { show("chat"); render(); }));
  document.querySelectorAll("[data-open-home]").forEach((b) => b.addEventListener("click", () => show("home")));
  document.querySelectorAll("[data-voice]").forEach((b) => b.addEventListener("click", openVoice));
  $("open-voice").addEventListener("click", openVoice);
  $("close-voice").addEventListener("click", () => { $("voice").hidden = true; if (rec) rec.stop(); });
  $("voice-type").addEventListener("click", () => { $("voice").hidden = true; show("chat"); });
  $("listen").addEventListener("click", () => {
    if ($("listen").textContent === "Selesai bicara" && rec) rec.stop();
    else listen();
  });
  $("demo-form").addEventListener("submit", (e) => { e.preventDefault(); send($("demo-input").value); });
  $("chat-form").addEventListener("submit", (e) => { e.preventDefault(); send($("chat-input").value); });
  $("new-chat").addEventListener("click", () => {
    const cur = active();
    if (cur && !cur.msgs.length && !cur.cloud) {
      cur.persona = state.persona; cur.mode = state.mode;
    } else {
      state.chats = state.chats.filter((c) => c.msgs.length || c.cloud);
      const chat = { id: uid(), title: "Obrolan baru", persona: state.persona, mode: state.mode, msgs: [], updated: Date.now() };
      state.chats.unshift(chat);
      state.activeId = chat.id;
    }
    save();
    closeRail();
    show("chat");
    render();
  });
  $("open-rail").addEventListener("click", () => { $("rail").classList.add("open"); $("scrim").hidden = false; cloudSync(); });
  $("h-open-hist").addEventListener("click", openHomeHist);
  $("h-close-hist").addEventListener("click", closeHomeHist);
  $("h-scrim").addEventListener("click", closeHomeHist);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeHomeHist(); });
  $("close-rail").addEventListener("click", closeRail);
  $("scrim").addEventListener("click", closeRail);
  $("stop").addEventListener("click", () => { gen++; pending = false; liveText = ""; liveShown = false; if (window.speechSynthesis) window.speechSynthesis.cancel(); render(); });
  $("theme-home").addEventListener("click", () => setTheme(theme() === "dark" ? "light" : "dark"));
  $("theme-chat").addEventListener("click", () => setTheme(theme() === "dark" ? "light" : "dark"));
  document.querySelectorAll("textarea").forEach((ta) => {
    ta.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        ta.form.requestSubmit();
      }
    });
  });

  if (AUTH()) {
    AUTH().onChange((event, user) => {
      if (user && (event === "SIGNED_IN" || event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED")) cloudSync();
      if (event === "SIGNED_OUT") cloudForget();
    });
    // sesi bisa sudah siap sebelum pendengar ini terpasang; kembali ke tab / mode desktop (muat ulang) juga disinkronkan lagi
    if (AUTH().user) cloudSync();
    document.addEventListener("visibilitychange", () => { if (!document.hidden) cloudSync(); });
    window.addEventListener("pageshow", (e) => { if (e.persisted) cloudSync(); });
  }

  setTheme(theme());
  render();
})();
