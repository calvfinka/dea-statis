/* Mengenali lawan bicara: HANYA nama panggilan (tanpa nomor HP, email, atau data sensitif lain).
   - Login: nama dari metadata akun (nickname/full_name/name). Nama dari email TIDAK dipakai.
   - Tamu: Dea tanya sekali di awal; jawabannya disimpan di localStorage "dea-nama" (di perangkat ini saja).
   Logika pembersih nama sama dengan cleanNama di worker/persona.js (dijaga tests/kenal.test.mjs). */
(function () {
  var KEY = "dea-nama", SKIP = "dea-kenal-lewati", SKIP_DAYS = 30;
  var K = (window.DeaKenal = {});

  /* Kata sehari-hari yang BUKAN nama ("lanjut", "oke", "halo", ...). Daftar sama dengan STOP di worker/persona.js. */
  var STOP = /^(?:lanjut|lanjutkan|lanjutin|lagi|terus|next|ok|oke|okey|okay|sip|siap|gas|yuk|ayo|iya|iyaa|ya|yaa|yoi|yap|yup|udah|sudah|belum|boleh|bisa|mau|tolong|bantu|bantuin|tes|test|tess|coba|halo|hai|hi|hey|hello|assalamualaikum|makasih|terima|kasih|thanks|thx|siapa|apa|kenapa|gimana|bagaimana|kapan|dimana|di|mana|gunung|konser|trip|curhat|dea|nggak|ngga|gak|ga|tidak|enggak|ada|nih|dong|deh|aja|saja|kok|sih|banget|bingung|capek|males|malas|nanti|rahasia|anon|no|yes|ini|itu|dan|atau|yang|buat|untuk|dari|ke|sama|juga|jadi|terserah|bebas|random|asal)$/i;
  function clean(s) {
    if (typeof s !== "string") return "";
    var t = s.normalize("NFKC").replace(/\s+/g, " ").trim();
    if (!t || t.length > 24) return "";
    if (/@|https?:|www\.|\.(com|id|net|org)\b/i.test(t)) return "";
    if ((t.match(/\d/g) || []).length >= 5) return "";
    t = t.replace(/[^\p{L}\p{N} .'-]/gu, "").replace(/\s+/g, " ").trim();
    if (!t || t.split(" ").length > 3 || !/\p{L}/u.test(t)) return "";
    if (t.split(" ").every(function (w) { return STOP.test(w.replace(/[.'-]+$/g, "")); })) return "";
    return t;
  }
  K.clean = clean;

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

  K.TANYA = "Eh, kenalan dulu yuk, namamu siapa? Kalau nggak mau sebut, bilang \"lewati\" aja, gue tetep bantu kok.";
})();
