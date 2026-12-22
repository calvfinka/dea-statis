/* Jalankan: node tests/train-import.test.cjs. Logika murni impor chat Pelatihan (js/train-import.js). Tanpa dependensi. */
const assert = require("assert");
// js/train-import.js skrip browser; package.json akar "type": "module", jadi dimuat manual.
const m = { exports: {} };
new Function("module", require("fs").readFileSync(__dirname + "/../js/train-import.js", "utf8"))(m);
const T = m.exports;
let n = 0;
const t = (name, fn) => { try { fn(); n++; console.log("ok  " + name); } catch (e) { console.error("GAGAL " + name + "\n  " + e.message); process.exitCode = 1; } };

const ANDROID = [
  "12/31/23, 10:15 PM - Messages and calls are end-to-end encrypted. No one outside of this chat can read them.",
  "12/31/23, 10:15 PM - Kalfin Agus: Halo, rekomendasi gunung buat pemula dong. Hubungi aku di 0812-3456-7890 atau kalfin@mail.com",
  "12/31/23, 10:16 PM - Meta AI: Untuk pemula, coba Gunung Andong atau Prau.",
  "Jalurnya landai, sekitar 3 jam. Info: https://contoh.com/andong?x=1",
  "Bawa jaket ya, Kalfin.",
  "12/31/23, 10:17 PM - Kalfin Agus: <Media omitted>",
  "12/31/23, 10:18 PM - Kalfin Agus: Oke makasih",
  "12/31/23, 10:18 PM - Kalfin Agus: terus tiketnya berapa?",
  "12/31/23, 10:19 PM - Meta AI: Harga tiket biasanya di bawah Rp 50.000 per orang, cek loket resmi dulu ya.",
].join("\n");

t("baca: format Android, pesan multi-baris, sistem dan media dibuang, AI terdeteksi", () => {
  const p = T.baca(ANDROID);
  assert.strictEqual(p.format, "whatsapp");
  assert.strictEqual(p.ai, "Meta AI");
  assert.strictEqual(p.entries.length, 6);
  assert.ok(p.entries[1].text.includes("Bawa jaket ya, Kalfin."));
  assert.deepStrictEqual(p.senders.map(s => s.name).sort(), ["Kalfin Agus", "Meta AI"]);
});
t("baca: format iOS dengan kurung siku dan spasi sempit sebelum PM", () => {
  const p = T.baca("[31/12/23 22.15.10] Budi: tanya dong\n[31/12/23 22.15.40] Meta AI: jawaban lengkap di sini ya");
  assert.strictEqual(p.entries.length, 2);
  assert.strictEqual(p.ai, "Meta AI");
  const q = T.baca("\u200e[12/31/23, 10:15:10\u202fPM] Budi: hai\n[12/31/23, 10:15:40\u202fPM] Meta AI: halo juga");
  assert.strictEqual(q.entries.length, 2);
});
t("baca: pesan biasa yang memuat kata 'left' tidak dianggap sistem", () => {
  const p = T.baca("12/31/23, 10:15 PM - Budi: I left my bag at the hut\n12/31/23, 10:16 PM - Meta AI: Semoga ketemu ya, coba hubungi basecamp.");
  assert.strictEqual(p.entries.length, 2);
});
t("baca: tanpa cap waktu -> format label Saya / Meta AI", () => {
  const p = T.baca("Saya: apa kabar?\nMeta AI: baik, ada yang bisa dibantu hari ini?\nSaya: cuaca?\nMeta AI: cek BMKG ya.");
  assert.strictEqual(p.format, "label");
  assert.strictEqual(p.entries.length, 4);
  assert.strictEqual(p.ai, "Meta AI");
});
t("bersihkan: tautan, email, telepon, angka panjang, nama, @mention", () => {
  const r = T.bersihkan("Halo Kalfin! Telp +62 812-3456-7890, 081234567890, mail a.b@x.co.id, https://x.com/a?b=1 www.y.com/z NIK 3374010101010001 @budi_77", ["Kalfin"]);
  assert.strictEqual(r.text, "Halo [nama]! Telp [telepon], [telepon], mail [email], [tautan] [tautan] NIK [angka] [nama]");
  assert.deepStrictEqual(r.c, { tautan: 2, email: 1, telepon: 2, angka: 1, nama: 2 });
});
t("bersihkan: nama hanya kata utuh dan tak peka huruf besar; harga Rp tidak ikut", () => {
  const r = T.bersihkan("kalfinawati pergi, KALFIN ikut. Tiket Rp 50.000 dan 3 jam", ["Kalfin"]);
  assert.strictEqual(r.text, "kalfinawati pergi, [nama] ikut. Tiket Rp 50.000 dan 3 jam");
});
t("daftarNama: pecah koma dan bagian nama, buang yang < 3 huruf, tanpa dobel", () => {
  assert.deepStrictEqual(T.daftarNama("Kalfin Agus, Di, kalfin"), ["Kalfin Agus", "Kalfin", "Agus"]);
  assert.strictEqual(T.nameDefault([{ name: "Kalfin Agus" }, { name: "Meta AI" }], "Meta AI"), "Kalfin Agus");
});
t("susun: pasangan benar, pesan beruntun digabung, data pribadi hilang dari hasil", () => {
  const p = T.baca(ANDROID), names = T.daftarNama(T.nameDefault(p.senders, p.ai));
  const r = T.susun(p, { names });
  assert.strictEqual(r.pairs.length, 2);
  assert.strictEqual(r.pairs[0].p, "Halo, rekomendasi gunung buat pemula dong. Hubungi aku di [telepon] atau [email]");
  assert.ok(r.pairs[0].a.includes("[tautan]") && r.pairs[0].a.includes("Bawa jaket ya, [nama]."));
  assert.strictEqual(r.pairs[1].p, "Oke makasih\nterus tiketnya berapa?");
  const all = JSON.stringify(r.pairs);
  assert.ok(!/0812|kalfin@|contoh\.com|Kalfin/i.test(all));
});
t("susun: jawaban pendek, dobel, kebanyakan, dan batas maks dihitung", () => {
  const e = [];
  for (let i = 0; i < 5; i++) { e.push({ sender: "U", text: "pertanyaan nomor " + i }); e.push({ sender: "Meta AI", text: "jawaban panjang yang cukup untuk nomor " + i }); }
  e.push({ sender: "U", text: "pendek?" }); e.push({ sender: "Meta AI", text: "ya" });
  e.push({ sender: "U", text: "x".repeat(4001) }); e.push({ sender: "Meta AI", text: "jawaban panjang yang cukup" });
  e.push({ sender: "U", text: "pertanyaan nomor 0" }); e.push({ sender: "Meta AI", text: "jawaban panjang yang cukup untuk nomor 0" });
  const r = T.susun({ entries: e, ai: "Meta AI" }, { maks: 3 });
  assert.strictEqual(r.pairs.length, 3);
  assert.strictEqual(r.stat.pendek, 1);
  assert.strictEqual(r.stat.panjang, 1);
  assert.strictEqual(r.stat.dobel, 1);
  assert.strictEqual(r.stat.terpotongMaks, 2);
});
t("susun: AI yang bicara duluan tanpa pertanyaan tidak jadi pasangan; tanpa AI tidak ada pasangan", () => {
  const e = [{ sender: "Meta AI", text: "selamat datang di layanan kami hari ini" }, { sender: "U", text: "halo" }, { sender: "Meta AI", text: "halo juga, ada yang bisa dibantu?" }];
  assert.strictEqual(T.susun({ entries: e, ai: "Meta AI" }).pairs.length, 1);
  assert.strictEqual(T.susun({ entries: e, ai: "" }).pairs.length, 0);
});
t("susun: pertanyaan yang tinggal tautan saja dibuang", () => {
  const e = [{ sender: "U", text: "https://x.com/a" }, { sender: "Meta AI", text: "itu tautan ke sebuah situs, saya tidak bisa membukanya" }];
  const r = T.susun({ entries: e, ai: "Meta AI" });
  assert.strictEqual(r.pairs.length, 0); assert.strictEqual(r.stat.tanyaKosong, 1);
});
t("kinerja: file ~5 MB terbaca dan dipasangkan cepat", () => {
  const lines = [];
  for (let i = 0; i < 14000; i++) {
    lines.push("12/31/23, 10:15 PM - Kalfin Agus: pertanyaan nomor " + i + " tentang jalur pendakian dan perlengkapan yang perlu dibawa");
    lines.push("12/31/23, 10:16 PM - Meta AI: jawaban nomor " + i + " yang cukup panjang berisi saran perlengkapan, jalur, dan waktu terbaik untuk mendaki gunung itu.");
  }
  const raw = lines.join("\n"); assert.ok(raw.length > 3.5e6);
  const t0 = Date.now(), p = T.baca(raw), r = T.susun(p, { names: ["Kalfin"], maks: 1000 });
  assert.strictEqual(p.entries.length, 28000); assert.strictEqual(r.pairs.length, 1000);
  assert.ok(Date.now() - t0 < 5000, "terlalu lambat: " + (Date.now() - t0) + " md");
});

t("baca: tanggal ISO dan nama bulan Indonesia dikenali (WhatsApp variasi)", () => {
  const a = T.baca("2023-12-31 22:15 - Budi: tanya dong\n2023-12-31 22:16 - Meta AI: jawaban lengkap di sini ya");
  assert.strictEqual(a.format, "whatsapp"); assert.strictEqual(a.entries.length, 2);
  const b = T.baca("31 Des 2023 22.15 - Budi: tanya dong\n31 Des 2023 22.16 - Meta AI: jawaban lengkap di sini ya");
  assert.strictEqual(b.format, "whatsapp"); assert.strictEqual(b.entries.length, 2);
});
t("baca: label Anda / Meta AI dikenali", () => {
  const p = T.baca("Anda: apa kabar?\nMeta AI: baik, ada yang bisa dibantu?\nAnda: cuaca?\nMeta AI: cek BMKG ya.");
  assert.strictEqual(p.entries.length, 4); assert.strictEqual(p.ai, "Meta AI");
});
t("baca: label bebas yang berulang (Nama: pesan) dikenali, AI = Meta AI", () => {
  const p = T.baca("Rina: gunung apa yang bagus?\nMeta AI: coba Andong, landai dan indah.\nRina: tiketnya?\nMeta AI: sekitar 20 ribu rupiah per orang.");
  assert.strictEqual(p.entries.length, 4); assert.strictEqual(p.ai, "Meta AI");
});
t("baca: teks tanpa pola apa pun -> tidak ada 2 pengirim (ditolak jadi 'format tidak dikenali' di antarmuka)", () => {
  const p = T.baca("ini hanya satu paragraf panjang tanpa pola apa pun.\nbaris kedua saja.");
  assert.ok(p.entries.length < 2 || p.senders.length < 2);
});
t("galat: pesan Indonesia sopan, ada solusi, tanpa istilah teknis", () => {
  assert.strictEqual(T.galat("format").judul, "Format chat tidak dikenali");
  assert.ok(T.galat("format").contoh);
  assert.ok(/WhatsApp \(\.txt\) atau Meta AI \(\.txt\) atau salin-tempel/.test(T.galat("format").isi));
  assert.strictEqual(T.galat("besar", { ukuran: 16.5 * 1048576 }).isi, "File terlalu besar (16,50 MB). Maksimal 15 MB. Coba bagi jadi 2 file.");
  assert.strictEqual(T.galat("nol").isi, "Tidak ada pasangan tanya-jawab yang ditemukan. Pastikan chat ada tanya + jawab, bukan 1 pesan saja.");
  assert.strictEqual(T.galat("kirim", { ok: 50, total: 200 }).isi, "Gagal menyimpan (50 dari 200 berhasil). Coba lagi, yang sudah masuk tidak akan ke-double.");
  ["format", "besar", "nol", "kirim", "belumPasang", "izin", "koneksi", "gagalBaca", "kosong"].forEach(k => assert.ok(!/RPC|parsing|timeout|PGRST|exception/i.test(T.galat(k, { ok: 1, total: 2 }).isi), k));
});
t("jenisKirim: galat Supabase dipetakan ke pesan awam", () => {
  assert.strictEqual(T.jenisKirim({ message: "Could not find the function public.admin_ai_import", code: "PGRST202" }), "belumPasang");
  assert.strictEqual(T.jenisKirim({ message: "permission denied", code: "42501" }), "izin");
  assert.strictEqual(T.jenisKirim({ message: "Failed to fetch" }), "koneksi");
  assert.strictEqual(T.jenisKirim({ message: "xyz" }), "kirim");
});
t("awal: 5 baris pertama, data pribadi disamarkan, baris kosong dilewati", () => {
  const a = T.awal("\n\nhalo 081234567890\nmail a@b.co\n3\n4\n5\n6\n7", 5);
  assert.strictEqual(a.length, 5); assert.strictEqual(a[0], "halo [telepon]"); assert.strictEqual(a[1], "mail [email]");
});

t("bersihkan: nomor berformat 081-157-157-157 tersamarkan utuh, nomor biasa tetap benar", () => {
  assert.strictEqual(T.bersihkan("WA 081-157-157-157 ya").text, "WA [telepon] ya");
  assert.strictEqual(T.bersihkan("0812-3456-7890 dan +62 812 3456 7890 dan 081234567890").text, "[telepon] dan [telepon] dan [telepon]");
  assert.strictEqual(T.bersihkan("Telepon: 157").text, "Telepon: 157");
});
t("nilai: jawaban biasa tentang gunung = layak", () => {
  const r = T.nilai("Gunung apa buat pemula?", "Coba Gunung Andong atau Prau. Jalurnya landai, sekitar 3 jam sampai puncak, dan pemandangannya bagus saat pagi.");
  assert.strictEqual(r.s, "layak"); assert.deepStrictEqual(r.alasan, []);
});
t("nilai: topik hukum/uang, janji persentase, dan harga -> perlu dicek dengan alasan", () => {
  const r = T.nilai("restrukturisasi pinjol", "Dasar hukumnya POJK 10/2022. Pakai format ini biar peluang ACC 60-70%. Biaya sekitar Rp 50.000.");
  assert.strictEqual(r.s, "cek");
  ["Menyentuh topik hukum", "Berisi janji atau angka peluang", "Berisi harga yang bisa usang"].forEach(a => assert.ok(r.alasan.includes(a), a));
});
t("nilai: terlalu pendek atau penuh penanda samar -> tolak", () => {
  assert.strictEqual(T.nilai("x", "ya oke").s, "tolak");
  assert.strictEqual(T.nilai("x", "Hubungi [telepon] atau [email] atau [tautan] atau [akun] sekarang juga").s, "tolak");
  assert.strictEqual(T.nilai("x", "Kirim ke [email] dan lihat [tautan] untuk info lengkapnya ya, terima kasih banyak.").s, "cek");
});
t("nilai: format isian surat [..] banyak -> perlu dicek; penolakan maaf -> perlu dicek", () => {
  assert.strictEqual(T.nilai("surat", "Nama: [Nama KTP]\nNo: [NIK]\nAlamat: [Alamat lengkap]\nTujuan: [Nama Instansi]\nSalam hangat dan terima kasih.").s, "cek");
  assert.ok(T.nilai("x", "Maaf, saya tidak bisa membantu dengan permintaan itu saat ini ya.").alasan.includes("Jawaban berupa penolakan atau permintaan maaf"));
});
t("susun: pasangan dengan jawaban penuh penanda samar disaring otomatis; status layak/cek dihitung", () => {
  const e = [
    { sender: "U", text: "gunung pemula apa?" }, { sender: "Meta AI", text: "Coba Gunung Andong atau Prau, jalurnya landai dan cocok untuk pemula." },
    { sender: "U", text: "kontak basecamp?" }, { sender: "Meta AI", text: "Hubungi 081234567890, a@b.com, https://x.com/a, https://y.com/b sekarang juga." },
    { sender: "U", text: "pinjol macet bagaimana?" }, { sender: "Meta AI", text: "Ajukan restrukturisasi ke penyedia pinjol dan sertakan bukti kesulitanmu ya." }
  ];
  const r = T.susun({ entries: e, ai: "Meta AI" });
  assert.strictEqual(r.pairs.length, 2); assert.strictEqual(r.stat.otoTolak, 1);
  assert.strictEqual(r.stat.layak, 1); assert.strictEqual(r.stat.cek, 1);
  assert.deepStrictEqual(r.pairs.map(x => x.n), ["layak", "cek"]);
});

t("polos: markdown ala Meta AI dibuang, isi tetap utuh", () => {
  const r = T.polos("### 1. Aturan Utama:\n*POJK Nomor 10/2022 tentang LPBBTI*\n\n> \"Saya mengajukan\"\n- *Telepon: 157*\n---\nPakai `kontrak` ya, **penting** sekali.");
  assert.strictEqual(r, "1. Aturan Utama:\nPOJK Nomor 10/2022 tentang LPBBTI\n\n\"Saya mengajukan\"\n- Telepon: 157\n\nPakai kontrak ya, penting sekali.");
  assert.strictEqual(T.polos("hitung 5*3 dan 4*2 ya"), "hitung 5*3 dan 4*2 ya");
  assert.strictEqual(T.polos("file_name_ok dan snake_case"), "file_name_ok dan snake_case");
});
t("susun: hasil impor tanpa simbol markdown", () => {
  const e = [{ sender: "U", text: "gunung pemula?" }, { sender: "Meta AI", text: "### Saran\n*Gunung Andong* cocok untuk pemula, jalurnya landai dan pendek." }];
  const r = T.susun({ entries: e, ai: "Meta AI" });
  assert.strictEqual(r.pairs[0].a, "Saran\nGunung Andong cocok untuk pemula, jalurnya landai dan pendek.");
});

/* ---- v2: anti-dobel, saringan, prioritas relevan, batas "semua" ---- */
const mk = (n, f) => { const e = []; for (let i = 0; i < n; i++) { const x = f(i); e.push({ sender: "U", text: x[0] }); e.push({ sender: "Meta AI", text: x[1] }); } return e; };
t("kunci: sama walau beda huruf besar, spasi, tanda baca, emoji, dan penanda [nama]", () => {
  assert.strictEqual(T.kunci("Gunung apa buat pemula?", "Coba Andong, landai [nama]!"), T.kunci("gunung  apa buat pemula", "coba andong landai 😀"));
  assert.notStrictEqual(T.kunci("a b c", "jawaban satu"), T.kunci("a b c", "jawaban dua"));
});
t("susun: dobel dikenali walau nama samaran berbeda atau format markdown berbeda", () => {
  const e = [
    { sender: "U", text: "Kalfin tanya gunung pemula apa?" }, { sender: "Meta AI", text: "Coba **Gunung Andong**, jalurnya landai dan pendek." },
    { sender: "U", text: "kalfin tanya gunung pemula apa" }, { sender: "Meta AI", text: "Coba Gunung Andong, jalurnya landai dan pendek" }
  ];
  const r = T.susun({ entries: e, ai: "Meta AI" }, { names: ["Kalfin"] });
  assert.strictEqual(r.pairs.length, 1); assert.strictEqual(r.stat.dobel, 1);
});
t("susun: maks 0 = semua (tanpa batas 1000)", () => {
  const e = mk(1500, i => ["pertanyaan unik nomor " + i + " tentang jalur", "jawaban unik nomor " + i + " dengan saran lengkap untuk pendaki"]);
  assert.strictEqual(T.susun({ entries: e, ai: "Meta AI" }, { maks: 0 }).pairs.length, 1500);
  assert.strictEqual(T.susun({ entries: e, ai: "Meta AI" }, { maks: 1000 }).pairs.length, 1000);
});
t("susun: prioritas relevan memilih yang berisi, terbaru memilih ekor, urut memilih awal; urutan hasil tetap kronologis", () => {
  const e = mk(6, i => i < 3 ? ["ok", "siap bro lanjut ya"] .map((x, j) => j ? x + " nomor " + i + " saja" : x + " " + i) : ["pertanyaan lengkap nomor " + i + " soal jalur", "jawaban panjang nomor " + i + " " + "saran perlengkapan dan jalur yang lengkap. ".repeat(6)]);
  const rel = T.susun({ entries: e, ai: "Meta AI" }, { maks: 3, prioritas: "relevan" });
  assert.deepStrictEqual(rel.pairs.map(x => /lengkap nomor/.test(x.p)), [true, true, true]);
  const baru = T.susun({ entries: e, ai: "Meta AI" }, { maks: 2, prioritas: "terbaru" });
  assert.ok(/nomor 4/.test(baru.pairs[0].p) && /nomor 5/.test(baru.pairs[1].p));
  const urut = T.susun({ entries: e, ai: "Meta AI" }, { maks: 2, prioritas: "urut" });
  assert.ok(/^ok 0/.test(urut.pairs[0].p));
  assert.strictEqual(rel.stat.terpotongMaks, 3);
});
t("susun: saringan ketat hanya Layak dan jawaban >= 40 huruf; longgar menerima jawaban pendek", () => {
  const e = [
    { sender: "U", text: "pinjol macet bagaimana?" }, { sender: "Meta AI", text: "Ajukan restrukturisasi ke penyedia pinjol dan sertakan bukti kesulitanmu ya." },
    { sender: "U", text: "gunung pemula apa?" }, { sender: "Meta AI", text: "Coba Gunung Andong atau Prau, jalurnya landai dan cocok untuk pemula." },
    { sender: "U", text: "jam berapa buka?" }, { sender: "Meta AI", text: "Jam 8 pagi, ya kak." }
  ];
  const ketat = T.susun({ entries: e, ai: "Meta AI" }, { saring: "ketat" });
  assert.deepStrictEqual(ketat.pairs.map(x => x.n), ["layak"]); assert.strictEqual(ketat.stat.ketat, 1);
  assert.strictEqual(T.susun({ entries: e, ai: "Meta AI" }, { saring: "longgar" }).pairs.length, 3);
  assert.strictEqual(T.susun({ entries: e, ai: "Meta AI" }, { saring: "seimbang" }).pairs.length, 2);
});
console.log(n + " tes lulus");
