/* "Yang Dea inget soal kamu": lihat dan hapus ingatan sendiri (panel akun). RLS membatasi ke baris milik akun yang login.
   Terpisah dari "Catat obrolan saya" (chatlog.js). mode_aman dan ingatan_mati tidak ditampilkan dan tidak ikut terhapus. */
(function () {
  var box = document.getElementById("ingat-set");
  var A = window.DeaAuth;
  if (!box || !A || !A.ingatan) return;
  var EN = !!(window.DeaI18n && window.DeaI18n.lang === "en");
  var L = function (id, en) { return EN ? en : id; };
  var LABEL = {
    nama_panggilan: L("Dipanggil", "Called"), kota: L("Kota", "City"), kampus: L("Kampus", "Campus"), jurusan: L("Jurusan", "Major"),
    semester: L("Semester", "Semester"), proyek: L("Lagi ngerjain", "Working on"), lagu: L("Selera lagu", "Music"), suka: L("Suka", "Likes"),
    tidak_suka: L("Kurang suka", "Dislikes"), kebiasaan: L("Kebiasaan", "Habits"), rencana: L("Rencana", "Plans"),
    gaya_ngobrol: L("Gaya ngobrol", "Chat style"), topik_sering: L("Sering diobrolin", "Often talks about"), terakhir_chat: L("Terakhir ngobrol", "Last chat")
  };
  var ISI = { to_the_point: L("langsung ke intinya", "straight to the point"), cari_teman: L("cari teman", "finding friends"), cafe_makan: L("tempat makan", "places to eat"), pencarian: L("cari info", "looking things up") };
  var open = document.getElementById("ingat-open"), body = document.getElementById("ingat-body");
  var putaran = 0;

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  function tombol(cls, text, fn) { var b = el("button", cls, text); b.type = "button"; b.addEventListener("click", fn); return b; }
  function tutup() { putaran++; body.hidden = true; body.textContent = ""; open.setAttribute("aria-expanded", "false"); }

  function muat(pesan) {
    var ini = ++putaran;
    body.hidden = false;
    open.setAttribute("aria-expanded", "true");
    body.textContent = L("Sebentar ya…", "One sec…");
    A.ingatan.list().then(function (r) { if (ini === putaran) gambar(r, pesan); });
  }

  function gambar(r, pesan) {
    body.textContent = "";
    if (pesan) { var p = el("p", "fine", pesan); p.setAttribute("role", "status"); body.appendChild(p); }
    if (r.error) {
      body.appendChild(el("p", "fine", L("Lagi nggak bisa dibuka.", "Couldn't open this right now.")));
      body.appendChild(tombol("btn btn-ghost wide-btn", L("Coba lagi", "Try again"), function () { muat(); }));
      return;
    }
    var mati = r.rows.some(function (x) { return x.memory_key === "ingatan_mati"; });
    var isi = r.rows.filter(function (x) { return LABEL[x.memory_key]; });
    if (mati) body.appendChild(el("p", "fine", L("Dea lagi diminta nggak nginget. Ketik \"nyalakan ingatan\" di obrolan kalau mau diaktifkan lagi.", "Memory is off. Type \"nyalakan ingatan\" in a chat to turn it back on.")));
    if (!isi.length) { body.appendChild(el("p", "fine", L("Dea belum tahu apa-apa soal kamu.", "Dea doesn't know anything about you yet."))); return; }
    var ul = el("ul", "ingat-list");
    isi.forEach(function (x) {
      var li = el("li"), teks = el("span");
      var nilai = String(x.memory_value).split(x.memory_key === "topik_sering" ? "," : ";").map(function (v) { v = v.trim(); return ISI[v] || v; }).join(", ");
      teks.appendChild(el("b", "", LABEL[x.memory_key]));
      teks.appendChild(el("span", "", nilai));
      li.appendChild(teks);
      var h = tombol("btn btn-ghost", L("Hapus", "Delete"), function () { hapus([x.memory_key]); });
      h.setAttribute("aria-label", L("Hapus ", "Delete ") + LABEL[x.memory_key]);
      li.appendChild(h);
      ul.appendChild(li);
    });
    body.appendChild(ul);
    var semua = tombol("btn btn-ghost wide-btn", L("Hapus semua", "Delete all"), function () {
      var tanya = el("div");
      tanya.appendChild(el("p", "fine", L("Yakin? Nggak bisa dibalikin. Riwayat obrolan, nama akun, dan pengaturan keamanan tetap ada.", "Sure? This can't be undone. Chat history, account name, and safety settings stay.")));
      var baris = el("div", "login-row");
      baris.appendChild(tombol("btn btn-ghost", L("Batal", "Cancel"), function () { muat(); }));
      baris.appendChild(tombol("btn btn-ink", L("Ya, hapus", "Yes, delete"), function () { hapus(null); }));
      tanya.appendChild(baris);
      semua.replaceWith(tanya);
    });
    body.appendChild(semua);
  }

  function hapus(keys) {
    var ini = ++putaran;
    body.textContent = L("Lagi dihapus…", "Deleting…");
    A.ingatan.hapus(keys).then(function (r) {
      if (ini !== putaran) return;
      if (r.error) return muat(L("Belum kehapus. Coba lagi ya.", "Not deleted. Please try again."));
      if (!keys && window.DeaKenal) window.DeaKenal.lupa(); // nama tamu yang tersimpan di perangkat ini
      muat(keys ? L("Sudah dihapus.", "Deleted.") : L("Sudah dihapus. Buka obrolan baru biar Dea mulai dari nol.", "Deleted. Start a new chat so Dea begins fresh."));
    });
  }

  open.addEventListener("click", function () { if (body.hidden) muat(); else tutup(); });
  if (EN) { open.textContent = "What Dea remembers about you"; }
  A.onChange(function (event) { if (event !== "TOKEN_REFRESHED") tutup(); }); // ganti akun: daftar lama tidak boleh tertinggal
})();
