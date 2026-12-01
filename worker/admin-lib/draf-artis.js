/* Minta draf profil ke Dea (Worker), tinjau, lalu kirim ke antrean artist_edits. Tidak pernah mengubah profil langsung. */
(function (root) {
  var WORKER = "https://dme-ai.calvfinka.workers.dev/artis-draft";
  var LABEL = { bio_singkat: "Biografi singkat", genre: "Genre", kota_asal: "Kota asal", label: "Label", nama_asli: "Nama asli", nama_panggung: "Nama panggung", tahun_aktif_mulai: "Aktif sejak", tahun_aktif_selesai: "Aktif sampai", links: "Tautan", members: "Anggota", alias: "Nama lain", songs: "Lagu" };
  var URUTAN = Object.keys(LABEL); /* sama dengan urutan pilihan di formulir artis */
  var PLAT = { instagram: "Instagram", spotify: "Spotify", youtube: "YouTube", tiktok: "TikTok", x: "X", applemusic: "Apple Music", linktree: "Linktree" };

  /* Isian yang sudah ada / sedang antre tidak boleh ditimpa (anggota, lagu, tautan akan MENGGANTI seluruh daftar bila disetujui). */
  function alasanTahan(field, cur, pending) {
    if (pending.indexOf(field) > -1) return "Sudah ada usulan menunggu";
    var v = cur[field];
    if (Array.isArray(v) ? v.length : (v !== null && v !== undefined && String(v).trim() !== "")) return "Profil sudah terisi";
    return "";
  }
  function tampil(field, val) {
    if (field !== "members" && field !== "songs" && field !== "links" && field !== "alias") return val;
    return JSON.parse(val).map(function (x) { return x.judul || x.url || (x.nama_lain ? x.nama_lain + (x.keterangan ? " (" + x.keterangan + ")" : "") : x.nama + (x.peran ? " (" + x.peran + ")" : "")); }).join("\n");
  }
  /* Urutan kartu = urutan isian di formulir artis (stabil untuk isian yang sama). */
  function urut(draft) {
    return draft.map(function (d, i) { var k = URUTAN.indexOf(d.field); return { d: d, i: i, k: k < 0 ? 99 : k }; }).sort(function (a, b) { return a.k - b.k || a.i - b.i; }).map(function (o) { return o.d; });
  }
  /* Draf "links" (satu item berisi semua tautan, mungkin sudah digabung dengan tautan lama) dipecah: SATU KARTU PER TAUTAN BARU,
     tiap kartu bisa dicentang sendiri. Platform yang sudah ada di profil tidak ditawarkan lagi. */
  function pecahTautan(draft, cur) {
    var ada = {}; (cur || []).forEach(function (c) { ada[c.platform] = 1; });
    var out = [];
    draft.forEach(function (d) {
      if (d.field !== "links") return out.push(d);
      var rows; try { rows = JSON.parse(d.nilai_baru); } catch (e) { return out.push(d); }
      (Array.isArray(rows) ? rows : []).forEach(function (r) {
        if (!r || !r.platform || !aman(r.url) || ada[r.platform]) return;
        out.push({ field: "links", satu: true, baru: { platform: r.platform, url: r.url, is_primary: false }, nilai_baru: JSON.stringify([r]), bukti_link: r.url, alasan: "Draf Dea: tautan dari hasil pencarian. Buka tautannya, pastikan akun resmi milik artis ini." });
      });
    });
    return out;
  }
  /* Kandidat "belum pasti" dari Worker: profil yang bentuknya sah tapi namanya tidak cocok persis. Tidak dicentang otomatis,
     dan tidak ditawarkan bila platformnya sudah ada di profil atau sudah punya kartu yang pasti. */
  function kartuKandidat(kandidat, cur, kartu) {
    var ada = {}; (cur || []).forEach(function (c) { ada[c.platform] = 1; }); (kartu || []).forEach(function (d) { if (d.satu) ada[d.baru.platform] = 1; });
    return (Array.isArray(kandidat) ? kandidat : []).filter(function (k) { return k && k.platform && aman(k.url) && !ada[k.platform] && (ada[k.platform] = 1); }).map(function (k) {
      return { field: "links", satu: true, belum: true, baru: { platform: k.platform, url: k.url, is_primary: false }, nilai_baru: JSON.stringify([{ platform: k.platform, url: k.url }]), bukti_link: k.url, alasan: "Belum pasti: nama artis tidak tertulis di akun atau judulnya. Buka tautannya dan pastikan ini akun resmi." };
    });
  }
  /* Tautan yang dicentang digabung dengan tautan lama menjadi SATU usulan (usulan tautan menggantikan seluruh daftar saat disetujui). */
  function susunTautan(cur, picks) {
    var merged = (cur || []).map(function (c) { return { platform: c.platform, url: c.url, is_primary: !!c.is_primary }; }), pf = {};
    merged.forEach(function (c) { pf[c.platform] = 1; });
    picks.forEach(function (p) { if (!pf[p.baru.platform]) { pf[p.baru.platform] = 1; merged.push(p.baru); } });
    var nama = picks.map(function (p) { return PLAT[p.baru.platform] || p.baru.platform; });
    return { field: "links", nilai_baru: JSON.stringify(merged), bukti_link: picks[0].baru.url, alasan: ("Draf Dea: tambah tautan " + nama.join(", ") + ". Isi lama tetap. Tiap tautan dibuka dan dicentang satu per satu.").slice(0, 500) };
  }
  /* Tautan yang tidak berstatus "cocok" tidak pernah langsung terbit, walau dicentang manual. */
  function pisahTautan(picks, cek) {
    var pasti = [], ragu = [];
    picks.forEach(function (x) { var c = cek[x.d.baru.url]; (c && c.status === "cocok" ? pasti : ragu).push(x); });
    return { pasti: pasti, ragu: ragu };
  }
  /* Nama biasa diubah jadi slug (sama dengan _aslug di build.py): "For Revenge" -> "for-revenge". */
  function keSlug(s) { return String(s).normalize("NFKD").replace(/[^\x00-\x7f]/g, "").toLowerCase().replace(/[^0-9a-z]+/g, "-").replace(/^-+|-+$/g, ""); }

  /* ---- Fungsi bantu tampilan (murni, diuji di tests/draf-tampilan.test.mjs) ---- */
  function aman(u) { return /^https?:\/\//i.test(String(u || "")); }
  /* Tautan panjang -> satu baris: "musik.kapanlagi.com/berita/fakta-fakta-perj…" */
  function ringkasLink(u, maks) {
    maks = maks || 34; var t = String(u || "");
    try {
      var x = new URL(t), host = x.hostname.replace(/^www\./, ""), p = (x.pathname + x.search).replace(/\/+$/, "");
      if (p.length > maks) p = p.slice(0, maks - 1) + "…";
      return { host: host, path: p, teks: host + p };
    } catch (e) { var c = t.length > maks ? t.slice(0, maks - 1) + "…" : t; return { host: c, path: "", teks: c }; }
  }
  /* Pisahkan teks alasan jadi: peringatan (perlu dicek), catatan, sumber lain, dan penanda sumber baru. Kalimat basa-basi dibuang. */
  function pecahAlasan(t) {
    var s = String(t || ""), urls = [];
    s = s.replace(/https?:\/\/[^\s)]+/g, function (u) { u = u.replace(/[.,;]+$/, ""); if (urls.indexOf(u) < 0) urls.push(u); return " "; });
    s = s.replace(/Sumber lain:/gi, " ").replace(/\s+/g, " ").trim();
    var o = { baru: false, peringatan: [], catatan: [], sumber: urls };
    (s.match(/[^.!?]+[.!?]*/g) || []).forEach(function (k) {
      k = k.trim(); if (!k) return;
      if (/^Sumber baru, lebih kuat/i.test(k)) { o.baru = true; return; }
      if (/^Draf Dea\b.{0,40}(pencarian)/i.test(k) || /^Perbaikan: gabungan/i.test(k)) return;
      if (/WAJIB|Peran yang sama|pergantian personel|konfirmasi|^Periksa|^Buka satu|pastikan|cek (apakah|siapa)/i.test(k)) o.peringatan.push(k); else o.catatan.push(k);
    });
    return o;
  }
  /* Selisih posisi awal-akhir untuk animasi pindah (FLIP). Nol bila tak bergerak berarti tidak perlu animasi. */
  function selisihY(awal, akhir) { var d = Math.round(awal - akhir); return Math.abs(d) < 2 ? 0 : d; }
  /* Setelah kirim: semua berhasil -> pindah ke beranda panel admin; sebagian gagal/nol -> tetap di halaman agar bisa dicoba lagi. */
  var JEDA_PINDAH = 1400;
  function setelahKirim(ok, gagal, terbit, menunggu) {
    if (terbit) { var tay = ok - (menunggu || 0); return { pindah: false, pesan: (tay > 0 ? tay + " isian tayang di halaman artis." : "Belum ada yang tayang.") + (menunggu ? " " + menunggu + " masuk antrean, setujui di panel admin." : "") + (gagal ? " Berhenti: " + gagal : "") }; }
    if (ok > 0 && !gagal) return { pindah: true, pesan: ok + " usulan masuk antrean. Mengalihkan ke beranda admin..." };
    return { pindah: false, pesan: (ok ? ok + " usulan masuk antrean. Setujui di panel admin." : "Belum ada yang terkirim.") + (gagal ? " Berhenti: " + gagal : "") };
  }
  function labelKirim(n, bisa, terbit) { return !bisa ? "Tidak ada isian yang bisa dikirim" : n < 1 ? "Centang isian dulu" : terbit ? "Terbitkan " + n + " isian sekarang" : "Kirim " + n + " isian ke antrean"; }
  /* Setelah disetujui, baca ulang database: benarkah isian itu sudah ada? (snap = {artist, links, members, songs, alias}) */
  function sudahTerbit(d, snap) {
    var u = function (x) { return String(x || "").toLowerCase().replace(/\/+$/, ""); };
    if (d.satu) return (snap.links || []).some(function (l) { return u(l.url) === u(d.baru.url); });
    if (d.field === "members" || d.field === "songs" || d.field === "alias" || d.field === "links") return (snap[d.field] || []).length > 0;
    var v = snap.artist ? snap.artist[d.field] : null; return v !== null && v !== undefined && String(v).trim() !== "";
  }
  /* Isi email laporan setelah terbit otomatis. Ada masalah (menunggu/gagal) -> judul "Masalah", selain itu "tayang otomatis". */
  function ringkasEmail(nama, tayang, menunggu, gagal, hilang) {
    var masalah = !!(menunggu || gagal || hilang), baris = [];
    if (tayang.length) baris.push("Tayang: " + tayang.join(", ") + ".");
    if (menunggu) baris.push(menunggu + " isian gagal diterbitkan dan menunggu di antrean admin.");
    if (hilang) baris.push(hilang + " isian tidak terbaca di database setelah disetujui, cek di panel admin.");
    if (gagal) baris.push("Berhenti: " + gagal);
    return { judul: (masalah ? "Masalah draf artis: " : "Draf artis tayang otomatis: ") + nama, isi: baris.join("\n") };
  }
  /* Mode "isi semua": artis yang sudah dicoba dalam 7 hari dilewati (hemat pencarian Dea), maksimal "maks" artis per putaran. */
  var MASA = 7 * 864e5;
  function pilihBerikut(rows, coba, now, maks) {
    return (rows || []).filter(function (r) { return r && r.slug && !(coba && coba[r.slug] && now - coba[r.slug] < MASA); }).slice(0, maks || 20);
  }
  /* Satu email ringkasan untuk seluruh putaran (bukan satu per artis, supaya batas 20 email/jam tidak habis). */
  function ringkasBatch(b) {
    var masalah = b.masalah.length > 0 || b.menunggu > 0;
    var baris = [b.diproses + " artis diproses, " + b.tayang + " isian tayang" + (b.menunggu ? ", " + b.menunggu + " menunggu di antrean admin" : "") + "."];
    b.detail.slice(0, 20).forEach(function (x) { baris.push("- " + x); });
    b.masalah.slice(0, 10).forEach(function (x) { baris.push("! " + x); });
    return { judul: (masalah ? "Masalah isi artis massal: " : "Isi artis massal selesai: ") + b.diproses + " artis", isi: baris.join("\n").slice(0, 1400) };
  }
  /* Aman tayang tanpa tinjau manual: isian BARU (bukan perbaikan isi lama), pasti (bukan kandidat "belum pasti"), tanpa peringatan,
     dan bersumber kuat (Wikipedia/MusicBrainz, berita, atau akun resmi). Selain itu tetap menunggu mata Pemilik. */
  function amanOtomatis(d, nama, cek) {
    if (d && d.satu) return !d.perbaikan && !!cek && cek.status === "cocok";   /* tautan dinilai logika LinkCek, bukan teks peringatan */
    if (!d || d.perbaikan || d.belum || !aman(d.bukti_link)) return false;
    if (pecahAlasan(d.alasan).peringatan.length) return false;
    if ((d.field === "genre" || d.field === "kota_asal") && !(d.dukungan >= 2)) return false;   /* dua situs independen */
    var S = root.DrafSaring; return !!S && S.peringkat(d.bukti_link, nama) <= 1;
  }
  root.DrafArtis = { pisahTautan: pisahTautan, sudahTerbit: sudahTerbit, pilihBerikut: pilihBerikut, ringkasBatch: ringkasBatch, ringkasEmail: ringkasEmail, amanOtomatis: amanOtomatis, pecahTautan: pecahTautan, kartuKandidat: kartuKandidat, susunTautan: susunTautan, urut: urut, setelahKirim: setelahKirim, selisihY: selisihY, aman: aman, ringkasLink: ringkasLink, pecahAlasan: pecahAlasan, labelKirim: labelKirim, alasanTahan: alasanTahan, tampil: tampil, keSlug: keSlug };
  if (typeof document === "undefined") return;

  var $id = function (i) { return document.getElementById(i); };
  var status = $id("status"), list = $id("list"), send = $id("send"), bar = $id("bar"), aksi = $id("aksi"), hitung = $id("hitung"), artist = null, items = [], sibuk = false;
  function say(t, warn, cari) { status.textContent = t; status.className = warn ? "w" : cari ? "cari" : ""; }
  function sayAksi(t, warn) { aksi.textContent = t; aksi.className = warn ? "w" : ""; }
  function el(tag, text, cls) { var e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; }
  function must(r) { if (r.error) throw r.error; return r.data; }
  function ringkas(h) {
    var p = $id("hid"); if (!p) { p = el("small"); p.id = "hid"; status.insertAdjacentElement("afterend", p); }
    p.textContent = h.length ? "Disembunyikan: " + h.map(function (x) { return (LABEL[x.field] || x.field) + " (" + x.alasan.toLowerCase() + ")"; }).join("; ") : "";
  }
  /* Pindah dari "awal" (form di tengah) ke "hasil" (form di atas) dengan geser mulus. */
  function keHasil() {
    var b = document.body, hero = $id("hero"); if (!b.classList.contains("awal")) return;
    var f = hero.getBoundingClientRect().top; b.classList.remove("awal");
    var d = selisihY(f, hero.getBoundingClientRect().top);
    var kurang = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (d && !kurang && hero.animate) hero.animate([{ transform: "translateY(" + d + "px)" }, { transform: "none" }], { duration: 520, easing: "cubic-bezier(.2,.8,.2,1)" });
  }
  function segar() {
    var bisa = items.filter(function (x) { return !x.box.disabled; }), n = bisa.filter(function (x) { return x.box.checked; }).length;
    hitung.textContent = bisa.length ? n + " dari " + bisa.length + " dicentang" : "";
    send.textContent = labelKirim(n, bisa.length, !!($id("auto") && $id("auto").checked)); send.disabled = sibuk || n < 1;
  }

  async function load(slug) {
    var a = must(await sb.from("artists").select("id,name,nama_panggung,nama_asli,genre,kota_asal,label,tahun_aktif_mulai,tahun_aktif_selesai,bio_singkat").eq("slug", slug).maybeSingle());
    if (!a) throw new Error("Artis \"" + slug + "\" tidak ditemukan. Cek ejaannya di alamat halaman artis.");
    /* Baris lengkap (bukan hanya hitungan): mode Perbaikan membawa isi lama utuh ke usulan daftar yang baru. */
    a.members = must(await sb.from("artist_members").select("nama,peran,tahun_masuk,tahun_keluar,status").eq("artist_id", a.id));
    a.songs = must(await sb.from("artist_songs").select("urutan,judul").eq("artist_id", a.id).order("urutan"));
    a.alias = must(await sb.from("artist_alias").select("nama_lain,keterangan").eq("artist_id", a.id));
    a.links = must(await sb.from("artist_links").select("platform,url,is_primary").eq("artist_id", a.id));
    a.pending = must(await sb.from("artist_edits").select("field").eq("artist_id", a.id).eq("status", "pending")).map(function (x) { return x.field; });
    /* Riwayat setuju/tolak: isian yang sudah ditangani tidak diusulkan ulang (lihat js/draf-saring.js). */
    a.edits = must(await sb.from("artist_edits").select("field,nilai_baru,bukti_link,status").eq("artist_id", a.id).in("status", ["approved", "rejected"]).limit(500));
    return a;
  }

  function tautan(u, cls) {
    var r = ringkasLink(u);
    if (!aman(u)) return el("span", r.teks, cls);
    var a = el("a", r.teks, cls); a.href = u; a.title = u; a.target = "_blank"; a.rel = "noopener noreferrer"; return a;
  }

  function render(draft, extra) {
    list.textContent = ""; items = [];
    var rows = urut(pecahTautan(draft, artist.links).concat(extra || [])).map(function (d) { return { d: d, tahan: d.perbaikan || d.satu ? (d.satu && artist.pending.indexOf("links") > -1 ? "Sudah ada usulan menunggu" : "") : alasanTahan(d.field, artist, artist.pending) }; }).map(function (r) { var ck = r.d.satu ? cekUrl[r.d.baru.url] : null; return !r.tahan && ck && ck.status === "salah" ? { d: r.d, tahan: "Tautan tidak cocok dengan artis" } : r; });
    rows = rows.filter(function (r) { return !r.tahan; }).concat(rows.filter(function (r) { return r.tahan; })); /* yang bisa dicentang di atas */
    rows.forEach(function (r) {
      var d = r.d, ck = d.satu ? cekUrl[d.baru.url] : null, tahan = r.tahan, p = pecahAlasan(d.alasan);
      var li = el("li", "", tahan ? "kartu kunci" : "kartu"); li.style.setProperty("--i", items.length), lab = el("label"), box = el("input"), body = el("div", "", "isi");
      box.type = "checkbox"; box.disabled = !!tahan;
      var kepala = el("div", "", "kepala");
      kepala.append(el("b", d.satu ? "Tautan " + (PLAT[d.baru.platform] || d.baru.platform) : LABEL[d.field] || d.field));
      if (d.perbaikan) kepala.append(el("span", "Perbaikan", "chip pb"));
      if (d.belum) kepala.append(el("span", "Belum pasti", "chip lock"));
      if (p.baru) kepala.append(el("span", "Sumber baru, lebih kuat dari yang pernah ditolak", "chip ok"));
      if (ck) kepala.append(el("span", ck.status === "cocok" ? "Tautan cocok" : ck.status === "ragu" ? "Tautan ragu" : "Kemungkinan salah", ck.status === "cocok" ? "chip ok" : "chip lock"));
      if (tahan) kepala.append(el("span", tahan, "chip lock"));
      body.append(kepala);
      if (d.perbaikan) { body.append(el("small", "Sekarang di profil:")); body.append(el("span", d.lama, "lm")); body.append(el("small", "Menjadi:")); }
      if (d.satu) body.append(tautan(d.baru.url, "nilai")); else body.append(el("span", tampil(d.field, d.nilai_baru), "nilai"));
      if (p.peringatan.length && !(ck && ck.status === "cocok")) { var c = el("div", "", "cek"); c.append(el("strong", "Perlu dicek")); p.peringatan.forEach(function (k) { c.append(el("span", k)); }); body.append(c); }
      if (d.dukungan != null) body.append(el("small", d.dukungan >= 2 ? "Disebut " + d.dukungan + " situs berbeda." : "Baru satu situs: tidak tayang otomatis."));
      if (p.catatan.length) body.append(el("small", p.catatan.join(" ")));
      if (ck) body.append(el("small", "Pemeriksaan: " + ck.alasan));
      if (ck && ck.status !== "cocok" && !tahan) body.append(el("small", "Bila dikirim, masuk antrean dulu (tidak langsung tayang)."));
      lab.append(box, body); li.append(lab);
      var sm = el("div", "", "sumber"); sm.append(tautan(d.bukti_link, "src"));
      p.sumber.filter(function (u) { return u !== d.bukti_link; }).forEach(function (u) { sm.append(tautan(u, "src alt")); });
      li.append(sm); list.append(li);
      items.push({ d: d, box: box, li: li, kepala: kepala });
    });
    bar.hidden = !items.length; sayAksi(""); segar();
  }
  list.addEventListener("change", segar);

  var batch = null, cekUrl = {};
  /* Minta Worker membuka halamannya. Gagal apa pun -> kosong, penilaian di HP tetap jalan. */
  async function cekServer(kartu, nama) {
    var peta = {};
    if (!kartu.length) return peta;
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, 15000);
    try {
      var session = (await sb.auth.getSession()).data.session;
      var res = await fetch(WORKER.replace("artis-draft", "artis-cek"), { method: "POST", signal: c.signal, headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token },
        body: JSON.stringify({ name: nama, links: kartu.slice(0, 10).map(function (d) { return { platform: d.baru.platform, url: d.baru.url }; }) }) });
      if (res.ok) ((await res.json()).hasil || []).forEach(function (h) { peta[h.url] = h; });
    } catch (e) { /* Worker tidak terjangkau */ } finally { clearTimeout(t); }
    return peta;
  }
  /* Nilai tiap tautan baru dengan logika LinkCek (Spotify lewat oEmbed). Hasil disimpan per URL untuk kartu dan penerbitan otomatis. */
  async function cekSemua(kartu, nama) {
    if (!root.LinkCek) return;
    var server = await cekServer(kartu, nama);
    await Promise.all(kartu.map(function (d) { var p = d.baru.platform, u = d.baru.url; return root.LinkCek.cekAsync(p, u, nama, fetch.bind(root)).then(function (r) { cekUrl[u] = root.LinkCek.gabung(p, r, server[u]); }); }));
  }
  async function ambilSnap() {
    var snap = { artist: must(await sb.from("artists").select("nama_panggung,nama_asli,genre,kota_asal,label,tahun_aktif_mulai,tahun_aktif_selesai,bio_singkat").eq("id", artist.id).maybeSingle()) };
    var T = [["links", "artist_links", "platform,url"], ["members", "artist_members", "nama"], ["songs", "artist_songs", "judul"], ["alias", "artist_alias", "nama_lain"]];
    for (var i = 0; i < T.length; i++) snap[T[i][0]] = must(await sb.from(T[i][1]).select(T[i][2]).eq("artist_id", artist.id));
    return snap;
  }
  async function satu(slugTeks, hint) {
    var go = $id("go"), lancar = true; cekUrl = {}; go.disabled = true; list.textContent = ""; bar.hidden = true; items = [];
    try {
      if (!window.sb) throw new Error("Supabase gagal dimuat.");
      var session = (await sb.auth.getSession()).data.session;
      if (!session) throw new Error("Belum masuk. Buka panel admin, masuk, lalu kembali ke sini.");
      say("Mengambil profil...", false, true);
      artist = await load(keSlug(slugTeks));
      say("Dea sedang mencari, bisa sampai semenit...", false, true);
      var res = await fetch(WORKER, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token },
        body: JSON.stringify({ name: artist.nama_panggung || artist.name, hint: hint }) });
      var j = await res.json();
      if (!res.ok) throw new Error(j.message || ("HTTP " + res.status));
      var s = DrafSaring.saring(j.draft, artist, artist.edits, artist.nama_panggung || artist.name);
      say("Memeriksa kecocokan tautan...", false, true);
      var pl0 = pecahTautan(s.tampil, artist.links);
      await cekSemua(pl0.filter(function (d) { return d.satu; }).concat(kartuKandidat(j.kandidat, artist.links, pl0)), artist.nama_panggung || artist.name);
      if (j.ragu) say("Dea ragu: sumbernya sepertinya membahas nama lain. Coba isi kolom petunjuk.", true);
      else say(j.draft.length + " isian punya bukti, " + j.dropped.length + " dibuang karena tidak terbukti. " + s.tampil.length + " ditampilkan, " + s.sembunyi.length + " disembunyikan karena sudah ditangani.");
      var pasti = pecahTautan(s.tampil, artist.links), ekstra = kartuKandidat(j.kandidat, artist.links, pasti), nT = pasti.filter(function (d) { return d.satu; }).length;
      var inf = " Tautan sosmed: " + (nT ? nT + " ditemukan" : "belum ditemukan") + (ekstra.length ? (nT ? ", " : ", ") + ekstra.length + " belum pasti (nama tidak cocok persis)" : "") + "." + (j.modelGagal ? " Model gagal, hanya tautan yang disusun." : "");
      if (!j.ragu) say(status.textContent + inf);
      keHasil();
      render(s.tampil, ekstra);
      ringkas(s.sembunyi);
      if ($id("auto") && $id("auto").checked && items.length) await otomatis();
    } catch (e) {
      lancar = false; say(e.message || String(e), true);
      if (batch) batch.masalah.push(slugTeks + ": " + String(e.message || e).slice(0, 120));
      else if ($id("auto").checked && !/tidak ditemukan|Belum masuk/.test(e.message || "")) await kabar({ judul: "Masalah draf artis: Dea gagal", isi: String(e.message || e).slice(0, 300) });
    }
    go.disabled = false; return lancar;
  }
  var awalSlug = new URLSearchParams(location.search).get("slug"); if (awalSlug) $id("slug").value = awalSlug.slice(0, 80);
  $id("f").addEventListener("submit", async function (ev) { ev.preventDefault(); await satu($id("slug").value, $id("hint").value.trim()); });

  /* ---- Antrean latar belakang: dikerjakan Worker Dea, jadi halaman boleh ditutup (supabase/artist_draft_queue.sql). ---- */
  var STATUS = { queued: "Menunggu", running: "Diproses", done: "Selesai", failed: "Gagal", skipped: "Dilewati" };
  async function muatAntrean() {
    if (!window.sb) return;
    var r = await sb.from("artist_draft_queue").select("status,pesan,created_at,artists(nama_panggung)").order("created_at", { ascending: false }).limit(20);
    var box = $id("antrean"); box.textContent = "";
    if (r.error) return;
    (r.data || []).forEach(function (q) {
      box.append(el("li", ((q.artists && q.artists.nama_panggung) || "?") + " — " + (STATUS[q.status] || q.status) + (q.pesan ? ": " + q.pesan : "")));
    });
    $id("stop").hidden = !(r.data || []).some(function (q) { return q.status === "queued"; });
  }
  $id("all").addEventListener("click", async function () {
    var prog = $id("prog"), t = this; t.disabled = true;
    try {
      var n = must(await sb.rpc("artist_draft_enqueue", { p_jumlah: Number($id("jumlah").value) }));
      prog.textContent = n ? n + " artis masuk antrean. Halaman boleh ditutup." : "Tidak ada artis kosong yang bisa dimasukkan.";
    } catch (e) { prog.textContent = e.message || String(e); }
    t.disabled = false; muatAntrean();
  });
  $id("stop").addEventListener("click", async function () {
    try { $id("prog").textContent = must(await sb.rpc("artist_draft_cancel")) + " antrean dibatalkan."; } catch (e) { $id("prog").textContent = e.message || String(e); }
    muatAntrean();
  });
  muatAntrean();
  setInterval(function () { if (!document.hidden) muatAntrean(); }, 30000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) muatAntrean(); });

  $id("auto").addEventListener("change", segar);
  /* Kirim ke antrean; bila terbit=true, tiap usulan langsung disetujui lewat RPC artist_review_edit yang sama dengan tombol Setujui
     (validasi, riwayat artist_history, dan Pulihkan tetap berlaku). Gagal terbit -> usulan tetap di antrean, tidak hilang. */
  /* Email laporan ke Pemilik lewat RPC (mengikuti saklar Notifikasi Email). Gagal kirim tidak boleh mengganggu apa pun. */
  async function kabar(m) { try { await sb.rpc("email_notif_artis_otomatis", { p_judul: m.judul, p_isi: m.isi }); } catch (e) {} }
  async function otomatis() {
    var nama = artist.nama_panggung || artist.name;
    var pick = items.filter(function (x) { return !x.box.disabled && amanOtomatis(x.d, nama, x.d.satu ? cekUrl[x.d.baru.url] : null); });
    if (!pick.length) { sayAksi("Tidak ada isian yang cukup aman untuk tayang otomatis. Periksa kartu di bawah satu per satu."); return; }
    pick.forEach(function (x) { x.box.checked = true; }); segar();
    await proses(pick, true);
  }
  send.addEventListener("click", function () {
    var pick = items.filter(function (x) { return x.box.checked && !x.box.disabled; });
    proses(pick, !!$id("auto").checked);
  });
  async function proses(pick, terbit) {
    if (!pick.length || sibuk) return;
    sibuk = true; segar(); sayAksi("Mengirim " + pick.length + " usulan...");
    var ok = 0, menunggu = 0, tayangLabel = [], tayangKartu = [], gagal = "", tautanPick = pick.filter(function (x) { return x.d.satu; });
    /* Semua tautan yang dicentang jadi satu usulan; sisanya satu usulan per isian. */
    var kirim = pick.filter(function (x) { return !x.d.satu; }).map(function (x) { return { d: x.d, kartu: [x] }; });
    /* Yang cocok dikirim dulu; yang ragu menyusul sebagai usulan antrean (berisi juga tautan cocok, karena daftar diganti utuh). */
    var pt = pisahTautan(tautanPick, cekUrl), ambil = function (x) { return x.d; };
    if (pt.pasti.length) kirim.push({ d: susunTautan(artist.links, pt.pasti.map(ambil)), kartu: pt.pasti });
    if (pt.ragu.length) { var du = susunTautan(artist.links, pt.pasti.concat(pt.ragu).map(ambil)); du.bukti_link = pt.ragu[0].d.baru.url; du.alasan = ("Tautan ragu, buka dan cek sebelum disetujui. " + du.alasan).slice(0, 500); kirim.push({ d: du, kartu: pt.ragu, tahan: true }); }
    for (var g of kirim) {
      var d = g.d, r;
      try { r = await sb.from("artist_edits").insert({ artist_id: artist.id, field: d.field, nilai_baru: d.nilai_baru, alasan: d.alasan.slice(0, 500), bukti_link: d.bukti_link }).select("id").single(); }
      catch (e) { r = { error: e }; }
      if (r.error) { gagal = /terlalu_banyak/.test(r.error.message || "") ? "Batas 20 usulan per jam tercapai." : (r.error.message || "gagal mengirim"); break; }
      var tayang = false;
      if (terbit && !g.tahan && r.data && r.data.id) {
        try { var rv = await sb.rpc("artist_review_edit", { p_id: r.data.id, p_approve: true, p_catatan: "Terbit otomatis dari draf Dea" }); tayang = !rv.error; } catch (e) { tayang = false; }
      }
      if (terbit && !tayang) menunggu += g.kartu.length;
      if (tayang) g.kartu.forEach(function (x) { tayangKartu.push(x); tayangLabel.push(x.d.satu ? "Tautan " + (PLAT[x.d.baru.platform] || x.d.baru.platform) : (LABEL[x.d.field] || x.d.field)); });
      ok += g.kartu.length; g.kartu.forEach(function (x) { x.box.checked = false; x.box.disabled = true; x.li.classList.add("kunci", "terkirim"); x.kepala.append(el("span", tayang ? "✓ Tayang" : "✓ Masuk antrean", "chip ok")); });
    }
    var terbaca = 0, hilang = 0;
    if (terbit && tayangKartu.length) {
      try { var snap = await ambilSnap(); tayangKartu.forEach(function (x) { if (sudahTerbit(x.d, snap)) { terbaca++; x.kepala.append(el("span", "✓ Terverifikasi", "chip ok")); } else { hilang++; x.kepala.append(el("span", "! Belum terbaca di database", "chip lock")); } }); } catch (e) { terbaca = 0; hilang = 0; }
    }
    sibuk = false; segar();
    var t = setelahKirim(ok, gagal, terbit, menunggu); sayAksi(t.pesan + (terbaca + hilang ? " Terverifikasi di database: " + terbaca + " dari " + (terbaca + hilang) + "." : ""), !!gagal || menunggu > 0 || hilang > 0);
    if (terbit && batch) {
      var an = artist.nama_panggung || artist.name; batch.tayang += tayangLabel.length; batch.menunggu += menunggu;
      if (tayangLabel.length) batch.detail.push(an + ": " + tayangLabel.join(", "));
      if (hilang) batch.masalah.push(an + ": " + hilang + " isian tidak terbaca di database setelah disetujui.");
      if (gagal) { batch.masalah.push(an + ": " + gagal); if (/Batas 20|terlalu_banyak/.test(gagal)) batch.henti = true; }
    } else if (terbit && (ok || gagal)) await kabar(ringkasEmail(artist.nama_panggung || artist.name, tayangLabel, menunggu, gagal, hilang));
    if (!t.pindah) return;
    var batal = el("a", "Tetap di sini", "batal"); batal.href = "#"; aksi.append(" ", batal);
    var id = setTimeout(function () { location.assign("./"); }, JEDA_PINDAH);
    batal.addEventListener("click", function (e) { e.preventDefault(); clearTimeout(id); sayAksi(ok + " usulan masuk antrean. Setujui di panel admin."); });
  }
})(typeof window !== "undefined" ? window : globalThis);
