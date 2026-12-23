/* Tombol +: pilih foto, PDF, atau file teks. Disimpan di memori sampai pesan dikirim (diambil app.js lewat DeaAttach.take()).
   Format mengikuti cleanAttachments di Worker. */
(function () {
  var MAX = 4, items = [];
  var $ = function (id) { return document.getElementById(id); };
  function toast(msg) {
    var old = document.querySelector(".h-toast"); if (old) old.remove();
    var t = document.createElement("div"); t.className = "h-toast"; t.setAttribute("role", "status"); t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2600);
  }
  function readUrl(file) {
    return new Promise(function (ok, no) {
      var r = new FileReader(); r.onload = function () { ok(String(r.result)); }; r.onerror = no; r.readAsDataURL(file);
    });
  }
  // foto diperkecil dulu supaya lolos batas Worker (dan hemat kuota data)
  function shrink(file) {
    return readUrl(file).then(function (url) {
      return new Promise(function (ok, no) {
        var img = new Image();
        img.onload = function () {
          var k = Math.min(1, 1600 / Math.max(img.width, img.height));
          var c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
          ok(c.toDataURL("image/jpeg", 0.82).split(",")[1]);
        };
        img.onerror = no; img.src = url;
      });
    });
  }

  /* ---- Word / Excel / PowerPoint: teks dibaca DI PERANGKAT (tanpa library). File ini sebenarnya paket zip, tetapi hanya entri XML tertentu yang dibuka. ---- */
  var ARCHIVE = /\.(zip|rar|7z|tar|gz|tgz|bz2|xz|apk|exe|msi|dmg|iso|jar)$/i;
  var OFFICE = /\.(docx|xlsx|pptx)$/i;
  function u16(b, o) { return b[o] | (b[o + 1] << 8); }
  function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }
  function zipEntries(b) {
    var e = -1, i;
    for (i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (u32(b, i) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error("File Office ini rusak.");
    var n = u16(b, e + 10), p = u32(b, e + 16), out = {};
    for (i = 0; i < n && i < 2000; i++) {
      if (u32(b, p) !== 0x02014b50) break;
      var nl = u16(b, p + 28), xl = u16(b, p + 30), cl = u16(b, p + 32);
      var name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl));
      out[name] = { method: u16(b, p + 10), csize: u32(b, p + 20), usize: u32(b, p + 24), off: u32(b, p + 42) };
      p += 46 + nl + xl + cl;
    }
    return out;
  }
  function zipRead(b, ent) {
    if (!ent) return Promise.resolve("");
    if (ent.usize > 6 * 1024 * 1024) return Promise.reject(new Error("Isi file Office terlalu besar."));
    var o = ent.off, start = o + 30 + u16(b, o + 26) + u16(b, o + 28), data = b.subarray(start, start + ent.csize);
    if (ent.method === 0) return Promise.resolve(new TextDecoder().decode(data));
    if (ent.method !== 8 || typeof DecompressionStream === "undefined") return Promise.reject(new Error("Browser ini belum bisa membuka file Office. Simpan sebagai PDF atau tempel teksnya."));
    var ds = new DecompressionStream("deflate-raw"), w = ds.writable.getWriter();
    w.write(data); w.close();
    return new Response(ds.readable).arrayBuffer().then(function (buf) {
      if (buf.byteLength > 6 * 1024 * 1024) throw new Error("Isi file Office terlalu besar.");
      return new TextDecoder().decode(buf);
    });
  }
  function xmlText(s) {
    return s.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
  }
  function colIndex(ref) { var m = /^[A-Z]+/.exec(ref || ""), n = 0; if (!m) return 0; for (var i = 0; i < m[0].length; i++) n = n * 26 + m[0].charCodeAt(i) - 64; return n - 1; }
  function officeText(f) {
    return f.arrayBuffer().then(function (ab) {
      var b = new Uint8Array(ab), ents = zipEntries(b), ext = /\.(\w+)$/.exec(f.name)[1].toLowerCase();
      if (ext === "docx") {
        if (!ents["word/document.xml"]) throw new Error("Ini bukan file Word yang valid.");
        return zipRead(b, ents["word/document.xml"]).then(function (x) {
          return xmlText(x.replace(/<w:tab\/>/g, "\t").replace(/<w:br\/>/g, "\n").replace(/<\/w:p>/g, "\n"));
        });
      }
      if (ext === "pptx") {
        var names = Object.keys(ents).filter(function (k) { return /^ppt\/slides\/slide\d+\.xml$/.test(k); })
          .sort(function (a, z) { return parseInt(a.match(/\d+/)[0], 10) - parseInt(z.match(/\d+/)[0], 10); }).slice(0, 60);
        if (!names.length) throw new Error("Ini bukan file PowerPoint yang valid.");
        return names.reduce(function (ch, k, i) {
          return ch.then(function (acc) { return zipRead(b, ents[k]).then(function (x) { return acc + "[Slide " + (i + 1) + "]\n" + xmlText(x.replace(/<\/a:p>/g, "\n")) + "\n"; }); });
        }, Promise.resolve(""));
      }
      if (!ents["xl/workbook.xml"]) throw new Error("Ini bukan file Excel yang valid.");
      return Promise.all([zipRead(b, ents["xl/sharedStrings.xml"]), zipRead(b, ents["xl/workbook.xml"])]).then(function (r) {
        var shared = (r[0].match(/<si[ >][\s\S]*?<\/si>/g) || []).map(function (si) { return xmlText(si.replace(/<\/t>\s*<t[^>]*>/g, "")); });
        var sheets = (r[1].match(/<sheet [^>]*>/g) || []).map(function (t) { return (/name="([^"]*)"/.exec(t) || [])[1] || "Sheet"; }).slice(0, 8);
        var files = Object.keys(ents).filter(function (k) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(k); })
          .sort(function (a, z) { return parseInt(a.match(/\d+/)[0], 10) - parseInt(z.match(/\d+/)[0], 10); }).slice(0, 8);
        return files.reduce(function (ch, k, i) {
          return ch.then(function (acc) {
            return zipRead(b, ents[k]).then(function (x) {
              var rows = (x.match(/<row[ >][\s\S]*?<\/row>/g) || []).slice(0, 300).map(function (row) {
                var cells = [];
                (row.match(/<c [^>]*?(?:\/>|>[\s\S]*?<\/c>)/g) || []).forEach(function (cell) {
                  var ref = (/r="([A-Z]+\d+)"/.exec(cell) || [])[1], t = (/ t="(\w+)"/.exec(cell) || [])[1];
                  var v = (/<v>([\s\S]*?)<\/v>/.exec(cell) || [])[1], val = "";
                  if (t === "s") val = shared[parseInt(v, 10)] || "";
                  else if (t === "inlineStr") val = xmlText((/<is>([\s\S]*?)<\/is>/.exec(cell) || [, ""])[1]);
                  else if (v != null) val = xmlText(v);
                  cells[colIndex(ref)] = val;
                });
                return Array.apply(null, cells).join("\t");
              }).filter(function (l) { return l.replace(/\t/g, "").trim(); });
              return acc + "[Sheet: " + (sheets[i] || i + 1) + "]\n" + rows.join("\n") + "\n\n";
            });
          });
        }, Promise.resolve(""));
      });
    });
  }
  var AUDIO_EXT = { mp3: "audio/mpeg", m4a: "audio/mp4", mp4: "audio/mp4", wav: "audio/wav", ogg: "audio/ogg", oga: "audio/ogg", aac: "audio/aac", flac: "audio/flac" };
  function audioMime(f) {
    var m = (/\.(\w+)$/.exec(f.name) || [])[1];
    if (m && AUDIO_EXT[m.toLowerCase()]) return AUDIO_EXT[m.toLowerCase()];
    return /^audio\//.test(f.type) ? ({ "audio/x-m4a": "audio/mp4", "audio/x-wav": "audio/wav", "audio/wave": "audio/wav", "audio/mp3": "audio/mpeg" }[f.type] || f.type) : "";
  }
  function convert(f) {
    if (!OFFICE.test(f.name) && (ARCHIVE.test(f.name) || /zip|compressed|x-tar|rar|7z/i.test(f.type))) return Promise.reject(new Error("File ZIP dan arsip lain tidak didukung."));
    if (/^image\//.test(f.type)) return shrink(f).then(function (data) {
      if (data.length > 2800000) throw new Error("Foto terlalu besar.");
      return { type: "image", mime: "image/jpeg", data: data, name: f.name };
    }, function () { throw new Error("Foto ini tidak bisa dibaca."); });
    if (OFFICE.test(f.name)) {
      if (f.size > 4 * 1024 * 1024) return Promise.reject(new Error("File Office maksimal 4 MB."));
      return officeText(f).then(function (t) {
        t = t.replace(/\n{3,}/g, "\n\n").trim();
        if (!t) throw new Error("Tidak ada teks yang bisa dibaca di file ini.");
        if (t.length > 30000) toast("File panjang, hanya 30.000 karakter pertama yang dibaca.");
        return { type: "text", text: t.slice(0, 30000), name: f.name };
      });
    }
    if (/\.(doc|xls|ppt)$/i.test(f.name)) return Promise.reject(new Error("Format lama (.doc/.xls/.ppt) belum didukung. Simpan sebagai .docx/.xlsx/.pptx atau PDF."));
    var am = audioMime(f);
    if (am) {
      if (f.size > 4 * 1024 * 1024) return Promise.reject(new Error("Rekaman maksimal 4 MB (sekitar 4 menit MP3)."));
      return readUrl(f).then(function (u) { return { type: "audio", mime: am, data: u.split(",")[1], name: f.name }; });
    }
    if (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) {
      if (f.size > 4 * 1024 * 1024) return Promise.reject(new Error("PDF maksimal 4 MB."));
      return readUrl(f).then(function (u) { return { type: "pdf", mime: "application/pdf", data: u.split(",")[1], name: f.name }; });
    }
    if (/^text\//.test(f.type) || /\.(txt|md|csv|json)$/i.test(f.name)) {
      if (f.size > 200 * 1024) return Promise.reject(new Error("File teks maksimal 200 KB."));
      return f.text().then(function (t) {
        if (!t.trim()) throw new Error("File teks kosong.");
        if (t.length > 30000) toast("File panjang, hanya 30.000 karakter pertama yang dibaca.");
        return { type: "text", text: t.slice(0, 30000), name: f.name };
      });
    }
    return Promise.reject(new Error("Yang didukung: foto, PDF, teks, Word, Excel, PowerPoint, atau rekaman suara."));
  }
  // total badan permintaan di Worker dibatasi 8 MB
  function size(list) { return list.reduce(function (a, x) { return a + (x.data || x.text || "").length; }, 0); }

  var boxes = [], pending = [], sizes = new WeakMap(); // pending = nama berkas yang sedang dibaca; sizes = ukuran asli (tidak ikut terkirim)
  function fmtSize(n) { return n >= 1048576 ? (n / 1048576).toFixed(1).replace(".", ",") + " MB" : n >= 1024 ? Math.round(n / 1024) + " KB" : n + " B"; }
  function shortName(s) { s = String(s || "berkas"); return s.length <= 26 ? s : s.slice(0, 18) + "…" + s.slice(-7); }
  function paint() {
    boxes.forEach(function (box) {
      box.textContent = ""; box.hidden = !items.length && !pending.length;
      items.forEach(function (it, i) {
        var chip = document.createElement("button"); chip.type = "button"; chip.className = "att-chip";
        var sz = sizes.get(it);
        chip.setAttribute("aria-label", "Hapus " + it.name); chip.textContent = shortName(it.name) + (sz ? " · " + fmtSize(sz) : "") + "  ×";
        chip.addEventListener("click", function () { items.splice(i, 1); paint(); });
        box.appendChild(chip);
      });
      pending.forEach(function (name) {
        var chip = document.createElement("span"); chip.className = "att-chip att-wait";
        chip.textContent = "Membaca " + shortName(name) + "…"; box.appendChild(chip);
      });
    });
  }
  // satu pintu untuk tombol +, seret-lepas, dan tempel: berkas dibaca satu per satu, yang gagal tidak menghentikan yang lain
  function addFiles(list) {
    var files = Array.prototype.slice.call(list || []);
    return files.reduce(function (chain, f) {
      return chain.then(function () {
        if (items.length >= MAX) { toast("Maksimal " + MAX + " lampiran."); return; }
        pending.push(f.name || "berkas"); paint();
        return convert(f).then(function (a) {
          if (size(items.concat(a)) > 7500000) { toast("Total lampiran terlalu besar."); return; }
          sizes.set(a, f.size || 0); items.push(a);
        }).catch(function (e) { toast((f.name ? f.name + ": " : "") + (e.message || "File gagal dibaca.")); })
          .then(function () { pending.splice(pending.indexOf(f.name || "berkas"), 1); paint(); });
      });
    }, Promise.resolve());
  }
  function hasFiles(e) { var dt = e.dataTransfer; return !!dt && Array.prototype.indexOf.call(dt.types || [], "Files") >= 0; }
  var drag = 0;
  function dragEnd() { drag = 0; document.body.classList.remove("att-drag"); }
  document.addEventListener("dragenter", function (e) { if (hasFiles(e)) { drag++; document.body.classList.add("att-drag"); } });
  document.addEventListener("dragleave", function (e) { if (hasFiles(e) && --drag <= 0) dragEnd(); });
  document.addEventListener("dragover", function (e) { if (hasFiles(e)) e.preventDefault(); }); // tanpa ini browser membuka berkasnya
  document.addEventListener("drop", function (e) {
    if (!hasFiles(e)) return;
    e.preventDefault(); dragEnd();
    var fs = e.dataTransfer.files; if (!fs || !fs.length) return;
    if (!boxes.length) { toast("Buka kolom obrolan dulu, lalu seret berkasnya ke sini."); return; }
    addFiles(fs);
  });
  // tempel (Ctrl+V / tahan lama lalu Tempel): screenshot atau berkas dari clipboard; teks biasa tetap tertempel seperti biasa
  document.addEventListener("paste", function (e) {
    var cd = e.clipboardData, fs = cd && cd.files; if (!fs || !fs.length || !boxes.length) return;
    e.preventDefault(); addFiles(fs);
  });
  /* Kartu pilihan di atas tombol +: tiap tombol punya input sendiri, supaya Android langsung membuka kamera / galeri / berkas. */
  var PILIHAN = [
    ["Kamera", "att-kamera", "image/*", '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>'],
    ["Foto", "att-foto", "image/*", '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>'],
    ["File", "att-input", "application/pdf,text/plain,text/csv,text/markdown,application/json,.docx,.xlsx,.pptx,.md", '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M14 2v5h6M9 15l3-3 3 3M12 12v6"/>'],
    ["Audio", "att-audio", "audio/*", '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>']
  ];
  var T = function (s) { return window.DeaI18n ? window.DeaI18n.t(s) : s; };
  var sheet = document.createElement("div"), panel = document.createElement("div"), opener = null;
  sheet.className = "att-sheet"; sheet.hidden = true;
  panel.className = "att-panel"; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true"); panel.setAttribute("aria-label", "Tambah lampiran");
  function tutup() { sheet.hidden = true; if (opener) opener.focus(); }
  PILIHAN.forEach(function (p) {
    var input = document.createElement("input");
    input.type = "file"; input.hidden = true; input.id = p[1]; input.accept = p[2];
    // APK: createIntent bisa hanya memakai jenis pertama (PDF); tanpa accept semua file bisa dipilih, yang tidak didukung ditolak convert()
    if (p[1] === "att-input" && /DeaApp\//.test((window.navigator && navigator.userAgent) || "")) input.accept = "";
    if (p[1] === "att-kamera") input.setAttribute("capture", "environment"); else input.multiple = !/DeaApp\//.test((window.navigator && navigator.userAgent) || ""); // APK lama hanya membaca pilihan tunggal (MainActivity: parseResult)
    input.addEventListener("change", function () {
      var files = Array.prototype.slice.call(input.files || []); input.value = "";
      addFiles(files);
    });
    var b = document.createElement("button"); b.type = "button"; b.className = "att-opt";
    var ico = document.createElement("span"); ico.innerHTML = '<svg viewBox="0 0 24 24">' + p[3] + "</svg>"; // isi tetap dari PILIHAN, bukan data pengguna
    ico.setAttribute("aria-hidden", "true");
    var nama = document.createElement("span"); nama.textContent = p[0];
    b.appendChild(ico); b.appendChild(nama);
    b.addEventListener("click", function () { sheet.hidden = true; input.click(); });
    panel.appendChild(b); document.body.appendChild(input);
  });
  sheet.appendChild(panel); document.body.appendChild(sheet);
  sheet.addEventListener("click", function (e) { if (e.target === sheet) tutup(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !sheet.hidden) tutup(); });

  if (window.addEventListener) window.addEventListener("resize", function () { if (!sheet.hidden) sheet.hidden = true; });

  [["demo-form", "h-plus"], ["chat-form", "c-plus"]].forEach(function (p) {
    var form = $(p[0]), btn = $(p[1]); if (!form || !btn) return;
    var box = document.createElement("div"); box.className = "att-list"; box.hidden = true;
    form.parentNode.insertBefore(box, form); boxes.push(box);
    btn.addEventListener("click", function () {
      opener = btn; sheet.hidden = false;
      var r = btn.getBoundingClientRect(); // kartu muncul tepat di atas tombol; bila ruang atas sempit, di bawahnya
      panel.style.left = Math.max(12, Math.min(r.left, window.innerWidth - panel.offsetWidth - 12)) + "px";
      var atas = r.top - panel.offsetHeight - 8;
      panel.style.top = (atas >= 8 ? atas : Math.min(r.bottom + 8, window.innerHeight - panel.offsetHeight - 8)) + "px";
      Array.prototype.forEach.call(panel.querySelectorAll(".att-opt span:last-child"), function (n, i) { n.textContent = T(PILIHAN[i][0]); });
      panel.firstChild.focus();
    });
  });
  // kirim lampiran tanpa tulisan: isi pertanyaan bawaan (dipasang sebelum home.js dan app.js memprosesnya)
  document.addEventListener("submit", function (e) {
    var ta = e.target.id === "demo-form" ? $("demo-input") : e.target.id === "chat-form" ? $("chat-input") : null;
    if (ta && items.length && !ta.value.trim()) ta.value = "Tolong jelaskan lampiran ini";
  }, true);

  window.DeaAttach = { take: function () { var out = items; items = []; paint(); return out; }, add: addFiles, fmtSize: fmtSize };
})();
