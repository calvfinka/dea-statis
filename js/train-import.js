/* Panel Admin > AI > Pelatihan: impor chat (TXT WhatsApp seperti "WhatsApp Chat with Meta AI.txt", atau salin-tempel).
   Alur: baca -> pasangkan tanya-jawab -> bersihkan (nama, telepon, email, tautan, angka panjang) -> PRATINJAU -> Setuju / Batal.
   Setuju = rpc admin_ai_import (supabase/admin_ai_import.sql) -> training_logs dengan approved=false. Tidak ada Worker, tidak ada Service Key.
   Bagian atas (core) logika murni dan diuji di tests/train-import.test.cjs; bagian bawah antarmuka. */
(function (root) {
  var MODES = { ngobrol: "Ngobrol", gunung: "Gunung", konser: "Konser", trip: "Trip" };
  var MAX_LEN = 4000, BATCH = 100, MAKS_ABS = 20000;

  /* ---------- core: baca ---------- */
  function rapikan(t) {
    return String(t == null ? "" : t).replace(/\r\n?/g, "\n").replace(/[\u202f\u00a0]/g, " ").replace(/[\ufeff\u200e\u200f]/g, "");
  }
  var TGL = "(?:\\d{1,4}[\\/.\\-]\\d{1,2}[\\/.\\-]\\d{1,4}|\\d{1,2}\\s[A-Za-z\\u00c0-\\u00ff]{3,9}\\.?\\s\\d{2,4})";
  var WKT = ",?(?:\\s+(?:pukul|jam|at))?\\s+\\d{1,2}[:.]\\d{2}(?:[:.]\\d{2})?(?:\\s?[AaPp]\\.?\\s?[Mm]\\.?)?";
  var RE_AND = new RegExp("^(" + TGL + ")" + WKT + "\\s+[-\\u2013\\u2014]\\s+([\\s\\S]*)$");
  var RE_IOS = new RegExp("^\\[(" + TGL + ")" + WKT + "\\]\\s+([\\s\\S]*)$");
  var RE_SYS = /\s(joined|left|added|removed|changed|created|bergabung|keluar|menambahkan|mengeluarkan|mengubah|membuat)(\s|$)|terenkripsi|enkripsi|end-to-end|kode keamanan|security code/i;
  var RE_NOISE = /^(<?(media omitted|media tidak disertakan|(gambar|video|stiker|audio|dokumen|gif|kontak)( yang)? tidak disertakan|(image|video|sticker|audio|document|gif|contact card) omitted)>?|<attached:.*>|.*\(file (attached|terlampir)\)|this message was deleted|pesan ini (telah )?dihapus|you deleted this message|anda menghapus pesan ini|waiting for this message.*|null)\.?$/i;
  var RE_AI = /meta\s*ai/i;
  var LBL_AI = /^(meta ai|meta|ai|asisten|assistant|dea|jawab|a)\s*:\s?([\s\S]*)$/i;
  var LBL_USER = /^(saya|aku|anda|kamu|user|pengguna|human|manusia|me|you|tanya|q)\s*:\s?([\s\S]*)$/i;

  function noise(t) { return !t || RE_NOISE.test(t.trim()); }

  function labelBebas(lines) {
    var cnt = {}, i, m;
    for (i = 0; i < lines.length; i++) { m = lines[i].match(/^\s*([^\s:\d][^:\n]{0,40}?)\s*:\s+\S/); if (m) cnt[m[1].trim()] = (cnt[m[1].trim()] || 0) + 1; }
    var ok = {}, n = 0; Object.keys(cnt).forEach(function (k) { if (cnt[k] >= 2) { ok[k] = 1; n++; } });
    if (n < 2 || n > 6) return [];
    var out = [], cur = null;
    for (i = 0; i < lines.length; i++) {
      m = lines[i].match(/^\s*([^\s:\d][^:\n]{0,40}?)\s*:\s*([\s\S]*)$/);
      if (m && ok[m[1].trim()]) { cur = { sender: m[1].trim(), text: m[2] }; out.push(cur); } else if (cur) cur.text += "\n" + lines[i];
    }
    return out;
  }

  /* -> { format, entries:[{sender,text}], senders:[{name,n}], ai } */
  function baca(raw) {
    var lines = rapikan(raw).split("\n"), entries = [], cur = null, ts = 0, i, m, rest, s;
    for (i = 0; i < lines.length; i++) {
      var ln = lines[i];
      m = ln.match(RE_IOS) || ln.match(RE_AND);
      if (m) {
        ts++; rest = m[2]; cur = null;
        s = rest.match(/^([^:\n]{1,60}?):\s([\s\S]*)$/);
        if (!s || RE_SYS.test(s[1])) continue;
        cur = { sender: s[1].trim(), text: s[2] }; entries.push(cur);
      } else if (cur) { cur.text += "\n" + ln; }
    }
    var format = "whatsapp";
    if (!ts) { /* tanpa cap waktu: pakai label "Saya:" / "Meta AI:" */
      format = "label"; cur = null; entries = [];
      for (i = 0; i < lines.length; i++) {
        var l = lines[i].trim(), a = l.match(LBL_AI), u = a ? null : l.match(LBL_USER);
        if (a) { cur = { sender: "Meta AI", text: a[2] }; entries.push(cur); }
        else if (u) { cur = { sender: "Pengguna", text: u[2] }; entries.push(cur); }
        else if (cur) cur.text += "\n" + lines[i];
      }
    }
    if (format === "label" && !(entries.some(function (e) { return e.sender === "Pengguna"; }) && entries.some(function (e) { return e.sender === "Meta AI"; }))) { /* label bebas: "Nama: pesan" yang berulang */
      var g = labelBebas(lines); if (g.length > 1) entries = g;
    }
    entries.forEach(function (e) { e.text = e.text.replace(/\s+$/g, "").replace(/^\s+/g, ""); });
    var cnt = {}; entries.forEach(function (e) { cnt[e.sender] = (cnt[e.sender] || 0) + 1; });
    var senders = Object.keys(cnt).map(function (k) { return { name: k, n: cnt[k] }; }).sort(function (x, y) { return y.n - x.n; });
    var ai = null; senders.forEach(function (x) { if (!ai && RE_AI.test(x.name)) ai = x.name; });
    if (!ai && format === "label") ai = "Meta AI";
    return { format: format, entries: entries, senders: senders, ai: ai };
  }

  /* teks polos: buang format markdown ala Meta AI (### judul, *tebal*, > kutipan, ---, `kode`) supaya Dea tidak menirunya */
  function polos(t) {
    t = String(t == null ? "" : t);
    t = t.replace(/^[ \t]*```.*$/gm, "").replace(/^[ \t]*(?:-{3,}|_{3,}|\*{3,})[ \t]*$/gm, "");
    t = t.replace(/^[ \t]*#{1,6}[ \t]*/gm, "").replace(/^[ \t]*>[ \t]?/gm, "");
    t = t.replace(/(^|[\s(\[])(\*{1,3}|_{1,2}|~)(?=\S)([^*\n]*?\S)\2(?=$|[\s.,;:!?)\]])/gm, "$1$3");
    t = t.replace(/`([^`\n]+)`/g, "$1");
    return t.replace(/\n{3,}/g, "\n\n").trim();
  }

  /* ---------- core: bersihkan ---------- */
  function esc(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  function daftarNama(str, senders, ai) {
    var out = [], seen = {};
    function add(n) { n = String(n || "").trim(); if (n.length < 3) return; var k = n.toLowerCase(); if (!seen[k]) { seen[k] = 1; out.push(n); } }
    String(str == null ? "" : str).split(/[,\n;]/).forEach(function (n) { add(n); n.split(/\s+/).forEach(function (p) { if (n.trim().indexOf(" ") > 0) add(p); }); });
    return out;
  }
  function nameDefault(senders, ai) {
    return (senders || []).filter(function (s) { return s.name !== ai && !RE_AI.test(s.name); }).map(function (s) { return s.name; }).join(", ");
  }
  function bersihkan(text, names) {
    var c = { tautan: 0, email: 0, telepon: 0, angka: 0, nama: 0 }, t = String(text == null ? "" : text);
    t = t.replace(/(?:https?:\/\/|www\.)[^\s<>")\]]+/gi, function () { c.tautan++; return "[tautan]"; });
    t = t.replace(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g, function () { c.email++; return "[email]"; });
    t = t.replace(/(?:\+?62|0)[\s.\-]?8\d{1,2}(?:[\s.\-]?\d{3,5}){2,3}/g, function () { c.telepon++; return "[telepon]"; });
    t = t.replace(/\+\d[\d\s().\-]{7,}\d/g, function () { c.telepon++; return "[telepon]"; });
    t = t.replace(/\d{10,}/g, function () { c.angka++; return "[angka]"; });
    t = t.replace(/@[\p{L}\p{N}_.]{2,}/gu, function () { c.nama++; return "[nama]"; });
    (names || []).slice().sort(function (a, b) { return b.length - a.length; }).forEach(function (n) {
      var re = new RegExp("(?<![\\p{L}\\p{N}])" + esc(n) + "(?![\\p{L}\\p{N}])", "giu");
      t = t.replace(re, function () { c.nama++; return "[nama]"; });
    });
    return { text: t, c: c };
  }


  /* ---------- core: saringan otomatis (Layak / Perlu dicek / Tolak) ----------
     Aturan sederhana, tanpa AI dan tanpa server. Dipakai di pratinjau impor DAN di tab Tinjau Jawaban.
     Mengenali penanda hasil pembersihan di browser maupun di database: [tautan] [email] [telepon] [angka] [akun] [nama]. */
  var RE_PH = /\[(tautan|email|telepon|angka|akun|nama)\]/g;
  var RE_ISIAN = /\[(?!(?:tautan|email|telepon|angka|akun|nama)\])[^\]\n]{2,40}\]/g;
  var RISIKO = [
    ["hukum", /\b(pasal|undang[- ]?undang|uu\s?(no|nomor)?\s?\d|pojk|perpres|perda|pidana|perdata|gugat\w*|somasi|hukum|ojk)\b/i],
    ["uang", /\b(pinjol|pinjaman|utang|hutang|bunga|investasi|saham|kripto|reksa ?dana|kredit|cicilan|asuransi|restrukturisasi|rekening)\b/i],
    ["kesehatan", /\b(obat|dosis|diagnosis|penyakit|resep|gejala|antibiotik|suntik|operasi)\b/i]
  ];
  var RE_JANJI = /(\d{1,3}\s?[-\u2013]\s?\d{1,3}\s?%|\bpeluang\b[^.\n]{0,40}\d+\s?%|\bdijamin\b|\bpasti (acc|berhasil|menang|disetujui)\b|\bgaransi\b)/i;
  var RE_HARGA = /(\brp\.?\s?\d|\b\d+([.,]\d+)?\s?(ribu|juta|jt|rb)\b)/i;
  var RE_MAAF = /^(maaf|mohon maaf|sorry|i can'?t|saya tidak bisa)/i;
  function nilai(tanya, jawab, minHuruf) {
    var a = String(jawab == null ? "" : jawab), tolak = [], cek = [];
    var tanpaSpasi = a.replace(/\s+/g, ""), ph = (a.match(RE_PH) || []).length;
    var phLen = (a.match(RE_PH) || []).join("").length;
    if (tanpaSpasi.length < (minHuruf == null ? 25 : minHuruf)) tolak.push("Jawaban terlalu pendek");
    if (ph >= 4 || (ph >= 1 && tanpaSpasi.length && phLen / tanpaSpasi.length > 0.25)) tolak.push("Terlalu banyak data yang disamarkan");
    if (tolak.length) return { s: "tolak", alasan: tolak };
    if (ph >= 2) cek.push("Ada beberapa data yang disamarkan");
    if ((a.match(RE_ISIAN) || []).length >= 4) cek.push("Berisi format isian [...]");
    RISIKO.forEach(function (r) { if (r[1].test(a) || r[1].test(String(tanya || ""))) cek.push("Menyentuh topik " + r[0]); });
    if (RE_JANJI.test(a)) cek.push("Berisi janji atau angka peluang");
    if (RE_HARGA.test(a)) cek.push("Berisi harga yang bisa usang");
    if (RE_MAAF.test(a.trim())) cek.push("Jawaban berupa penolakan atau permintaan maaf");
    if (a.length > 3000) cek.push("Sangat panjang");
    return cek.length ? { s: "cek", alasan: cek } : { s: "layak", alasan: [] };
  }

  /* ---------- core: pasangkan + susun ---------- */
  function sisa(t) { return String(t).replace(/\[(tautan|email|telepon|angka|nama)\]/g, "").replace(/\s+/g, ""); }
  /* sidik jari anti-dobel: huruf kecil, tanpa spasi/tanda baca/emoji, tanpa penanda [nama] dst.
     Sama maksudnya dengan import_kunci() di supabase/admin_ai_import.sql, jadi dobel di dalam file dan di database dikenali serupa. */
  function norm(t) { return String(t == null ? "" : t).toLowerCase().replace(/\[(?:tautan|email|telepon|angka|akun|nama)\]/g, "").replace(/[^\p{L}\p{N}]+/gu, ""); }
  function kunci(p, a) { return norm(p) + "\u0000" + norm(a); }
  /* saringan: longgar = jawaban >= 12 huruf, seimbang = 25 (bawaan), ketat = 40 huruf dan hanya yang Layak */
  var SARING = { longgar: { min: 12, cek: true }, seimbang: { min: 25, cek: true }, ketat: { min: 40, cek: false } };
  var PRIORITAS = { relevan: "Paling relevan", terbaru: "Terbaru", urut: "Urutan file" };
  /* skor relevansi (hanya dipakai saat jumlah pasangan melebihi batas): Layak > Perlu dicek, jawaban berisi,
     pertanyaan utuh (bukan "ok"/"haha"), sedikit data disamarkan, sedikit bonus untuk yang lebih baru */
  function skor(x, i, n) {
    var s = x.n === "layak" ? 100 : 40;
    s += Math.min(x.a.length, 400) / 8;
    s += x.p.split(/\s+/).length >= 3 ? 15 : (x.p.length < 8 ? -20 : 0);
    s -= (x.a.match(RE_PH) || []).length * 8;
    s += n > 1 ? (i / (n - 1)) * 10 : 0;
    return s;
  }
  var CF = ["tautan", "email", "telepon", "angka", "nama"];
  function susun(parsed, o) {
    o = o || {};
    var ai = o.ai || parsed.ai, names = o.names || [];
    var semua = o.maks === 0 || o.maks === "semua";
    var maks = semua ? MAKS_ABS : Math.max(1, Math.min(+o.maks || 200, MAKS_ABS));
    var sar = SARING[o.saring] || SARING.seimbang, minJawab = o.minJawab == null ? Math.min(20, sar.min) : +o.minJawab;
    var prioritas = PRIORITAS[o.prioritas] ? o.prioritas : "urut";
    var turns = [];
    (parsed.entries || []).forEach(function (e) {
      if (noise(e.text)) return;
      var isAi = e.sender === ai, last = turns[turns.length - 1];
      if (last && last.sender === e.sender) last.text += "\n" + e.text; else turns.push({ sender: e.sender, ai: isAi, text: e.text });
    });
    var st = { turns: turns.length, pasangan: 0, otoTolak: 0, ketat: 0, layak: 0, cek: 0, tanyaKosong: 0, pendek: 0, panjang: 0, dobel: 0, terpotongMaks: 0, bersih: { tautan: 0, email: 0, telepon: 0, angka: 0, nama: 0 } };
    var cand = [], seen = {};
    for (var i = 1; i < turns.length; i++) {
      if (!turns[i].ai || turns[i - 1].ai) continue;
      st.pasangan++;
      var p = bersihkan(polos(turns[i - 1].text), names), a = bersihkan(polos(turns[i].text), names);
      if (sisa(p.text).length < 2) { st.tanyaKosong++; continue; }
      if (a.text.trim().length < minJawab || sisa(a.text).length < 2) { st.pendek++; continue; }
      if (p.text.length > MAX_LEN || a.text.length > MAX_LEN) { st.panjang++; continue; }
      var nl = nilai(p.text, a.text, sar.min);
      if (nl.s === "tolak") { st.otoTolak++; continue; }
      if (nl.s === "cek" && !sar.cek) { st.ketat++; continue; }
      var k = kunci(p.text, a.text);
      if (seen[k]) { st.dobel++; continue; }
      seen[k] = 1;
      cand.push({ p: p.text, a: a.text, n: nl.s, why: nl.alasan, i: cand.length, pc: p.c, ac: a.c });
    }
    var pick = cand;
    if (cand.length > maks) {
      st.terpotongMaks = cand.length - maks;
      if (prioritas === "terbaru") pick = cand.slice(cand.length - maks);
      else if (prioritas === "relevan") {
        var n = cand.length;
        pick = cand.map(function (x) { return { x: x, s: skor(x, x.i, n) }; }).sort(function (u, v) { return v.s - u.s || u.x.i - v.x.i; }).slice(0, maks).map(function (z) { return z.x; }).sort(function (u, v) { return u.i - v.i; });
      } else pick = cand.slice(0, maks);
    }
    var pairs = pick.map(function (x) {
      CF.forEach(function (f) { st.bersih[f] += x.pc[f] + x.ac[f]; });
      st[x.n]++;
      return { p: x.p, a: x.a, n: x.n, why: x.why };
    });
    return { pairs: pairs, stat: st };
  }


  /* ---------- core: pesan galat (bahasa awam, ada solusi) ---------- */
  var CONTOH = "12/31/23, 10:15 PM - Budi: Rekomendasi gunung buat pemula?\n12/31/23, 10:16 PM - Meta AI: Coba Gunung Andong, jalurnya landai.\n\natau tulis per baris:\nSaya: Rekomendasi gunung buat pemula?\nMeta AI: Coba Gunung Andong, jalurnya landai.";
  function mbTxt(b) { return (b / 1048576).toFixed(2).replace(".", ",") + " MB"; }
  function galat(jenis, d) {
    d = d || {};
    var m = {
      format: { judul: "Format chat tidak dikenali", isi: "File ini tidak bisa dibaca. Coba pakai format WhatsApp (.txt) atau Meta AI (.txt) atau salin-tempel.", contoh: true },
      besar: { judul: "File terlalu besar", isi: "File terlalu besar (" + mbTxt(d.ukuran || 0) + "). Maksimal 15 MB. Coba bagi jadi 2 file." },
      kosong: { judul: "Belum ada chat", isi: "Pilih file TXT atau tempel isi chat dulu, lalu klik Baca dan bersihkan." },
      gagalBaca: { judul: "File tidak bisa dibuka", isi: "Pastikan file berformat .txt, lalu pilih ulang. Kalau tetap gagal, salin isinya lalu tempel di kotak di bawah." },
      nol: { judul: "Tidak ada pasangan tanya-jawab", isi: "Tidak ada pasangan tanya-jawab yang ditemukan. Pastikan chat ada tanya + jawab, bukan 1 pesan saja." + (d.pilihAi ? " Cek juga pilihan \"Siapa AI-nya\"." : "") },
      kirim: { judul: "Gagal menyimpan", isi: "Gagal menyimpan (" + (d.ok || 0) + " dari " + (d.total || 0) + " berhasil). Coba lagi, yang sudah masuk tidak akan ke-double." },
      belumPasang: { judul: "Fitur impor belum aktif", isi: "Fitur impor belum dipasang di Supabase. Jalankan file supabase/admin_ai_import.sql di SQL Editor, lalu coba lagi." },
      izin: { judul: "Tidak punya izin", isi: "Sesi login habis atau akun ini bukan Pemilik. Masuk ulang dengan akun Pemilik, lalu coba lagi." + (d.ok != null ? " (" + d.ok + " dari " + d.total + " sudah masuk.)" : "") },
      koneksi: { judul: "Koneksi terputus", isi: "Gagal menyimpan (" + (d.ok || 0) + " dari " + (d.total || 0) + " berhasil) karena koneksi internet putus. Coba lagi, yang sudah masuk tidak akan ke-double." }
    };
    return m[jenis] || m.kirim;
  }
  /* kesalahan Supabase -> jenis galat (tanpa kode mentah) */
  function jenisKirim(er) {
    var t = (er && (er.message || er.code)) ? String(er.message || "") + " " + String(er.code || "") : "";
    if (/admin_ai_import|does not exist|PGRST202|42883/i.test(t)) return "belumPasang";
    if (/not authori|permission|jwt|42501|forbidden|owner|pemilik|401|403/i.test(t)) return "izin";
    if (/failed to fetch|network|load failed|timeout|abort/i.test(t)) return "koneksi";
    return "kirim";
  }
  /* n baris awal (tidak kosong), data pribadi disamarkan, untuk membantu mengenali format */
  function awal(raw, n) {
    return rapikan(raw).split("\n").filter(function (l) { return l.trim(); }).slice(0, n || 5).map(function (l) { return bersihkan(l.length > 110 ? l.slice(0, 110) + "…" : l, []).text; });
  }

  var core = { kunci: kunci, norm: norm, skor: skor, SARING: SARING, PRIORITAS: PRIORITAS, polos: polos, nilai: nilai, galat: galat, jenisKirim: jenisKirim, awal: awal, CONTOH: CONTOH, baca: baca, bersihkan: bersihkan, susun: susun, daftarNama: daftarNama, nameDefault: nameDefault, MODES: MODES, MAX_LEN: MAX_LEN };
  if (typeof module !== "undefined" && module.exports) module.exports = core;
  if (typeof document === "undefined") return;

  /* ---------- antarmuka ---------- */
  var S = { src: "", fname: "", fsize: 0, paste: "", file: "", parsed: null, ai: "", mode: "ngobrol", maks: 1000, prioritas: "relevan", saring: "seimbang", perbarui: true, setujui: false, cek: null, namesStr: "", res: null,
    busy: false, tahap: "", pct: 0, prog: "", err: null, done: null, info: null, lihat: "", raw: "", batal: false };
  function E(s) { return (root.esc || function (x) { return String(x == null ? "" : x).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); })(s); }
  function $(i) { return document.getElementById(i); }
  function nf(x) { return new Intl.NumberFormat("id-ID").format(+x || 0); }
  function mb(b) { return mbTxt(b); }
  function cut(t, n) { t = String(t); return t.length > n ? t.slice(0, n) + "…" : t; }
  function paint() { var el = $("deaImp"); if (el) el.innerHTML = html(); }
  function sumber() { return S.src === "paste" ? S.paste : S.file; }
  function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  function setErr(jenis, d) { var g = galat(jenis, d); S.err = { judul: g.judul, isi: g.isi, contoh: !!g.contoh }; S.lihat = ""; }

  /* gaya kartu (hanya di dalam #deaImp, tab lain tidak tersentuh) */
  (function () {
    if (document.getElementById("impCss")) return;
    var st = document.createElement("style"); st.id = "impCss";
    st.textContent = "#deaImp .ic{display:flex;gap:12px;align-items:flex-start;padding:14px;margin:10px 0;border-radius:14px;border:1px solid var(--line,#ddd);background:var(--bg,#fff)}" +
      "#deaImp .ic>i{font-style:normal;font-size:22px;line-height:1.2;flex:none}#deaImp .ic b{display:block;font-size:14.5px;margin-bottom:2px}#deaImp .ic p{margin:2px 0;font-size:13.5px;line-height:1.5}" +
      "#deaImp .ic .bd{flex:1;min-width:0}" +
      "#deaImp .ic.ok{border-color:color-mix(in srgb,var(--ok,#1a8f5f) 45%,transparent);background:color-mix(in srgb,var(--ok,#1a8f5f) 11%,var(--bg,#fff))}" +
      "#deaImp .ic.err{border-color:color-mix(in srgb,var(--err,#c62828) 45%,transparent);background:color-mix(in srgb,var(--err,#c62828) 10%,var(--bg,#fff))}" +
      "#deaImp .ic.wait{border-color:color-mix(in srgb,var(--soon,#8a5a00) 45%,transparent);background:color-mix(in srgb,var(--soon,#8a5a00) 12%,var(--bg,#fff))}" +
      "#deaImp .ic.info{border-color:color-mix(in srgb,#2f7cf6 45%,transparent);background:color-mix(in srgb,#2f7cf6 10%,var(--bg,#fff))}" +
      "#deaImp .ib{height:8px;border-radius:99px;background:color-mix(in srgb,#2f7cf6 18%,transparent);overflow:hidden;margin:8px 0 2px}" +
      "#deaImp .ib>span{display:block;height:100%;background:#2f7cf6;border-radius:99px;transition:width .2s}" +
      "#deaImp .ib.ind>span{width:40%!important;animation:impSlide 1.1s ease-in-out infinite}" +
      "@keyframes impSlide{0%{margin-left:-40%}100%{margin-left:100%}}" +
      "#deaImp .ic pre{white-space:pre-wrap;word-break:break-word;margin:6px 0;padding:10px;border-radius:10px;background:var(--field,#eee);font-size:12.5px;line-height:1.5}" +
      "#deaImp .btn[disabled]{opacity:.55;cursor:not-allowed}" +
      "@media (prefers-reduced-motion:reduce){#deaImp .ib.ind>span{animation:none;width:100%!important}}";
    document.head.appendChild(st);
  })();

  function kartu(jenis, ikon, judul, isi, extra) {
    return '<div class="ic ' + jenis + '" role="' + (jenis === "err" ? "alert" : "status") + '"><i aria-hidden="true">' + ikon + '</i><div class="bd"><b>' + E(judul) + '</b>' + (isi ? '<p>' + E(isi) + '</p>' : "") + (extra || "") + '</div></div>';
  }
  function bar(pct) { return '<div class="ib' + (pct == null ? " ind" : "") + '" role="progressbar" aria-valuemin="0" aria-valuemax="100"' + (pct == null ? "" : ' aria-valuenow="' + Math.round(pct) + '"') + '><span id="impBar" style="width:' + (pct == null ? 40 : Math.max(2, pct)) + '%"></span></div>'; }
  function setProg(pct, teks) {
    S.pct = pct; S.prog = teks;
    var b = $("impBar"), t = $("impTxt"); if (b && pct != null) b.style.width = Math.max(2, pct) + "%"; if (t) t.textContent = teks;
  }

  function kartuProses() {
    var t = S.tahap, judul, ikon = "⏳", pct = null;
    if (t === "baca") { judul = "Membaca file… (" + mb(S.fsize) + ")"; pct = S.pct; }
    else if (t === "bersih") judul = "Membersihkan data pribadi… (nama, nomor, link dihapus)";
    else if (t === "preview") judul = "Menyiapkan pratinjau… (" + nf(S.info || 0) + " pasangan ditemukan)";
    else if (t === "cek") judul = "Mengecek yang sudah ada di database… (" + S.prog + ")";
    else judul = "Mengirim ke Supabase… (" + S.prog + ")";
    if (t === "kirim" || t === "cek") pct = S.pct;
    var cap = t === "baca" ? "Sudah " + Math.round(S.pct || 0) + "%" : (t === "kirim" ? "Jangan tutup halaman sampai selesai." : (t === "cek" ? "Hanya menghitung, belum ada yang disimpan." : "Sebentar ya, tidak lama."));
    return '<div class="ic info" role="status" aria-live="polite"><i aria-hidden="true">' + ikon + '</i><div class="bd"><b id="impTxt">' + E(judul) + '</b>' + bar(pct) + '<p class="meta" id="impCap">' + E(cap) + '</p>' +
      ((t === "kirim" || t === "cek") ? '<div class="row" style="margin-top:8px"><button class="btn ghost sm" data-imp="stop" type="button"' + (S.batal ? " disabled" : "") + '>' + (S.batal ? "Membatalkan…" : "Batal") + '</button></div>' : "") + '</div></div>';
  }
  function kartuGalat() {
    var g = S.err, x = "";
    x += '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px">';
    if (g.contoh) x += '<button class="btn ghost sm" data-imp="contoh" type="button">' + (S.lihat === "contoh" ? "Sembunyikan contoh" : "Lihat contoh format") + '</button>' +
      (S.raw ? '<button class="btn ghost sm" data-imp="awal" type="button">' + (S.lihat === "awal" ? "Sembunyikan baris awal" : "Lihat 5 baris awal file ini") + '</button>' : "");
    x += '<button class="btn ghost sm" data-imp="tutup" type="button">Tutup</button></div>';
    if (S.lihat === "contoh") x += '<p class="meta" style="margin-top:8px">Contoh format yang didukung:</p><pre>' + E(CONTOH) + '</pre>';
    if (S.lihat === "awal") x += '<p class="meta" style="margin-top:8px">5 baris pertama file (nomor dan email sudah disamarkan):</p><pre>' + E(awal(S.raw, 5).join("\n")) + '</pre>';
    return kartu("err", "❌", g.judul, g.isi, x);
  }

  function hitung() {
    if (!S.parsed) { S.res = null; S.cek = null; return; }
    S.cek = null;
    S.res = susun(S.parsed, { ai: S.ai, names: daftarNama(S.namesStr), maks: S.maks, prioritas: S.prioritas, saring: S.saring });
  }
  function reset() { S.parsed = null; S.res = null; S.file = ""; S.paste = ""; S.fname = ""; S.fsize = 0; S.src = ""; S.raw = ""; S.tahap = ""; S.pct = 0; S.prog = ""; S.busy = false; S.batal = false; S.lihat = ""; }

  /* alur: bersihkan -> pratinjau (tiap tahap tampil di layar) */
  function proses(raw) {
    S.err = null; S.done = null; S.raw = raw; S.busy = true; S.tahap = "bersih"; S.parsed = null; S.res = null; paint();
    return jeda(60).then(function () {
      var p = baca(raw);
      if (p.format === "label" && (p.entries.length < 2 || p.senders.length < 2)) p.entries = [];
      if (!p.entries.length) { S.busy = false; S.tahap = ""; setErr("format"); paint(); return; }
      S.parsed = p; S.ai = p.ai || ""; S.namesStr = nameDefault(p.senders, p.ai); hitung();
      S.info = S.res ? S.res.stat.pasangan : 0; S.tahap = "preview"; paint();
      return jeda(350).then(function () { S.busy = false; S.tahap = ""; paint(); });
    }).catch(function () { S.busy = false; S.tahap = ""; setErr("format"); paint(); });
  }
  function dariTempel() {
    var ta = $("impPaste"); if (ta) { S.paste = ta.value; if (S.paste.trim()) S.src = "paste"; }
    var raw = sumber();
    if (!raw || raw.trim().length < 5) { S.err = null; setErr("kosong"); S.err.contoh = false; paint(); return; }
    proses(raw);
  }
  function bacaFile(f) {
    if (f.size > 15 * 1048576) { reset(); setErr("besar", { ukuran: f.size }); paint(); return; }
    if (!f.size) { reset(); setErr("kosong"); paint(); return; }
    S.err = null; S.done = null; S.parsed = null; S.res = null; S.fname = f.name; S.fsize = f.size; S.src = "file";
    S.busy = true; S.tahap = "baca"; S.pct = 0; paint();
    var r = new FileReader();
    r.onprogress = function (ev) { if (ev.lengthComputable) setProg(ev.loaded / ev.total * 100, "Membaca file… (" + mb(S.fsize) + ")"), (function () { var c = $("impCap"); if (c) c.textContent = "Sudah " + Math.round(ev.loaded / ev.total * 100) + "%"; })(); };
    r.onload = function () { S.file = String(r.result || ""); setProg(100, ""); proses(S.file); };
    r.onerror = function () { S.busy = false; S.tahap = ""; setErr("gagalBaca"); paint(); };
    r.readAsText(f);
  }

  /* kirim per BATCH baris ke rpc admin_ai_import. simulasi=true: hanya menghitung (tidak menulis). pr.i = jumlah baris yang sudah diproses */
  function rpcLoop(rows, simulasi, tot, pr, onTick) {
    var n = rows.length;
    function next() {
      if (S.batal) return { batal: true };
      if (pr.i >= n) return { selesai: true };
      var akhir = Math.min(pr.i + BATCH, n);
      return root.sb.rpc("admin_ai_import", { p_mode: S.mode, p_rows: rows.slice(pr.i, akhir), p_perbarui: !!S.perbarui, p_setujui: !!S.setujui, p_simulasi: !!simulasi }).then(function (r) {
        if (r.error) throw r.error;
        var d = r.data || {}; ["masuk", "dobel", "lewat", "diperbarui", "disetujui"].forEach(function (f) { tot[f] += +d[f] || 0; });
        pr.i = akhir; onTick(pr.i, n);
        return next();
      });
    }
    return Promise.resolve().then(next);
  }
  function tick(judul) { return function (i, n) { setProg(i / n * 100, nf(i) + " dari " + nf(n) + " contoh"); var t = $("impTxt"); if (t) t.textContent = judul + " (" + S.prog + ")"; }; }
  function totBaru() { return { masuk: 0, dobel: 0, lewat: 0, diperbarui: 0, disetujui: 0 }; }

  /* "Cek yang sudah ada": uji coba ke database, tidak menyimpan apa pun */
  function cekDb() {
    if (S.busy || !S.res || !S.res.pairs.length) return;
    var rows = S.res.pairs, n = rows.length, tot = totBaru(), pr = { i: 0 };
    S.busy = true; S.batal = false; S.err = null; S.cek = null; S.tahap = "cek"; S.pct = 0; S.prog = "0 dari " + nf(n) + " contoh"; paint();
    rpcLoop(rows, true, tot, pr, tick("Mengecek yang sudah ada di database…")).then(function (h) {
      S.busy = false; S.tahap = ""; S.batal = false;
      if (!(h && h.batal)) S.cek = tot;
      paint();
    }).catch(function (er) { S.busy = false; S.tahap = ""; S.batal = false; setErr(jenisKirim(er), { ok: pr.i, total: n }); paint(); });
  }

  function kirim() {
    if (S.busy || !S.res || !S.res.pairs.length) return;
    var rows = S.res.pairs, n = rows.length, ok = (root.askConfirm || function (t) { return Promise.resolve(root.confirm(t)); });
    var teks = S.setujui
      ? "Masukkan " + nf(n) + " contoh dan langsung setujui yang ✅ Layak? Dea langsung belajar dari yang disetujui. Yang ⚠️ perlu dicek tetap di Menunggu. Contoh yang sudah ada tidak akan dobel."
      : "Masukkan " + nf(n) + " contoh ke daftar Menunggu 👍? Belum dipakai Dea sebelum kamu Setujui. Contoh yang sudah ada tidak akan dobel.";
    ok(teks, "Ya, masukkan").then(function (y) {
      if (!y || S.busy) return;
      S.busy = true; S.batal = false; S.err = null; S.cek = null; S.tahap = "kirim"; S.pct = 0; S.prog = "0 dari " + nf(n) + " contoh";
      var tot = totBaru(), pr = { i: 0 }; paint();
      rpcLoop(rows, false, tot, pr, tick("Mengirim ke Supabase…")).then(function (h) {
        S.busy = false; S.tahap = "";
        if (h && h.batal) {
          S.err = null; S.info = { dibatalkan: true, ok: pr.i, total: n }; S.parsed = pr.i >= n ? null : S.parsed; paint(); return;
        }
        reset(); S.done = tot; paint(); if (root.toast) root.toast("Selesai: " + nf(tot.masuk) + " contoh baru masuk" + (tot.disetujui ? ", " + nf(tot.disetujui) + " langsung dipelajari Dea." : "."));
      }).catch(function (er) {
        S.busy = false; S.tahap = ""; S.batal = false;
        setErr(jenisKirim(er), { ok: pr.i, total: n }); paint();
      });
    });
  }

  var MAKS_PRESET = [200, 500, 1000, 2500, 5000, 0];
  function maksOpsi() {
    var l = MAKS_PRESET.slice(); if (l.indexOf(S.maks) < 0) l.push(S.maks);
    l.sort(function (x, y) { return (x || 1e9) - (y || 1e9); });
    return l.map(function (v) { return '<option value="' + v + '"' + (v === S.maks ? " selected" : "") + ">" + (v === 0 ? "Semua" : nf(v)) + "</option>"; }).join("");
  }
  function kartuCek(dis) {
    var c = S.cek, x = '<div class="row" style="gap:8px;margin:8px 0"><button class="btn ghost sm" data-imp="cekdb" type="button"' + dis + '>Cek yang sudah ada di database</button></div>';
    if (!c) return x;
    var sudah = c.dobel, baru = c.masuk;
    return x + kartu("info", "🔎", nf(baru) + " baru, " + nf(sudah) + " sudah ada", (c.diperbarui ? nf(c.diperbarui) + " akan diperbarui. " : "") + (S.setujui ? nf(c.disetujui) + " akan langsung disetujui (Dea belajar). " : "") + (c.lewat ? nf(c.lewat) + " ditolak server. " : "") + "Hasil uji coba, belum ada yang disimpan.");
  }

  function html() {
    var o = '<div class="card sc"><h3>Impor chat (TXT / salin-tempel)</h3>' +
      '<p class="meta">Masuk ke daftar <b>Menunggu 👍</b> (belum disetujui). Dea baru memakainya setelah kamu klik Setujui di tab Tinjau jawaban. Nama, nomor telepon, email, dan tautan disamarkan dulu.</p>';
    var sibuk = S.busy;
    if (S.done) o += kartu("ok", "✅", "Berhasil! " + nf(S.done.masuk) + " contoh baru masuk." + (S.done.disetujui ? " " + nf(S.done.disetujui) + " langsung disetujui, Dea sudah belajar dari itu." : ""),
      (S.done.masuk - Math.min(S.done.disetujui, S.done.masuk) > 0 || !S.done.disetujui ? "Sisanya ada di Menunggu, lanjut ke Tinjau Jawaban untuk menyetujui. " : "") + (S.done.dobel ? nf(S.done.dobel) + " sudah ada, tidak dobel" + (S.done.diperbarui ? " (" + nf(S.done.diperbarui) + " diperbarui)" : "") + ". " : "") + (S.done.lewat ? nf(S.done.lewat) + " ditolak karena tidak memenuhi syarat." : ""),
      '<div class="row" style="gap:8px;margin-top:8px"><button class="btn pri sm" data-rk-go="pending" type="button">Buka Tinjau Jawaban</button><button class="btn ghost sm" data-imp="reset" type="button">Impor lagi</button></div>');
    if (S.info && S.info.dibatalkan && !sibuk) o += kartu("wait", "⏳", "Dibatalkan", nf(S.info.ok) + " dari " + nf(S.info.total) + " contoh sudah masuk ke Menunggu. Kalau diulang, yang sudah masuk tidak akan ke-double.");
    if (sibuk) o += kartuProses();
    if (S.err && !sibuk) o += kartuGalat();
    if (!S.parsed) {
      if (S.done) return o + "</div>";
      var d = sibuk ? " disabled" : "";
      o += '<p><input id="impFile" type="file" accept=".txt,text/plain" aria-label="File chat TXT"' + d + '></p>' +
        (S.src === "file" && S.fname ? '<p class="meta">File: ' + E(S.fname) + ' (' + mb(S.fsize) + ')</p>' : "") +
        '<p class="meta">atau tempel isi chat:</p><textarea id="impPaste" rows="5" placeholder="Tempel chat di sini…" style="width:100%"' + d + '>' + E(S.paste) + '</textarea>' +
        '<div class="row"><button class="btn pri" data-imp="baca" type="button"' + d + '>' + (sibuk ? "Memproses..." : "Baca dan bersihkan") + '</button></div></div>';
      return o;
    }
    var P = S.parsed, R = S.res, st = R.stat, dis = sibuk ? " disabled" : "";
    o += '<p class="meta">Terbaca ' + nf(P.entries.length) + ' pesan dari ' + P.senders.length + ' pengirim (' + (P.format === "label" ? "format label" : "WhatsApp") + ').</p>' +
      '<div class="row" style="gap:8px;flex-wrap:wrap"><label class="meta">Siapa AI-nya <select id="impAi"' + dis + '>' + (S.ai ? "" : '<option value="">— pilih —</option>') +
      P.senders.map(function (s) { return '<option value="' + E(s.name) + '"' + (s.name === S.ai ? " selected" : "") + ">" + E(s.name) + " (" + nf(s.n) + ")</option>"; }).join("") + '</select></label>' +
      '<label class="meta">Mode <select id="impMode"' + dis + '>' + Object.keys(MODES).map(function (k) { return '<option value="' + k + '"' + (k === S.mode ? " selected" : "") + ">" + MODES[k] + "</option>"; }).join("") + '</select></label>' +
      '<label class="meta">Maks contoh <select id="impMaks"' + dis + '>' + maksOpsi() + '</select></label></div>' +
      '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:6px"><label class="meta">Saringan <select id="impSaring"' + dis + '>' +
      [["longgar", "Longgar"], ["seimbang", "Seimbang"], ["ketat", "Ketat (hanya ✅ Layak)"]].map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === S.saring ? " selected" : "") + ">" + x[1] + "</option>"; }).join("") + '</select></label>' +
      '<label class="meta">Jika melebihi batas, pilih <select id="impPrio"' + dis + '>' + Object.keys(PRIORITAS).map(function (k) { return '<option value="' + k + '"' + (k === S.prioritas ? " selected" : "") + ">" + PRIORITAS[k] + "</option>"; }).join("") + '</select></label></div>' +
      '<p class="meta" style="margin-top:8px"><label><input id="impPerbarui" type="checkbox"' + (S.perbarui ? " checked" : "") + dis + '> Perbarui contoh impor lama yang sama (tampilan/mode berubah). Yang sama persis tetap tidak dobel.</label></p>' +
      '<p class="meta"><label><input id="impSetuju" type="checkbox"' + (S.setujui ? " checked" : "") + dis + '> Langsung disetujui: Dea langsung belajar dari yang ✅ Layak (yang ⚠️ tetap Menunggu)</label></p>' +
      '<p class="meta" style="margin-top:8px">Nama yang disamarkan (pisahkan koma; tebakan awal dari nama pengirim):</p><input id="impNames" type="text" value="' + E(S.namesStr) + '" style="width:100%"' + dis + '>';
    if (!S.ai) { o += '<p class="meta">Pilih dulu siapa yang AI supaya tanya-jawab bisa dipasangkan.</p><div class="row"><button class="btn ghost" data-imp="batal" type="button"' + dis + '>Batal</button></div></div>'; return o; }
    var b = st.bersih;
    o += '<div class="kps"><div class="kp"><small>Siap masuk</small><b>' + nf(R.pairs.length) + '</b></div><div class="kp"><small>Pasangan ditemukan</small><b>' + nf(st.pasangan) + '</b></div></div>' +
      '<p class="meta">Saringan: <b style="color:var(--ok)">✅ ' + nf(st.layak) + ' layak</b> · <b style="color:var(--soon)">⚠️ ' + nf(st.cek) + ' perlu dicek</b>. Yang layak bisa disetujui sekaligus di Tinjau Jawaban.</p><p class="meta">Disamarkan: ' + nf(b.nama) + ' nama, ' + nf(b.telepon) + ' telepon, ' + nf(b.email) + ' email, ' + nf(b.tautan) + ' tautan, ' + nf(b.angka) + ' angka panjang.' +
      ' Dilewati: ' + nf(st.otoTolak) + ' disaring otomatis (terlalu banyak data disamarkan), ' + nf(st.pendek) + ' jawaban terlalu pendek, ' + nf(st.tanyaKosong) + ' pertanyaan kosong, ' + nf(st.panjang) + ' lebih dari 4000 karakter, ' + nf(st.dobel) +  ' dobel di file' + (st.ketat ? ", " + nf(st.ketat) + " perlu dicek (dilewati saringan ketat)" : "") + (st.terpotongMaks ? ", " + nf(st.terpotongMaks) + " melebihi batas maks (" + PRIORITAS[S.prioritas].toLowerCase() + " yang dipilih)" : "") + '.</p>';
    if (R.pairs.length) o += kartuCek(dis);
    if (R.pairs.length) o += '<p class="meta"><b>Pratinjau</b> (' + Math.min(8, R.pairs.length) + ' pertama, sudah dibersihkan):</p>' + R.pairs.slice(0, 8).map(function (x) {
      return '<div class="card sc"><p class="meta">' + (x.n === "layak" ? "✅ Layak" : "⚠️ Perlu dicek: " + E(x.why.join(", "))) + '</p><p><b>Pengguna:</b> ' + E(cut(x.p, 300)) + '</p><p><b>Dea:</b> ' + E(cut(x.a, 400)) + '</p></div>'; }).join("");
    else { var g = galat("nol", { pilihAi: true }); o += kartu("err", "❌", g.judul, g.isi); }
    o += '<div class="row" style="gap:8px">' +
      (R.pairs.length ? '<button class="btn pri" data-imp="setuju" type="button"' + dis + '>' + (sibuk ? "Memproses..." : "Setuju, masukkan " + nf(R.pairs.length) + " contoh" + (S.setujui ? " + langsung dipelajari Dea" : "")) + '</button>' : "") +
      (S.tahap === "kirim" ? "" : '<button class="btn ghost" data-imp="batal" type="button"' + dis + '>Batal</button>') + '</div></div>';
    return o;
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("button[data-imp]"); if (!b || b.disabled) return;
    var a = b.dataset.imp;
    if (a === "baca") { if (!S.busy) dariTempel(); }
    else if (a === "setuju") kirim();
    else if (a === "cekdb") cekDb();
    else if (a === "stop") { S.batal = true; paint(); }
    else if (a === "contoh" || a === "awal") { S.lihat = S.lihat === a ? "" : a; paint(); }
    else if (a === "tutup") { S.err = null; S.lihat = ""; paint(); }
    else if ((a === "batal" || a === "reset") && !S.busy) { reset(); S.err = null; S.done = null; S.info = null; paint(); }
  });
  document.addEventListener("input", function (e) { if (e.target.id === "impPaste") { S.paste = e.target.value; S.src = S.paste.trim() ? "paste" : S.src; } });
  document.addEventListener("change", function (e) {
    var t = e.target, id = t && t.id;
    if (id === "impFile") { var f = t.files && t.files[0]; if (f && !S.busy) { S.info = null; bacaFile(f); } }
    else if (id === "impAi") { S.ai = t.value; S.namesStr = nameDefault(S.parsed.senders, S.ai); hitung(); paint(); }
    else if (id === "impMode") { S.mode = MODES[t.value] ? t.value : "ngobrol"; S.cek = null; paint(); }
    else if (id === "impMaks") { S.maks = +t.value === 0 ? 0 : Math.max(1, Math.min(+t.value || 200, MAKS_ABS)); hitung(); paint(); }
    else if (id === "impSaring") { S.saring = SARING[t.value] ? t.value : "seimbang"; hitung(); paint(); }
    else if (id === "impPrio") { S.prioritas = PRIORITAS[t.value] ? t.value : "relevan"; hitung(); paint(); }
    else if (id === "impPerbarui") { S.perbarui = !!t.checked; S.cek = null; paint(); }
    else if (id === "impSetuju") { S.setujui = !!t.checked; S.cek = null; paint(); }
    else if (id === "impNames") { S.namesStr = t.value; hitung(); paint(); }
  });

  core.html = html;
  core._state = S;
  root.DEA_IMPORT = core;
})(typeof window !== "undefined" ? window : globalThis);
