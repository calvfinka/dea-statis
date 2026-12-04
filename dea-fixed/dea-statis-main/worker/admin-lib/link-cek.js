/* Validasi tautan platform terhadap nama artis. Logika murni; satu-satunya jaringan adalah oEmbed Spotify (opsional, fetch disuntik).
   Hasil: {status: "cocok" | "ragu" | "salah", alasan}. Hanya "cocok" yang boleh tayang otomatis; "salah" dikunci. */
(function (root) {
  var IG_RES = ["popular", "explore", "reel", "reels", "p", "tv", "stories", "accounts", "directory"];
  var X_RES = ["i", "home", "search", "hashtag", "explore", "intent", "share"];
  function norm(s) { return String(s == null ? "" : s).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
  function kunci(s) { return norm(s).replace(/[^\p{L}\p{N}]+/gu, ""); }
  function token(s) { return norm(s).split(/[^\p{L}\p{N}]+/u).filter(function (t) { return t.length >= 3; }); }
  function jarak(a, b) {
    var m = a.length, n = b.length, p = [], i, j;
    if (!m) return n; if (!n) return m;
    for (j = 0; j <= n; j++) p[j] = j;
    for (i = 1; i <= m; i++) { var prev = p[0]; p[0] = i; for (j = 1; j <= n; j++) { var t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; } }
    return p[n];
  }
  /* 2 = cocok, 1 = sebagian, 0 = tidak. Nama sangat pendek (<5 huruf) hanya cocok bila sama persis (terlalu mudah kebetulan). */
  function mirip(teks, nama) {
    var k = kunci(nama), t = kunci(teks);
    if (!k || !t) return 0;
    if (k.length < 5) return t === k ? 2 : (t.indexOf(k) > -1 ? 1 : 0);
    if (t.indexOf(k) > -1) return 2;
    var tk = token(nama);
    if (tk.length) { var hit = tk.filter(function (x) { return t.indexOf(x) > -1; }).length; if (hit === tk.length) return 2; if (hit > 0) return 1; }
    if (jarak(t, k) <= Math.max(1, Math.floor(k.length * 0.2))) return 2;
    return t.length >= 4 && k.indexOf(t) > -1 ? 1 : 0;
  }
  function parse(u) { try { return new URL(u); } catch (e) { return null; } }
  function host(p) { return p.hostname.toLowerCase().replace(/^www\./, "").replace(/^(m|mobile)\./, ""); }
  function segs(p) { return p.pathname.split("/").filter(Boolean).map(function (x) { try { return decodeURIComponent(x); } catch (e) { return x; } }); }
  function bentuk(platform, url) {
    var p = parse(url);
    if (!p || !/^https?:$/.test(p.protocol)) return { ok: false, alasan: "Alamat tautan tidak valid." };
    var h = host(p), s = segs(p), i, id, slug;
    function no(a) { return { ok: false, alasan: a }; }
    switch (platform) {
      case "instagram":
        if (h !== "instagram.com") return no("Bukan alamat Instagram.");
        if (s.length !== 1 || IG_RES.indexOf(s[0]) > -1) return no("Bukan halaman profil Instagram.");
        return { ok: true, teks: s[0] };
      case "x":
        if (h !== "x.com" && h !== "twitter.com") return no("Bukan alamat X.");
        if (s.length !== 1 || X_RES.indexOf(s[0]) > -1) return no("Bukan halaman profil X.");
        return { ok: true, teks: s[0] };
      case "tiktok":
        if (h !== "tiktok.com") return no("Bukan alamat TikTok.");
        return s[0] && s[0][0] === "@" ? { ok: true, teks: s[0].slice(1) } : no("Bukan halaman profil TikTok.");
      case "youtube":
        if (h !== "youtube.com") return no("Bukan alamat YouTube.");
        if (s[0] && s[0][0] === "@") return { ok: true, teks: s[0].slice(1) };
        if ((s[0] === "c" || s[0] === "user") && s[1]) return { ok: true, teks: s[1] };
        if (s[0] === "channel" && s[1]) return { ok: true, opaque: true };
        return no("Bukan halaman kanal YouTube.");
      case "linktree":
        if (h !== "linktr.ee") return no("Bukan alamat Linktree.");
        return s.length === 1 ? { ok: true, teks: s[0] } : no("Bukan halaman Linktree.");
      case "spotify":
        if (h !== "open.spotify.com") return no("Bukan alamat Spotify.");
        i = s.indexOf("artist"); id = i > -1 ? s[i + 1] : "";
        return /^[0-9A-Za-z]{22}$/.test(id || "") ? { ok: true, opaque: true } : no("Bukan halaman artis Spotify.");
      case "applemusic":
        if (h !== "music.apple.com") return no("Bukan alamat Apple Music.");
        i = s.indexOf("artist"); if (i < 0) return no("Bukan halaman artis Apple Music.");
        if (/^\d+$/.test(s[i + 1] || "")) return { ok: true, opaque: true };
        slug = s[i + 1]; id = s[i + 2];
        return slug && /^\d+$/.test(id || "") ? { ok: true, teks: slug } : no("Bukan halaman artis Apple Music.");
      default: return { ok: true, opaque: true };
    }
  }
  function cek(platform, url, nama) {
    var b = bentuk(platform, url);
    if (!b.ok) return { status: "salah", alasan: b.alasan };
    if (b.opaque) return { status: "ragu", alasan: "Alamat tidak memuat nama artis, perlu dicek ke halamannya." };
    var m = mirip(b.teks, nama);
    if (m === 2) return { status: "cocok", alasan: "Nama pada alamat cocok dengan nama artis." };
    if (m === 1) return { status: "ragu", alasan: "Nama pada alamat hanya mirip sebagian." };
    return platform === "applemusic"
      ? { status: "salah", alasan: "Nama artis pada alamat (" + b.teks + ") berbeda dengan " + nama + "." }
      : { status: "ragu", alasan: "Nama akun (" + b.teks + ") tidak mirip nama artis." };
  }
  /* Spotify: ID tidak memuat nama, jadi tanya oEmbed (judulnya nama artis). Gagal terjangkau -> "ragu", tidak pernah "cocok" diam-diam. */
  async function cekAsync(platform, url, nama, ambil) {
    var r = cek(platform, url, nama);
    if (platform !== "spotify" || r.status === "salah" || typeof ambil !== "function") return r;
    var c = typeof AbortController !== "undefined" ? new AbortController() : null, t = c ? setTimeout(function () { c.abort(); }, 6000) : null;
    try {
      var res = await ambil("https://open.spotify.com/oembed?url=" + encodeURIComponent(url), c ? { signal: c.signal } : {});
      if (res.status === 404) return { status: "salah", alasan: "Halaman Spotify ini tidak ditemukan." };
      if (!res.ok) return { status: "ragu", alasan: "Spotify tidak menjawab (HTTP " + res.status + "), perlu dicek manual." };
      var j = await res.json(), m = mirip(j && j.title, nama);
      if (m === 2) return { status: "cocok", alasan: "Spotify menyebut artis ini \"" + j.title + "\"." };
      if (m === 1) return { status: "ragu", alasan: "Spotify menyebut \"" + j.title + "\", hanya mirip sebagian." };
      return { status: "salah", alasan: "Spotify menyebut \"" + (j && j.title) + "\", beda dengan " + nama + "." };
    } catch (e) { return { status: "ragu", alasan: "Tidak bisa dicek otomatis dari browser, perlu dicek manual." }; }
    finally { if (t) clearTimeout(t); }
  }
  /* Gabungkan hasil HP dengan hasil Worker. "salah" dari mana pun menang. Hanya API resmi (Spotify, Apple Music) boleh menaikkan jadi
     "cocok"; platform lain hanya boleh diturunkan. Server tidak bisa membaca halaman -> hasil HP dipakai. */
  function gabung(platform, lokal, server) {
    if (lokal.status === "salah" || !server || !server.dibaca || ["cocok", "ragu", "salah"].indexOf(server.status) < 0) return lokal;
    var r = { status: server.status, alasan: server.alasan };
    if (platform === "spotify" || platform === "applemusic" || server.status === "salah") return r;
    return server.status === "ragu" ? r : lokal;
  }
  root.LinkCek = { gabung: gabung, cek: cek, cekAsync: cekAsync, mirip: mirip, kunci: kunci };
})(typeof window !== "undefined" ? window : globalThis);
