/* Penyaring draf Dea (logika murni, tanpa jaringan dan tanpa database).
   Aturan Pemilik:
   - Isian yang sudah ditangani (disetujui / ditolak / antre) tidak diusulkan ulang.
   - Ditolak: boleh muncul lagi hanya dari sumber BARU, BERBEDA, dan LEBIH KUAT (Wikipedia/MusicBrainz > berita/akun resmi > lainnya).
     Sumber yang sama dengan yang pernah ditolak disembunyikan selamanya.
   - Mode Perbaikan (anggota, lagu, tautan, kota): profil yang sudah terisi hanya ditawari penambahan/perapian. Daftar lama selalu dibawa utuh,
     karena usulan daftar MENGGANTI seluruh isi daftar saat disetujui.
   Peringkat sumber sama dengan rankSource di Worker Dea (worker/artis.js). Bila salah satu diubah, ubah keduanya. */
(function (root) {
  var NEWS = /(^|\.)(kompas|detik|tempo|cnnindonesia|liputan6|antaranews|rollingstone|jakartapost|tribunnews|kumparan|idntimes|suara|grid|merdeka|okezone|republika|bisnis|sindonews|viva|medcom|beritasatu|tvonenews|brilio|billboard|nme)\.[a-z.]+$/;
  var PLATFORM = { "instagram.com": 1, "x.com": 1, "twitter.com": 1, "linktr.ee": 1, "youtube.com": 1 };
  var IG_RESERVED = ["popular", "explore", "reel", "reels", "p", "tv", "stories", "accounts", "directory"];

  function norm(s) { return String(s == null ? "" : s).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(); }
  function key(s) { return norm(s).replace(/ /g, ""); }
  function parse(u) { try { return new URL(u); } catch (e) { return null; } }
  function hostOf(u) { var p = parse(u); return p ? p.hostname.replace(/^www\./, "").replace(/^(m|mobile)\./, "") : ""; }
  function segs(u) { var p = parse(u); return p ? p.pathname.split("/").filter(Boolean) : []; }

  /* Bentuk baku untuk membandingkan tautan: tanpa www, query, #, dan garis miring akhir. */
  function canon(u) { var p = parse(u); return p ? p.hostname.replace(/^www\./, "").toLowerCase() + p.pathname.replace(/\/+$/, "").toLowerCase() : ""; }

  function lemah(u) {
    if (!parse(u)) return true;
    var h = hostOf(u), s = segs(u);
    if (h === "tiktok.com" || h === "vm.tiktok.com" || h === "youtu.be" || h === "fb.watch") return true;
    if (h === "instagram.com") return !(s.length === 1 && IG_RESERVED.indexOf(s[0]) < 0);
    if (h === "youtube.com") return ["watch", "shorts", "live", "playlist", "results", "hashtag", "feed"].indexOf(s[0]) > -1;
    if (h === "facebook.com") return s.length !== 1 || ["reel", "watch", "videos", "posts", "sharer"].indexOf(s[0]) > -1;
    if (h === "x.com" || h === "twitter.com") return s.length !== 1 || ["i", "home", "search", "hashtag", "explore"].indexOf(s[0]) > -1;
    return false;
  }

  /* 0 = Wikipedia/MusicBrainz, 1 = berita / akun resmi, 2 = lainnya, 3 = lemah atau tautan rusak (makin kecil makin kuat) */
  function peringkat(url, nama) {
    if (lemah(url)) return 3;
    var h = hostOf(url), k = key(nama), s = segs(url);
    if (/(^|\.)wikipedia\.org$/.test(h) || h === "musicbrainz.org") return 0;
    if (NEWS.test(h)) return 1;
    if (PLATFORM[h] && k.length >= 3 && s.length === 1 && key(s[0]).indexOf(k) > -1) return 1;
    return 2;
  }

  function terisi(v) { return Array.isArray(v) ? v.length > 0 : (v !== null && v !== undefined && String(v).trim() !== ""); }
  function kotaSingkat(v) { var c = String(v).split(/[,;]/)[0].trim(), m = /^(?:kota|kabupaten|kab\.?)\s+(.{3,})$/i.exec(c); return m ? m[1].trim() : c; }
  function daftar(v) { try { var a = JSON.parse(v); return Array.isArray(a) ? a : null; } catch (e) { return null; } }
  function nama(x) { return x.nama + (x.peran ? " (" + x.peran + ")" : ""); }
  function gabung(d, alasan, extra) {
    var o = { field: d.field, nilai_baru: d.nilai_baru, bukti_link: d.bukti_link, alasan: String(alasan + d.alasan).slice(0, 500), perbaikan: true };
    for (var k in extra) o[k] = extra[k];
    return o;
  }

  function saring(draft, artist, edits, namaArtis) {
    var tampil = [], sembunyi = [];
    edits = edits || [];
    (draft || []).forEach(function (d) {
      var f = d.field, cur = artist[f];
      function out(alasan) { sembunyi.push({ field: f, alasan: alasan }); }
      function riw(st) { return edits.filter(function (e) { return e.field === f && e.status === st; }); }
      if ((artist.pending || []).indexOf(f) > -1) return out("Sudah ada usulan menunggu");

      var tolak = riw("rejected"), baru = false, r = peringkat(d.bukti_link, namaArtis);
      if (tolak.length) {
        var link = canon(d.bukti_link);
        if (tolak.some(function (e) { return canon(e.bukti_link) === link; })) return out("Sumber ini pernah ditolak");
        var terbaik = Math.min.apply(null, tolak.map(function (e) { return peringkat(e.bukti_link, namaArtis); }));
        if (!(r <= 1 && r < terbaik)) return out("Pernah ditolak; sumber ini tidak lebih kuat");
        baru = true;
      }
      var awal = baru ? "Sumber baru, lebih kuat dari yang pernah ditolak. " : "";
      function lolos(item) { if (awal && !item.perbaikan) item = { field: d.field, nilai_baru: d.nilai_baru, bukti_link: d.bukti_link, alasan: (awal + d.alasan).slice(0, 500) }; else if (awal) item.alasan = (awal + item.alasan).slice(0, 500); tampil.push(item); }

      if (f === "members" || f === "songs" || f === "links" || f === "alias") {
        if (!terisi(cur)) return lolos(d);
        var rows = daftar(d.nilai_baru);
        if (!rows) return out("Draf tidak terbaca");
        var merged, catatan = "", lama;
        if (f === "members") {
          merged = cur.map(function (c) { return { nama: c.nama, peran: c.peran == null ? null : c.peran, tahun_masuk: c.tahun_masuk == null ? null : c.tahun_masuk, tahun_keluar: c.tahun_keluar == null ? null : c.tahun_keluar, status: c.status || "aktif" }; });
          lama = cur.map(nama).join("\n");
          var idx = {}, isi = [], baruM = [], lama0 = merged.length;
          merged.forEach(function (m, i) { idx[key(m.nama)] = i; });
          rows.forEach(function (x) {
            var kk = key(x.nama); if (!kk) return;
            if (kk in idx) { var m = merged[idx[kk]]; if (x.peran && !m.peran) { m.peran = x.peran; isi.push(m.nama + " (" + x.peran + ")"); } return; }
            var n = { nama: x.nama }; if (x.peran) n.peran = x.peran;
            idx[kk] = merged.length + baruM.length; baruM.push(n);
          });
          if (lama0 + baruM.length > 30) baruM = baruM.slice(0, Math.max(0, 30 - lama0));
          if (!baruM.length && !isi.length) return out(lama0 >= 30 ? "Daftar anggota sudah penuh (30)" : "Tidak ada tambahan anggota dari draf ini");
          baruM.forEach(function (n) {
            if (!n.peran) return;
            merged.slice(0, lama0).forEach(function (m) { if (m.peran && key(m.peran) === key(n.peran) && key(m.nama) !== key(n.nama)) catatan += "Peran yang sama dengan " + m.nama + " (" + m.peran + "): cek apakah pergantian personel. "; });
          });
          merged = merged.concat(baruM);
          catatan = (baruM.length ? "Anggota baru: " + baruM.map(function (n) { return n.nama; }).join(", ") + ". " : "") + (isi.length ? "Peran diisi: " + isi.join(", ") + ". " : "") + catatan;
        } else if (f === "songs") {
          var urut = cur.slice().sort(function (a, b) { return a.urutan - b.urutan; }), have = {};
          merged = urut.map(function (c) { have[key(c.judul)] = 1; return { judul: c.judul }; });
          lama = urut.map(function (c) { return c.judul; }).join("\n");
          if (merged.length >= 5) return out("Daftar lagu sudah penuh (5)");
          var baruL = [];
          rows.forEach(function (x) { var kk = key(x.judul); if (kk && !have[kk]) { have[kk] = 1; baruL.push({ judul: x.judul }); } });
          if (!baruL.length) return out("Tidak ada lagu tambahan dari draf ini");
          baruL = baruL.slice(0, 5 - merged.length);
          merged = merged.concat(baruL);
          catatan = "Lagu baru: " + baruL.map(function (n) { return n.judul; }).join(", ") + ". ";
        } else if (f === "alias") {
          var haveA = {}; haveA[key(namaArtis)] = 1;
          merged = cur.map(function (c) { haveA[key(c.nama_lain)] = 1; return { nama_lain: c.nama_lain, keterangan: c.keterangan == null ? null : c.keterangan }; });
          lama = cur.map(function (c) { return c.nama_lain + (c.keterangan ? " (" + c.keterangan + ")" : ""); }).join("\n");
          var baruA = [];
          rows.forEach(function (x) { var kk = key(x.nama_lain); if (kk && !haveA[kk]) { haveA[kk] = 1; var n = { nama_lain: x.nama_lain }; if (x.keterangan) n.keterangan = x.keterangan; baruA.push(n); } });
          if (!baruA.length) return out("Tidak ada nama lain baru dari draf ini");
          baruA = baruA.slice(0, Math.max(0, 10 - merged.length));
          if (!baruA.length) return out("Daftar nama lain sudah penuh (10)");
          merged = merged.concat(baruA);
          catatan = "Nama lain baru: " + baruA.map(function (n) { return n.nama_lain; }).join(", ") + ". ";
        } else {
          merged = cur.map(function (c) { return { platform: c.platform, url: c.url, is_primary: !!c.is_primary }; });
          lama = cur.map(function (c) { return c.platform + ": " + c.url; }).join("\n");
          var pf = {}, baruT = [];
          merged.forEach(function (c) { pf[c.platform] = 1; });
          rows.forEach(function (x) { if (x.platform && !pf[x.platform]) { pf[x.platform] = 1; baruT.push({ platform: x.platform, url: x.url, is_primary: false }); } });
          if (!baruT.length) return out("Tidak ada platform baru dari draf ini");
          merged = merged.concat(baruT);
          catatan = "Platform baru: " + baruT.map(function (n) { return n.platform; }).join(", ") + ". ";
        }
        return lolos(gabung({ field: f, nilai_baru: JSON.stringify(merged), bukti_link: d.bukti_link, alasan: d.alasan }, "Perbaikan: gabungan dengan data profil, isi lama tetap. " + catatan, { lama: lama }));
      }

      if (f === "nama_panggung") {
        if (!terisi(cur)) return lolos(d);
        if (cur === d.nilai_baru || norm(cur) !== norm(d.nilai_baru)) return out("Sama dengan profil");
        return lolos(gabung(d, "Perbaikan: penulisan nama panggung beda dari profil (\"" + cur + "\"). Bandingkan dengan sumber. ", { lama: String(cur) }));
      }
      if (!terisi(cur)) return lolos(d);
      if (f === "kota_asal") {
        var a = norm(cur), b = norm(d.nilai_baru);
        if (a === b) return out("Sama dengan profil");
        if (norm(kotaSingkat(cur)) === b) return lolos(gabung(d, "Perbaikan: rapikan kota di profil (\"" + cur + "\") jadi nama singkat. ", { lama: String(cur) }));
        var prev = Math.min.apply(null, riw("approved").map(function (e) { return peringkat(e.bukti_link, namaArtis); }).concat([2]));
        if (r <= 1 && r < prev) return lolos(gabung(d, "Perbaikan: sumber lebih kuat menyebut kota yang berbeda dari profil (\"" + cur + "\"). Bandingkan dengan sumber. ", { lama: String(cur) }));
        return out("Profil sudah terisi");
      }
      return out("Profil sudah terisi");
    });
    return { tampil: tampil, sembunyi: sembunyi };
  }

  root.DrafSaring = { peringkat: peringkat, saring: saring, canon: canon, kotaSingkat: kotaSingkat };
})(typeof window !== "undefined" ? window : globalThis);
