/* Halaman thread (tahap 2). Hanya mempercantik tampilan #thread dan header;
   logika kirim/simpan chat tetap di app.js. Dibaca: #thread, localStorage "dea-pack-v1". */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var th = $("thread");
  if (!th) return;
  var KEY = "dea-pack-v1";
  var T = function (s) { return window.DeaI18n ? window.DeaI18n.t(s) : s; };
  var ICON = function (n) { return '<svg class="lu"><use href="#l-' + n + '"/></svg>'; };

  function toast(msg) {
    var old = document.querySelector(".h-toast"); if (old) old.remove();
    var t = document.createElement("div"); t.className = "h-toast"; t.setAttribute("role", "status"); t.textContent = T(msg);
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2200);
  }
  function copy(text, okMsg) {
    function fallback() {
      var a = document.createElement("textarea"); a.value = text; a.style.position = "fixed"; a.style.opacity = "0";
      document.body.appendChild(a); a.select(); try { document.execCommand("copy"); toast(okMsg); } catch (e) { toast("Gagal menyalin."); } a.remove();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { toast(okMsg); }, fallback);
    else fallback();
  }
  function save(name, text, mime) {
    var url = URL.createObjectURL(new Blob([text], { type: mime + ";charset=utf-8" }));
    var a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  var plain = function (t) { return String(t).replace(/\*\*([^*\n]+)\*\*/g, "$1").replace(/\s?\[\d{1,2}\]/g, ""); };
  var rawOf = function (b) { return b ? (b.dataset.raw != null ? b.dataset.raw : b.textContent) : ""; };

  /* ---- blok (sesi 4): kode, tabel, daftar, judul. Tanpa innerHTML; teks asli tetap di dataset.raw ---- */
  var BLOK = /(^|\n)(```|#{1,3} |\s*[-*] +\S|\s*\d{1,2}[.)] +\S|\|.+\|\s*\n\s*\|[\s:|-]+\|)/;
  function inl(p, t) {
    t.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`|\[\d{1,2}\])/g).forEach(function (x) {
      if (!x) return;
      var m = /^\*\*([^*\n]+)\*\*$/.exec(x);
      if (m) { var st = document.createElement("strong"); st.textContent = m[1]; p.appendChild(st); return; }
      m = /^`([^`\n]+)`$/.exec(x);
      if (m) { var c = document.createElement("code"); c.className = "md-ic"; c.textContent = m[1]; p.appendChild(c); return; }
      m = /^\[(\d{1,2})\]$/.exec(x);
      if (m) { var sp = document.createElement("sup"); sp.className = "cite"; sp.textContent = m[1]; p.appendChild(sp); return; }
      p.appendChild(document.createTextNode(x));
    });
  }
  function el2(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }
  function blocks(b, t) {
    var L = t.replace(/\r/g, "").split("\n"), i = 0, para = [];
    b.textContent = ""; b.classList.add("md");
    function flush() { if (!para.length) return; var p = el2("p", "md-p"); inl(p, para.join("\n")); b.appendChild(p); para = []; }
    function cells(r) { return r.trim().replace(/^\||\|$/g, "").split("|").map(function (c) { return c.trim(); }); }
    while (i < L.length) {
      var ln = L[i], m;
      if ((m = /^\s*```\s*([\w+#.-]*)/.exec(ln))) {
        flush(); var code = []; i++;
        while (i < L.length && !/^\s*```\s*$/.test(L[i])) code.push(L[i++]);
        i++;
        var w = el2("div", "md-code"), h = el2("div", "md-code-h"), lg = el2("span"), cp = el2("button", "md-copy");
        lg.textContent = m[1] || T("kode"); cp.type = "button"; cp.textContent = T("Salin"); cp.setAttribute("aria-label", T("Salin kode"));
        h.appendChild(lg); h.appendChild(cp);
        var pre = el2("pre"), cd = document.createElement("code"); cd.textContent = code.join("\n"); pre.appendChild(cd);
        w.appendChild(h); w.appendChild(pre); b.appendChild(w); continue;
      }
      if (/^\s*\|.+\|\s*$/.test(ln) && i + 1 < L.length && /^\s*\|[\s:|-]+\|\s*$/.test(L[i + 1])) {
        flush(); var hd = cells(ln); i += 2;
        var wrap = el2("div", "md-tbl"), tb = document.createElement("table"), th2 = document.createElement("thead"), tr = document.createElement("tr");
        hd.forEach(function (c) { var e = document.createElement("th"); inl(e, c); tr.appendChild(e); });
        th2.appendChild(tr); tb.appendChild(th2);
        var body = document.createElement("tbody");
        while (i < L.length && /^\s*\|.+\|\s*$/.test(L[i])) {
          var r = document.createElement("tr");
          cells(L[i++]).forEach(function (c) { var e = document.createElement("td"); inl(e, c); r.appendChild(e); });
          body.appendChild(r);
        }
        tb.appendChild(body); wrap.appendChild(tb); b.appendChild(wrap); continue;
      }
      if ((m = /^(#{1,3}) +(.+)$/.exec(ln))) { flush(); var hh = el2("h" + (m[1].length + 2), "md-h"); inl(hh, m[2]); b.appendChild(hh); i++; continue; }
      if (/^\s*([-*]|\d{1,2}[.)]) +\S/.test(ln)) {
        flush(); var ord = /^\s*\d/.test(ln), list = el2(ord ? "ol" : "ul", "md-l");
        while (i < L.length && /^\s*([-*]|\d{1,2}[.)]) +\S/.test(L[i]) && /^\s*\d/.test(L[i]) === ord) {
          var li = document.createElement("li"); inl(li, L[i].replace(/^\s*([-*]|\d{1,2}[.)]) +/, "")); list.appendChild(li); i++;
        }
        b.appendChild(list); continue;
      }
      if (!ln.trim()) { flush(); i++; continue; }
      para.push(ln); i++;
    }
    flush();
  }
  function copyCode(btn) {
    var pre = btn.closest(".md-code").querySelector("pre"), txt = pre ? pre.textContent : "";
    function ok() { btn.textContent = "Disalin"; setTimeout(function () { btn.textContent = "Salin"; }, 1500); }
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(ok, function () { btn.textContent = "Gagal"; }); return; }
    try { var ta = document.createElement("textarea"); ta.value = txt; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); ok(); } catch (e) { btn.textContent = "Gagal"; }
  }
  document.addEventListener("click", function (e) { var c = e.target.closest ? e.target.closest(".md-copy") : null; if (c) copyCode(c); });

  /* ---- format ringan: **tebal** dan [1] jadi elemen (tanpa innerHTML) ---- */
  function rich(b) {
    if (b.children.length || (b.closest && b.closest(".msg.live"))) return; // bubble yang sedang mengalir sudah diformat app.js
    if (b.dataset.cut) return;
    var t = b.textContent; b.dataset.raw = t;
    if (sourcesOf(b).some(function (s) { return /^https?:\/\//i.test(s.u); })) {
      var short = t.replace(/\n+_?Sumber: internet \([^\n]*$/, "");
      if (short !== t) { t = short; b.textContent = t; b.dataset.cut = "1"; }
    }
    if (BLOK.test(t)) { blocks(b, t); return; }
    var parts = t.split(/(\*\*[^*\n]+\*\*|\[\d{1,2}\])/g);
    if (parts.length === 1) return;
    b.textContent = "";
    parts.forEach(function (p) {
      if (!p) return;
      var m = /^\*\*([^*\n]+)\*\*$/.exec(p);
      if (m) { var st = document.createElement("strong"); st.textContent = m[1]; b.appendChild(st); return; }
      m = /^\[(\d{1,2})\]$/.exec(p);
      if (m) { var sp = document.createElement("sup"); sp.className = "cite"; sp.textContent = m[1]; b.appendChild(sp); return; }
      b.appendChild(document.createTextNode(p));
    });
  }

  /* ---- kartu sumber (data dari bubble.dataset.src) ---- */
  function sourcesOf(b) {
    try { return JSON.parse((b && b.dataset.src) || "[]"); } catch (e) { return []; }
  }
  function el3(tag, cls, text) { var e = el2(tag, cls); if (text != null) e.textContent = text; return e; }
  function paintSources(ans, list) {
    var old = ans.querySelector(".d-src");
    var valid = list.map(function (s, i) { return { s: s, n: i + 1 }; }).filter(function (x) { return /^https?:\/\//i.test(x.s.u); });
    var en = window.DeaI18n && window.DeaI18n.lang === "en";
    var key = JSON.stringify(list) + (en ? "en" : "id");
    if (old && old.dataset.key === key) return;
    if (old) old.remove();
    if (!valid.length) return;
    var box = el2("div", "d-src"); box.dataset.key = key;
    var btn = el2("button", "d-src-btn"); btn.type = "button"; btn.setAttribute("aria-expanded", "false");
    var dots = el2("span", "d-src-dots"), rows = el2("ol", "d-src-list"); rows.hidden = true;
    valid.forEach(function (x, k) {
      var host = x.s.u; try { host = new URL(x.s.u).hostname.replace(/^www\./, ""); } catch (e) {}
      if (k < 3) dots.appendChild(el3("i", "", host.charAt(0).toUpperCase()));
      var li = document.createElement("li"), a = el2("a");
      a.href = x.s.u; a.target = "_blank"; a.rel = "noopener noreferrer"; li.dataset.n = x.n;
      var txt = el2("span", "d-src-txt");
      txt.appendChild(el3("span", "d-src-t", x.s.t || host)); txt.appendChild(el3("small", "", host));
      a.appendChild(el3("b", "", x.n)); a.appendChild(txt); li.appendChild(a); rows.appendChild(li);
    });
    dots.setAttribute("aria-hidden", "true");
    btn.appendChild(dots);
    btn.appendChild(el3("span", "", valid.length + (en ? (valid.length === 1 ? " source" : " sources") : " sumber")));
    btn.insertAdjacentHTML("beforeend", ICON("right"));
    btn.addEventListener("click", function () { rows.hidden = !rows.hidden; btn.setAttribute("aria-expanded", String(!rows.hidden)); });
    box.appendChild(btn); box.appendChild(rows);
    box.appendChild(el3("p", "d-src-note", en ? "Info may change, check official sources." : "Info bisa berubah, cek sumber resmi ya."));
    ans.appendChild(box);
  }
  /* ---- slide: disusun di perangkat dari isi jawaban (tanpa panggilan AI) ---- */
  function slidesFrom(answer, title, sources) {
    var slides = [{ h: title || "Jawaban Dea", items: [], cover: true }], cur = null;
    function open(h) { cur = { h: h, items: [] }; slides.push(cur); }
    String(answer).split("\n").forEach(function (line) {
      var t = line.trim();
      if (!t || /^_?Sumber: internet/.test(t)) return;
      var head = /^(?:#{1,4}\s+(.+)|\*\*([^*]+)\*\*:?)$/.exec(t);
      if (head) { open((head[1] || head[2]).replace(/\*\*/g, "")); return; }
      t = plain(t.replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, "$1").replace(/^(?:[-*•]|\d+\.)\s+/, ""));
      if (!cur) open("Ringkasan");
      var used = cur.items.join("").length;
      if (cur.items.length >= 5 || (cur.items.length && used + t.length > 420)) open(cur.h.replace(/ \(lanjutan\)$/, "") + " (lanjutan)");
      cur.items.push(t);
    });
    slides = slides.filter(function (s) { return s.cover || s.items.length; });
    for (var i = 0; i < sources.length; i += 6)
      slides.push({ h: "Sumber", items: sources.slice(i, i + 6).map(function (s, k) { return (i + k + 1) + ". " + s.t + " - " + s.u; }) });
    return slides;
  }
  function node(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  var DECK_CSS = ".deck-page{box-sizing:border-box;width:100%;aspect-ratio:16/9;container-type:inline-size;overflow:hidden;background:#fff;color:#18181b;border-radius:12px;border-top:6px solid #EC4899;font-family:'Plus Jakarta Sans',sans-serif}" +
    ".deck-in{box-sizing:border-box;height:100%;padding:5cqw 6cqw;display:flex;flex-direction:column;justify-content:center;gap:2cqw}" +
    ".deck-in h2{margin:0;font-family:inherit;letter-spacing:0;font-size:4.4cqw;line-height:1.2;color:#8B5CF6}.deck-in ul{margin:0;padding-left:3cqw;font-size:2.3cqw;line-height:1.4;overflow-wrap:anywhere}.deck-in li{margin-bottom:.8cqw}" +
    ".deck-cover h2{font-size:6cqw}.deck-cover p{margin:0;font-size:2.4cqw;color:#EC4899}";
  var PRINT_CSS = "@page{size:297mm 167mm;margin:0}@media print{html,body{margin:0!important;padding:0!important;height:auto!important;overflow:visible!important;background:#fff!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}" +
    "body>*:not(.deck){display:none!important}.deck{position:static!important;overflow:visible!important;padding:0!important;background:#fff!important}.deck-bar{display:none!important}" +
    ".deck-list{max-width:none!important;display:block!important}.deck-page{width:297mm;height:166mm;border-radius:0;break-after:page}.deck-page:last-child{break-after:auto}}";
  function openDeck(ans, q) {
    q = String(q).replace(/^\s*(?:(?:dea|tolong)[\s,]+)*(?:riset mendalam|deep research)(?:\s+(?:tentang|soal|mengenai))?[\s:,-]*/i, "") || q;
    var b = ans && ans.querySelector(".bubble"); if (!b) return;
    var old = document.querySelector(".deck"); if (old) old.remove();
    var slides = slidesFrom(rawOf(b), q, sourcesOf(b));
    var deck = node("div", "deck"); deck.setAttribute("role", "dialog"); deck.setAttribute("aria-label", "Pratinjau slide");
    var css = node("style", "", DECK_CSS + PRINT_CSS); deck.appendChild(css);
    var bar = node("div", "deck-bar"), list = node("div", "deck-list");
    slides.forEach(function (s) {
      var page = node("section", "deck-page"), inner = node("div", "deck-in" + (s.cover ? " deck-cover" : ""));
      inner.appendChild(node("h2", "", s.h));
      if (s.cover) inner.appendChild(node("p", "", "Dibuat bersama Dea"));
      else { var ul = node("ul"); s.items.forEach(function (x) { ul.appendChild(node("li", "", x)); }); inner.appendChild(ul); }
      page.appendChild(inner); list.appendChild(page);
    });
    function btn(label, fn) { var x = node("button", "a-btn", label); x.type = "button"; x.addEventListener("click", fn); bar.appendChild(x); }
    btn("Simpan PDF", function () { window.print(); });
    btn("Unduh HTML", function () {
      save("dea-slide.html", '<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Slide Dea</title><style>body{margin:0;padding:16px;background:#18181b}.deck-list{max-width:960px;margin:auto;display:grid;gap:16px}' + DECK_CSS + PRINT_CSS + '</style></head><body><div class="deck">' + list.outerHTML + '</div></body></html>', "text/html");
    });
    btn("Tutup", function () { deck.remove(); });
    deck.appendChild(bar); deck.appendChild(list); document.body.appendChild(deck);
  }

  /* ---- menu kecil ---- */
  function closeMenus() {
    document.querySelectorAll(".s-menu").forEach(function (m) { m.hidden = true; });
    var more = $("s-more"); if (more) more.setAttribute("aria-expanded", "false");
  }
  document.addEventListener("click", function (e) { if (!e.target.closest(".s-menu-wrap, .a-wrap")) closeMenus(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeMenus(); });
  function toggleMenu(menu) { var open = menu.hidden; closeMenus(); menu.hidden = !open; return open; }
  function menuOf(items) {
    var m = document.createElement("div"); m.className = "s-menu"; m.setAttribute("role", "menu"); m.hidden = true;
    items.forEach(function (it) {
      var b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "menuitem");
      b.innerHTML = ICON(it[0]); b.appendChild(document.createTextNode(T(it[1])));
      b.addEventListener("click", function () { closeMenus(); it[2](); });
      m.appendChild(b);
    });
    return m;
  }

  /* ---- potongan thread: aksi di bawah jawaban ---- */
  /* ---- tab Image / Video: diambil dari Worker saat tab dibuka, disimpan di memori ---- */
  var mediaCache = {};
  function loadMedia(type, q) {
    var key = type + "|" + q;
    if (mediaCache[key]) return mediaCache[key];
    var auth = window.DeaAuth;
    mediaCache[key] = Promise.resolve(auth ? auth.token() : null).then(function (token) {
      var h = { "Content-Type": "application/json" };
      if (token) h.Authorization = "Bearer " + token;
      return fetch("https://dme-ai.calvfinka.workers.dev", { method: "POST", headers: h, body: JSON.stringify({ media: type, q: q }) });
    }).then(function (r) {
      if (window.DeaQuota) window.DeaQuota.read(r);
      return r.json().then(function (j) { if (!r.ok || !j.items) throw new Error(j.message || ""); return j.items; });
    });
    mediaCache[key].catch(function () { delete mediaCache[key]; });
    return mediaCache[key];
  }
  function showMedia(actions, type) {
    var old = actions.querySelector(".t-media");
    var same = old && old.classList.contains(type);
    if (old) old.remove();
    actions.querySelectorAll("[data-media]").forEach(function (x) {
      x.setAttribute("aria-pressed", String(!same && x.dataset.media === type));
    });
    if (same) return;
    var box = node("div", "t-media " + type, T("Sebentar, lagi dicari..."));
    actions.appendChild(box);
    var q = context(actions).q;
    loadMedia(type, q).then(function (items) {
      box.textContent = items.length ? "" : window.DeaI18n && window.DeaI18n.lang === "en"
        ? "No " + (type === "image" ? "images" : "videos") + " found for this question."
        : "Belum ketemu " + (type === "image" ? "gambar" : "video") + " untuk pertanyaan ini.";
      items.forEach(function (it) {
        if (!/^https:/i.test(it.url) || !/^https:/i.test(it.thumb)) return;
        var a = node("a"); a.href = it.url; a.target = "_blank"; a.rel = "noopener noreferrer";
        var img = new Image(); img.loading = "lazy"; img.referrerPolicy = "no-referrer"; img.alt = it.title || ""; img.src = it.thumb;
        img.onerror = function () { a.remove(); };
        a.appendChild(img); if (type === "video") a.appendChild(node("span", "", it.title));
        box.appendChild(a);
      });
    }).catch(function (e) { box.textContent = e.message || T("Gagal memuat. Ketuk tab lagi untuk mencoba."); });
  }
  function context(actions) {
    var ans = actions.previousElementSibling, q = ans && ans.previousElementSibling;
    return {
      a: rawOf(ans && ans.querySelector(".bubble")),
      q: q && q.querySelector(".bubble") ? q.querySelector(".bubble").textContent : ""
    };
  }
  function buildActions() {
    var d = document.createElement("div"); d.className = "t-actions";
    var cp = document.createElement("button"); cp.type = "button"; cp.className = "a-ico"; cp.setAttribute("aria-label", T("Salin jawaban")); cp.innerHTML = ICON("copy");
    cp.addEventListener("click", function () { copy(plain(context(d).a), "Jawaban disalin."); });
    var up = rateBtn("Jawaban membantu", "thumbs-up"), dn = rateBtn("Jawaban kurang tepat", "thumbs-down");
    up.dataset.rate = "1"; dn.dataset.rate = "-1";
    up.addEventListener("click", function () { rate(d, 1); });
    var dw = document.createElement("span"); dw.className = "a-wrap";
    dw.appendChild(dn);
    dw.appendChild(menuOf([
      ["search", "Mengarang / tidak ada di sumber", function () { rate(d, -1, "ngarang"); }],
      ["x", "Salah atau tidak akurat", function () { rate(d, -1, "salah"); }],
      ["file", "Kurang lengkap", function () { rate(d, -1, "kurang"); }]
    ]));
    dn.addEventListener("click", function () { rate(d, -1, null, dw.lastChild); });
    /* Aksi utama: Salin, 👍, 👎, Buat ulang. Sisanya (bagikan, gambar, video, markdown, slide, unduh) dilipat di menu "Lainnya". */
    var rg = document.createElement("button"); rg.type = "button"; rg.className = "a-ico a-regen"; rg.setAttribute("aria-label", T("Buat ulang jawaban")); rg.title = T("Buat ulang jawaban"); rg.innerHTML = ICON("refresh");
    rg.addEventListener("click", function () { document.dispatchEvent(new CustomEvent("dea:regen")); });
    var mo = document.createElement("span"); mo.className = "a-wrap";
    mo.innerHTML = '<button type="button" class="a-ico" aria-label="' + T("Lainnya") + '" title="' + T("Lainnya") + '">' + ICON("dots") + '</button>';
    mo.appendChild(menuOf([
      ["share", "Bagikan", function () { var x = context(d); shareText(x.q + "\n\n" + plain(x.a)); }],
      ["image", "Cari gambar", function () { showMedia(d, "image"); }],
      ["video", "Cari video", function () { showMedia(d, "video"); }],
      ["file", "Salin sebagai Markdown", function () { var x = context(d); copy("# " + x.q + "\n\n" + x.a, "Disalin sebagai Markdown."); }],
      ["slides", "Jadikan slide", function () { openDeck(d.previousElementSibling, context(d).q); }],
      ["download", "Unduh .txt", function () { var x = context(d); save("dea-jawaban.txt", x.q + "\n\n" + plain(x.a) + "\n", "text/plain"); }],
      ["download", "Unduh .md", function () { var x = context(d); save("dea-jawaban.md", "# " + x.q + "\n\n" + x.a + "\n", "text/markdown"); }]
    ]));
    mo.firstChild.addEventListener("click", function () { toggleMenu(mo.lastChild); });
    [cp, up, dw, rg, mo].forEach(function (x) { d.appendChild(x); });
    return d;
  }

  /* ---- penilaian 👍/👎 (tahap 13a): hanya akun login; disimpan lewat DeaAuth.cloud.rate ke Supabase ---- */
  var RKEY = "dea-rate-v1";
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  function rated() { try { return JSON.parse(localStorage.getItem(RKEY) || "{}") || {}; } catch (e) { return {}; } }
  function setRated(mid, v) {
    try { var o = rated(), k = Object.keys(o); if (k.length > 300) delete o[k[0]]; o[mid] = v; localStorage.setItem(RKEY, JSON.stringify(o)); } catch (e) {}
  }
  function rateBtn(label, icon) {
    var b = document.createElement("button"); b.type = "button"; b.className = "a-ico"; b.setAttribute("aria-label", T(label));
    b.setAttribute("aria-pressed", "false"); b.innerHTML = ICON(icon);
    return b;
  }
  function midOf(d) { var a = d.previousElementSibling; return a && a.dataset ? a.dataset.mid || "" : ""; }
  function syncRate(d) {
    var v = rated()[midOf(d)] || 0;
    d.querySelectorAll("[data-rate]").forEach(function (b) { b.setAttribute("aria-pressed", String(+b.dataset.rate === v)); });
  }
  function rate(d, val, reason, menu) {
    var A = window.DeaAuth, mid = midOf(d);
    if (!A || !A.user) { toast("Masuk dulu untuk menilai jawaban Dea."); return; }
    if (!UUID.test(mid) || !A.cloud || !A.cloud.rate) { toast("Jawaban ini belum tersimpan di akunmu, jadi belum bisa dinilai."); return; }
    var prev = rated()[mid] || 0;
    // 👎 diketuk lagi tanpa alasan: cukup buka pilihan alasan; 👍 diketuk lagi: sudah tercatat
    if (prev === val && !reason) {
      if (menu) toggleMenu(menu); else toast("Penilaianmu sudah tercatat.");
      return;
    }
    closeMenus();
    setRated(mid, val); syncRate(d);
    A.cloud.rate(mid, val, reason).then(function (r) {
      if (r && r.error) { setRated(mid, prev); syncRate(d); toast(r.error); return; }
      if (val === 1) toast("Makasih! Dea jadi tahu jawaban ini membantu.");
      else if (reason) toast("Makasih, masukanmu dicatat.");
      else { toast("Makasih. Boleh kasih tahu apa yang kurang?"); if (menu) toggleMenu(menu); }
    });
  }
  function shareText(text) {
    if (navigator.share) navigator.share({ title: "Dea AI", text: text }).catch(function () {});
    else copy(text, "Disalin, tinggal tempel untuk dibagikan.");
  }

  /* ---- dekorasi: dijalankan ulang tiap #thread dibangun / teks mengalir ---- */
  var raf = 0;
  var obs = new MutationObserver(function () { if (raf) return; raf = requestAnimationFrame(function () { raf = 0; decorate(); }); });
  function watch() { obs.observe(th, { childList: true, subtree: true, characterData: true }); }
  function decorate() {
    obs.disconnect();
    try {
      var inner = th.querySelector(".thread-inner"); if (!inner) return;
      var cur = chat(); $("s-title").textContent = (inner.querySelector(".msg") && cur && (cur.title === "Obrolan baru" ? T(cur.title) : cur.title)) || "Dea";
      inner.querySelectorAll(".msg:not(.user) .bubble").forEach(rich);
      // "[Lampiran: a.jpg]" di judul diganti label kecil (digambar CSS, jadi tidak ikut tersalin atau dicari)
      inner.querySelectorAll(".msg.user .bubble").forEach(function (b) {
        var m = /\n?\[Lampiran: ([^\]]+)\]\s*$/.exec(b.textContent);
        if (!m) return;
        var names = m[1].split(", ");
        var en = window.DeaI18n && window.DeaI18n.lang === "en";
        b.dataset.att = names.length > 1 ? names.length + (en ? " attachments" : " lampiran") : /\.(jpe?g|png|webp|gif|heic)$/i.test(names[0]) ? (en ? "1 photo" : "1 foto") : "1 file";
        b.textContent = b.textContent.slice(0, m.index);
      });
      // judul panjang: tampil 2 baris, ketuk untuk membuka (teks dibungkus span; textContent tetap sama)
      inner.querySelectorAll(".msg.user .bubble").forEach(function (b) {
        if (b.querySelector(".q-txt") || !b.textContent) return;
        var s = document.createElement("span"); s.className = "q-txt"; s.textContent = b.textContent;
        b.textContent = ""; b.appendChild(s);
        if (s.textContent.length > 320) {
          b.setAttribute("data-long", "1"); b.setAttribute("role", "button"); b.setAttribute("tabindex", "0"); b.setAttribute("aria-expanded", "false");
        }
      });
      inner.querySelectorAll(".msg.user").forEach(function (u) {
        var ans = u.nextElementSibling;
        var isAns = ans && ans.classList.contains("msg") && !ans.classList.contains("user");
        if (isAns && !ans.classList.contains("live")) paintSources(ans, sourcesOf(ans.querySelector(".bubble")));
        if (isAns && !ans.classList.contains("live")) {
          var nx = ans.nextElementSibling;
          if (!nx || !nx.classList.contains("t-actions")) { nx = buildActions(); ans.after(nx); }
          if (ans.querySelector(".d-img")) nx.querySelectorAll("[data-rate]").forEach(function (b) { b.hidden = true; }); // jawaban gambar tidak dinilai
          syncRate(nx);
          var ab = ans.querySelector(".bubble");
          if (ab && !ab.hasAttribute("tabindex")) { ab.setAttribute("tabindex", "0"); ab.setAttribute("aria-expanded", "false"); }
        }
      });
      if (th.scrollHeight - th.clientHeight < 120) setBar(false);
    } finally { watch(); }
  }
  function toggleQ(e) {
    var b = e.target.closest ? e.target.closest(".msg.user .bubble[data-long]") : null; if (!b) return;
    var o = b.classList.toggle("q-open"); b.setAttribute("aria-expanded", String(o));
  }
  th.addEventListener("click", toggleQ);
  th.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { var b = e.target.closest ? e.target.closest(".bubble[data-long]") : null; if (b) { e.preventDefault(); toggleQ(e); } } });

  /* ---- ketuk balasan Dea: deretan ikon bergeser keluar; ketuk lagi untuk menutup ---- */
  function setActions(bar, open) {
    bar.classList.toggle("open", open);
    var b = bar.previousElementSibling && bar.previousElementSibling.querySelector(".bubble");
    if (b) b.setAttribute("aria-expanded", String(open));
    if (!open) closeMenus();
  }
  function toggleActions(e) {
    var b = e.target.closest && e.target.closest(".msg:not(.user) .bubble");
    if (!b || e.target.closest("a, button")) return false;
    var cite = e.target.closest("sup.cite"), box = cite && b.closest(".msg").querySelector(".d-src");
    if (box) {
      var btn = box.querySelector(".d-src-btn"), li = box.querySelector('li[data-n="' + cite.textContent + '"]');
      if (btn.getAttribute("aria-expanded") !== "true") btn.click();
      if (li) li.scrollIntoView({ block: "nearest", behavior: "smooth" });
      return false;
    }
    var bar = b.closest(".msg").nextElementSibling;
    if (!bar || !bar.classList.contains("t-actions")) return false;
    if (e.type === "click" && String(window.getSelection && window.getSelection())) return false; // sedang memilih teks
    var open = !bar.classList.contains("open");
    th.querySelectorAll(".t-actions.open").forEach(function (x) { setActions(x, false); });
    setActions(bar, open);
    if (open) setTimeout(function () { bar.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, 260);
    return true;
  }
  th.addEventListener("click", toggleActions);
  th.addEventListener("keydown", function (e) { if ((e.key === "Enter" || e.key === " ") && toggleActions(e)) e.preventDefault(); });

  /* ---- header ringkas di HP: sembunyi saat scroll turun, muncul lagi saat scroll naik ---- */
  var stageBar = document.querySelector("#studio .stage-bar");
  var narrowMq = window.matchMedia ? window.matchMedia("(max-width: 719px)") : { matches: false };
  var barHidden = false, lastY = 0, userAt = 0;
  function setBar(hide) {
    if (!stageBar || hide === barHidden) return;
    if (hide) { if (!stageBar.offsetHeight) return; stageBar.style.marginTop = -stageBar.offsetHeight + "px"; stageBar.classList.add("bar-off"); }
    else { stageBar.style.marginTop = ""; stageBar.classList.remove("bar-off"); }
    barHidden = hide;
  }
  function mark() { userAt = Date.now(); }
  ["touchstart", "touchmove", "wheel", "keydown"].forEach(function (ev) { th.addEventListener(ev, mark, { passive: true }); });
  th.addEventListener("scroll", function () {
    var y = th.scrollTop, dy = y - lastY; lastY = y;
    if (!narrowMq.matches) { setBar(false); return; }
    if (Date.now() - userAt > 1200) return; // hanya gerakan pengguna, bukan gulir otomatis saat jawaban mengalir
    if (th.scrollHeight - th.clientHeight < 120) { setBar(false); return; }
    if (y < 40 || dy < -6) setBar(false); else if (dy > 6 && y > 80) setBar(true);
  }, { passive: true });
  window.addEventListener("resize", function () { setBar(false); });
  document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("#history .open, #new-chat, #h-newchat, [data-open-home]")) setBar(false); }, true);

  /* ---- header thread ---- */
  function chat() {
    try { var s = JSON.parse(localStorage.getItem(KEY) || "null") || {}; return (s.chats || []).filter(function (c) { return c.id === s.activeId; })[0] || null; }
    catch (e) { return null; }
  }
  function threadText(md) {
    var out = [];
    th.querySelectorAll(".thread-inner > .msg").forEach(function (m) {
      var b = m.querySelector(".bubble"); if (!b) return;
      var u = m.classList.contains("user"), t = u ? b.textContent : (md ? rawOf(b) : plain(rawOf(b)));
      out.push(u ? (md ? "## " + t : "Kamu: " + t) : (md ? t : "Dea: " + t));
    });
    return out.join("\n\n") + "\n";
  }
  function lastAnswer() {
    var all = th.querySelectorAll(".thread-inner > .msg:not(.user):not(.live) .bubble");
    return all.length ? plain(rawOf(all[all.length - 1])) : "";
  }
  $("s-slide").addEventListener("click", function () {
    var all = th.querySelectorAll(".thread-inner > .t-actions");
    if (!all.length) { toast("Belum ada jawaban untuk dijadikan slide."); return; }
    var d = all[all.length - 1];
    openDeck(d.previousElementSibling, context(d).q);
  });
  $("s-share").addEventListener("click", function () {
    var t = lastAnswer(); if (!t) { toast("Belum ada jawaban untuk dibagikan."); return; }
    shareText(t);
  });
  $("s-new").addEventListener("click", function () { $("new-chat").click(); });
  $("s-more").addEventListener("click", function () {
    var who = document.querySelector("#studio .s-login [data-auth]").textContent.trim();
    $("s-acc").textContent = !who || who === T("Masuk") ? T("Masuk") : T("Akun: ") + who;
    var open = toggleMenu($("s-menu")); $("s-more").setAttribute("aria-expanded", String(open));
  });
  $("s-menu").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-act]"); if (!b) return;
    closeMenus();
    var act = b.getAttribute("data-act");
    if (act === "lang") { if (window.DeaI18n) window.DeaI18n.set(window.DeaI18n.other); return; }
    var proxy = { slide: "#s-slide", share: "#s-share", theme: "#theme-chat", account: "#studio .s-login [data-auth]" }[act];
    if (proxy) { document.querySelector(proxy).click(); return; }
    if (act === "download") {
      var c = chat(); if (!th.querySelector(".thread-inner > .msg")) { toast("Thread masih kosong."); return; }
      save("dea-thread.md", "# " + ((c && c.title) || "Obrolan Dea") + "\n\n" + threadText(true), "text/markdown");
    } else if (act === "delete") {
      if (!chat()) { toast("Tidak ada thread yang dihapus."); return; }
      if (!window.confirm(T("Hapus thread ini? Tidak bisa dibatalkan."))) return;
      var del = document.querySelector("#history .hist.on .icon-btn");
      if (del) del.click();
      var home = document.querySelector("[data-open-home]"); if (home) home.click();
      toast("Thread dihapus.");
    }
  });

  /* ---- kotak ketik & pintasan ---- */
  var ci = $("chat-input");
  if (ci) ci.addEventListener("input", function () { ci.style.height = "auto"; ci.style.height = Math.min(ci.scrollHeight, 140) + "px"; });
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === "i" || e.key === "I") && !$("studio").hidden) { e.preventDefault(); $("new-chat").click(); }
  });

  decorate();
})();
