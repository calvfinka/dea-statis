/* Mengenali lawan bicara: HANYA nama panggilan (tanpa nomor HP, email, atau data sensitif lain).
   - Login: nama dari metadata akun (nickname/full_name/name). Nama dari email TIDAK dipakai.
   - Tamu: Dea tanya sekali di awal; jawabannya disimpan di localStorage "dea-nama" (di perangkat ini saja).
   Logika pembersih nama sama dengan cleanNama di worker/persona.js (dijaga tests/kenal.test.mjs). */
(function () {
  var KEY = "dea-nama", SKIP = "dea-kenal-lewati", SKIP_DAYS = 30;
  var K = (window.DeaKenal = {});

  var BUKAN_NAMA = {};
  ["aja","ayang","ayank","bali","beb","bebi","beby","bantu","belum","coba","deh","dong","enggak","ga","gak","gunung","hai","halo","hello","hey","hi","itinerary","iya","kasih","kok","lagi","lanjut","lanjutkan","lombok","makasih","nanti","ngga","nggak","nih","ok","okay","oke","okee","p","pantai","rinjani","saja","sayang","siap","sih","sip","sudah","terima","tes","test","thanks","thx","tidak","tolong","trip","udah","wisata","ya","yaa","yap","yoi"].forEach(function (w) { BUKAN_NAMA[w] = 1; });

  function clean(s) {
    if (typeof s !== "string") return "";
    var t = s.normalize("NFKC").replace(/\s+/g, " ").trim();
    if (!t || t.length > 24) return "";
    if (/@|https?:|www\.|\.(com|id|net|org)\b/i.test(t)) return "";
    if ((t.match(/\d/g) || []).length >= 5) return "";
    t = t.replace(/[^\p{L}\p{N} .'-]/gu, "").replace(/\s+/g, " ").trim();
    if (!t || t.split(" ").length > 3 || !/\p{L}/u.test(t)) return "";
    if (t.toLowerCase().split(/[ .'-]+/).filter(Boolean).every(function (w) { return BUKAN_NAMA[w] === 1; })) return "";
    return t;
  }
  K.clean = clean;

  /* Nama depan untuk sapaan: "kalfinsetiawan1606" -> "Kalfin". Kalau tidak bisa dipastikan, "". */
  var BELAKANG = ("setiawan setyawan kurniawan kurniawati saputra saputri syahputra putra putri pratama pratiwi prasetyo prasetya " +
    "wijaya kusuma santoso susanto nugroho hidayat hidayatullah ramadhan ramadhani firmansyah gunawan hermawan wahyudi maulana permana " +
    "anggraini lestari rahayu purnama hartono siregar nasution simanjuntak sitorus wibowo suryadi suryana sanjaya sutomo utomo utami " +
    "handoko irawan iskandar fauzi akbar").split(" ").sort(function (a, b) { return b.length - a.length; });
  var BUKAN_ORANG = /^(admin|akun|user|guest|tamu|official|test|tester)$/i;
  K.depan = function (s) {
    if (typeof s !== "string" || /@|https?:|www\.|\.(com|id|net|org)\b/i.test(s)) return "";
    var bagian = s.normalize("NFKC").split(/[\s._-]+/).map(function (w) { return w.replace(/^\d+|\d+$/g, ""); }).filter(Boolean);
    while (bagian.length > 1 && bagian[0].length < 2) bagian.shift(); /* lewati inisial: "M. Rizki" */
    var w = bagian[0] || "";
    if (!/^[\p{L}']{2,}$/u.test(w)) return "";
    var kecil = w.toLowerCase();
    for (var i = 0; i < BELAKANG.length; i++) {
      var n = kecil.length - BELAKANG[i].length;
      if (n >= 3 && kecil.slice(n) === BELAKANG[i]) { w = w.slice(0, n); break; }
    }
    /* kata panjang yang tidak bisa dipisah (mis. dua nama menempel) dianggap tidak pasti */
    if ((bagian.length === 1 && w.length > 9) || w.length > 14 || !/[aeiouy]/i.test(w) || BUKAN_ORANG.test(w) || !clean(w)) return "";
    if (w === w.toLowerCase() || w === w.toUpperCase()) w = w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    return w;
  };
  K.sapaan = function () {
    var A = window.DeaAuth;
    var m = (A && A.user && A.user.user_metadata) || {};
    return K.depan(m.nickname) || K.depan(m.full_name) || K.depan(m.name) || K.depan(K.tamu());
  };

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function del(k) { try { localStorage.removeItem(k); } catch (e) {} }

  K.akun = function () {
    var A = window.DeaAuth;
    if (!A || !A.user) return "";
    var m = A.user.user_metadata || {};
    return clean(String(m.nickname || m.full_name || m.name || ""));
  };
  K.tamu = function () { return clean(get(KEY) || ""); };
  K.name = function () { return K.akun() || K.tamu(); };
  K.simpan = function (n) { n = clean(n); if (n) { set(KEY, n); del(SKIP); } return n; };
  K.lupa = function () { del(KEY); del(SKIP); };
  K.lewati = function () { set(SKIP, String(Date.now())); };
  var sekali = false; /* tautan dari search.gowithdme.com: jangan disela, tapi bukan penolakan */
  K.lewatiSekali = function () { sekali = true; };
  function dilewati() {
    if (sekali) { sekali = false; return true; }
    var t = Number(get(SKIP) || 0);
    return !!t && Date.now() - t < SKIP_DAYS * 864e5;
  }

  /* Jangan menyela orang yang lagi berat atau darurat dengan pertanyaan nama. */
  var BERAT = /bunuh diri|pengen mati|pengin mati|ingin mati|mau mati|akhiri hidup|menyakiti diri|self.?harm|suicid|darurat|kecelakaan/i;
  K.perluTanya = function (text) { return !K.name() && !dilewati() && !BERAT.test(String(text || "")); };

  /* Pesan yang memperkenalkan nama sendiri: "namaku Dimas", "panggil aku Dimas", "nama gue Dimas". */
  var RE_SEBUT = /(?:\bnama\s*(?:ku|aku|gue|gua|gw|saya)(?:\s+adalah)?|\bpanggil\s+(?:aja\s+|saja\s+)?(?:aku|gue|gua|gw|saya)|\bmy name is|\bcall me)\s+([\p{L}][\p{L}.'-]*(?:\s+[\p{L}][\p{L}.'-]*)?)/iu;
  K.sebut = function (text) {
    var m = RE_SEBUT.exec(String(text || ""));
    if (!m) return "";
    var n = clean(m[1].replace(/\s+(ya|yaa|dong|deh|aja|saja|kok|nih|sih)$/i, ""));
    return n;
  };

  /* Jawaban atas "namamu siapa?": { nama } bila layak, { tolak: true } bila menolak, {} bila malah bertanya hal lain. */
  K.baca = function (text) {
    var t = String(text || "").trim();
    if (/^(lewat(i|kan)?|skip|nggak|ngga|gak|ga|tidak|enggak|males|malas|nanti|rahasia|anon|no)\b/i.test(t)) return { tolak: true };
    var s = K.sebut(t);
    if (s) return { nama: s };
    if (/[?]/.test(t)) return {};
    var awal = /^(?:halo|hai|hi|hey|oh|eh|iya|ya|kenalin|kenalan|nama(?:nya)?|aku|gue|gua|gw|saya|panggil(?:\s+aja)?|adalah|itu)\b[\s,:]*/i;
    for (var i = 0; i < 4 && awal.test(t); i++) t = t.replace(awal, "");
    t = t.replace(/[.!,;:~\s]+$/g, "");
    var n = clean(t);
    return n ? { nama: n } : {};
  };

  K.TANYA = "Eh, kenalan dulu dong biar ngobrolnya enak. Biasa dipanggil apa nih? Males jawab? Ketik \"lewati\" aja, aku tetep bantu kok 😄";
})();
