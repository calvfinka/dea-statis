/* Minta draf artikel ke Dea (Worker), baca dan perbaiki, lalu simpan ke blog_posts sebagai DRAFT. Tidak pernah menerbitkan. */
(function (root) {
  var WORKER = "https://dme-ai.calvfinka.workers.dev/artikel-draft";
  var KATEGORI = ["teknologi", "opini", "tips", "review", "gaya-hidup", "hiburan", "wisata", "berita", "komunitas", "panduan-konser", "tips-gunung"];
  var CATATAN_AI = "<p><em>Catatan: ceritanya dari pengalamanku sendiri; drafnya dibantu AI, lalu aku baca dan edit sebelum terbit.</em></p>";

  /* Sama dengan keSlug di worker/artikel.js dan js/draf-artis.js. */
  function keSlug(s) {
    var t = String(s == null ? "" : s).normalize("NFKD").replace(/[^\x00-\x7f]/g, "").toLowerCase().replace(/[^0-9a-z]+/g, "-").replace(/^-+|-+$/g, "");
    if (t.length > 80) { t = t.slice(0, 80); var i = t.lastIndexOf("-"); if (i >= 20) t = t.slice(0, i); t = t.replace(/-+$/g, ""); }
    return t;
  }
  function hitungKata(html) { var t = String(html || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(); return t ? t.split(" ").length : 0; }
  function barisJadiDaftar(s) { return String(s || "").split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 12); }
  function tagJadiDaftar(s) {
    var out = [];
    String(s || "").split(",").forEach(function (x) { x = x.trim().replace(/[|<>"]/g, ""); if (x.length >= 2 && out.map(function (y) { return y.toLowerCase(); }).indexOf(x.toLowerCase()) < 0 && out.length < 8) out.push(x); });
    while (out.join("|").length > 300) out.pop();
    return out;
  }
  /* Isi yang akan disimpan: catatan AI hanya bila dicentang dan belum ada. */
  function rakitBody(body, catatanAi) {
    var b = String(body || "").trim();
    return catatanAi && b.indexOf("dibantu AI") < 0 ? b + "\n" + CATATAN_AI : b;
  }
  root.DrafArtikel = { keSlug: keSlug, hitungKata: hitungKata, barisJadiDaftar: barisJadiDaftar, tagJadiDaftar: tagJadiDaftar, rakitBody: rakitBody };
  if (typeof document === "undefined") return;

  var $ = function (i) { return document.getElementById(i); };
  var status = $("status");
  function say(t, warn) { status.textContent = t; status.className = warn ? "w" : ""; }
  function el(tag, text) { var e = document.createElement(tag); if (text) e.textContent = text; return e; }
  KATEGORI.forEach(function (k) { var o = el("option", k); o.value = k; $("kategori").append(o); });

  function pratinjau() {
    $("pratinjau").srcdoc = '<!doctype html><meta charset="utf-8"><base target="_blank"><style>body{font:15px/1.7 system-ui,sans-serif;padding:12px;max-width:640px;margin:auto}</style>' + $("body").value;
    $("kata").textContent = hitungKata($("body").value) + " kata";
  }
  $("body").addEventListener("input", pratinjau);
  $("metapilih").addEventListener("change", function () { if ($("metapilih").value) $("meta").value = $("metapilih").value; });
  $("slug").addEventListener("input", function () { $("slugcek").textContent = ""; });

  function tampilPeringatan(list) {
    var ul = $("warn"); ul.textContent = "";
    list.forEach(function (p) {
      var li = el("li"); li.append(el("b", p.pesan));
      (Array.isArray(p.detail) ? p.detail : []).forEach(function (d) { li.append(el("small", String(d))); });
      ul.append(li);
    });
  }

  $("f").addEventListener("submit", async function (ev) {
    ev.preventDefault();
    var go = $("go"); go.disabled = true; $("hasil").hidden = true; $("warn").textContent = "";
    try {
      if (!window.sb) throw new Error("Supabase gagal dimuat.");
      var session = (await sb.auth.getSession()).data.session;
      if (!session) throw new Error("Belum masuk. Buka panel admin, masuk, lalu kembali ke sini.");
      say("Dea sedang menulis, bisa sampai satu atau dua menit...");
      var res = await fetch(WORKER, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token },
        body: JSON.stringify({ topik: $("topik").value.trim(), judul: $("topik").value.trim(), cerita: $("cerita").value, fakta_wajib: barisJadiDaftar($("fakta").value), kategori: $("kategori").value,
          gaya: $("gaya").value, kata_min: +$("kmin").value, kata_max: +$("kmax").value, riset: $("riset").checked }) });
      var j = await res.json();
      if (!res.ok) throw new Error(j.message || ("HTTP " + res.status));
      var d = j.draft;
      $("judul").value = d.judul; $("slug").value = d.slug; $("tags").value = d.tags.join(", "); $("body").value = d.body;
      $("metapilih").textContent = "";
      d.meta.forEach(function (m) { var o = el("option", m); o.value = m; $("metapilih").append(o); });
      $("meta").value = d.meta[0] || "";
      $("slugcek").textContent = j.slug_cek === "sudah_ada" ? "Slug ini sudah dipakai artikel terbit." : j.slug_cek === "bebas" ? "Slug belum dipakai artikel terbit." : "";
      tampilPeringatan(j.peringatan || []);
      say(j.kata + " kata. " + (j.peringatan.length ? j.peringatan.length + " hal perlu dicek di bawah." : "Tidak ada peringatan.") + " Baca semuanya sebelum disimpan.", j.peringatan.length > 0);
      $("hasil").hidden = false; pratinjau();
    } catch (e) { say(e.message || String(e), true); }
    go.disabled = false;
  });

  $("simpan").addEventListener("click", async function () {
    var btn = $("simpan"); btn.disabled = true;
    try {
      var slug = keSlug($("slug").value), judul = $("judul").value.trim();
      if (!slug || judul.length < 3) throw new Error("Judul dan slug wajib diisi.");
      var ada = await sb.from("blog_posts").select("id").eq("slug", slug).limit(1);
      if (ada.error) throw ada.error;
      if (ada.data && ada.data.length) throw new Error("Slug \"" + slug + "\" sudah dipakai (termasuk draf). Ganti slug dulu.");
      var meta = $("meta").value.trim();
      var r = await sb.from("blog_posts").insert({ title: judul, slug: slug, category: $("kategori").value, body: rakitBody($("body").value, $("catatanai").checked), is_html: true, status: "draft", tags: tagJadiDaftar($("tags").value) });
      if (r.error) throw r.error;
      say("Tersimpan sebagai draft. Buka editor blog untuk membaca ulang dan menerbitkan." + (meta ? " Meta description belum punya kolom di blog_posts; salin manual: " + meta : ""));
    } catch (e) { say(e.message || String(e), true); }
    btn.disabled = false;
  });
})(typeof window !== "undefined" ? window : globalThis);
