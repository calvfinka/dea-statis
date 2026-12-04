/* Pedoman per DOMAIN untuk Dea (mode ngobrol): sains, teknologi, kesehatan, politik, hiburan.
   Murni dan deterministik (tanpa jaringan, tanpa panggilan model tambahan, jadi tidak menambah pemakaian kuota).
   Satu pintu: domainPlan(history) -> { domain, hint, temp, freshNet } (domain null = tidak berlaku).
   - hint     : blok pedoman pendek yang ditempel mind.js SETELAH persona; persona dan catatan keamanan tetap menang.
   - temp     : batas atas suhu model untuk domain itu (faktual = lebih rendah). null = tidak mengubah.
   - freshNet : true bila pertanyaannya cepat basi, jadi worker.js (needsInternet) sebaiknya mencari di internet.
   Tidak mengimpor mind.js (hindari impor melingkar); fold() kecil di bawah sengaja disalin. */

const fold = (v) => {
  let t = String(v == null ? '' : v).toLowerCase();
  try { t = t.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (e) {}
  return ' ' + t.replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
};

/* Kata kunci per domain (dicocokkan pada teks yang sudah di-fold). Skor = jumlah kata kunci berbeda yang cocok. */
const WORDS = {
  medis: /\b(demam|batuk|pilek|flu|nyeri|sakit (?:kepala|perut|dada|gigi|tenggorokan|punggung|maag)|pusing|mual|muntah|diare|sembelit|ruam|gatal|alergi|asma|sesak|maag|asam lambung|migrain|hipertensi|tensi|darah tinggi|diabetes|gula darah|kolesterol|jantung|stroke|kanker|tumor|infeksi|virus|bakteri|vaksin|imunisasi|antibiotik|obat|dosis|resep|apotek|dokter|puskesmas|rumah sakit|gejala|diagnosa|diagnosis|penyakit|terapi|operasi|hamil|kehamilan|menstruasi|haid|paracetamol|parasetamol|ibuprofen|amoksisilin|mg|mcg|tablet|kapsul|vitamin|suplemen|gizi|kolesterol|insomnia|cedera|keseleo|luka|p3k)\b/g,
  politik: /\b(politik|pemerintah|presiden|wakil presiden|wapres|menteri|gubernur|bupati|walikota|dpr|dpd|mpr|partai|koalisi|oposisi|pemilu|pilkada|pilpres|capres|cawapres|kampanye|reshuffle|kabinet|ruu|perppu|undang undang|kebijakan|demo|demonstrasi|mahkamah|korupsi|kpk|apbn|subsidi|pajak|otonomi|demokrasi|otoriter|komunis|liberal|konservatif|sosialis|ideologi|parlemen|senat|sanksi|diplomasi|perang|konflik|palestina|ukraina|nato|pbb)\b/g,
  sains: /\b(fisika|kimia|biologi|astronomi|geologi|ilmu|sains|ilmiah|teori|hipotesis|eksperimen|atom|molekul|elektron|proton|energi|gravitasi|relativitas|kuantum|cahaya|gelombang|radiasi|evolusi|dna|gen|sel|ekosistem|fotosintesis|planet|bintang|galaksi|lubang hitam|big bang|iklim|pemanasan global|gempa|vulkanologi|reaksi|asam|basa|rumus|hukum newton|termodinamika|entropi|matematika|statistika|probabilitas|kalkulus|persamaan|langit|pelangi|petir|oksigen|karbon|magnet|listrik|atmosfer|tata surya|bumi|matahari|fosil|dinosaurus|unsur|zat)\b/g,
  teknologi: /\b(teknologi|aplikasi|software|hardware|coding|kode|program|pemrograman|javascript|python|java|html|css|api|database|server|cloud|jaringan|wifi|internet|hp|smartphone|android|ios|iphone|samsung|laptop|prosesor|cpu|gpu|ram|chip|baterai|kamera|gadget|ai|chatgpt|gemini|llm|machine learning|robot|drone|blockchain|crypto|kripto|bitcoin|keamanan siber|hacker|vpn|update|versi|spesifikasi|spek)\b/g,
  hiburan: /\b(film|movie|bioskop|series|serial|drakor|drama|anime|manga|kartun|lagu|musik|album|penyanyi|band|artis|aktor|aktris|selebriti|konser|festival musik|youtube|youtuber|tiktok|streamer|netflix|disney|spotify|game|gamer|esports|gaming|podcast|komedi|stand up|novel|webtoon|k pop|kpop|idol|box office|oscar|grammy|nominasi|rilis|tayang|trailer)\b/g
};
const ORDER = ['medis', 'politik', 'sains', 'teknologi', 'hiburan']; // urutan menang bila skor sama

const HINT = {
  sains: 'DOMAIN SAINS: jelaskan bertahap dari konsep dasar ke detail, pakai satu analogi sehari-hari, dan bedakan fakta yang mapan dari teori atau hipotesis. Jangan mengarang angka, rumus, atau nama peneliti; kalau tidak yakin, bilang bagian mana yang tidak yakin.',
  teknologi: 'DOMAIN TEKNOLOGI: jawab praktis dan spesifik (langkah atau potongan kode singkat) dan sebut versi atau asumsi yang dipakai. Spesifikasi, harga, dan rilis cepat basi, jadi utamakan hasil pencarian bila ada; jangan mengarang spek atau nama fitur.',
  medis: 'DOMAIN KESEHATAN: susun jawaban: (1) penjelasan umum singkat yang mudah dipahami, (2) tanda bahaya yang berarti harus segera ke dokter atau IGD, (3) langkah aman yang bisa dilakukan di rumah. Tanpa diagnosis pasti dan tanpa angka dosis; untuk obat, sebut fungsi atau golongan umumnya lalu arahkan membaca aturan pakai atau bertanya ke apoteker atau dokter. Jangan menakut-nakuti dan jangan meremehkan keluhannya. Untuk gejala berat (nyeri dada, sesak berat, lemah mendadak di satu sisi tubuh, pingsan, perdarahan hebat) arahkan langsung ke IGD terdekat.',
  politik: 'DOMAIN POLITIK: pisahkan fakta (apa yang terjadi, siapa menjabat, isi aturan) dari opini. Untuk isu yang diperdebatkan, paparkan sudut pandang utamanya secara adil; jangan memihak partai atau tokoh dan jangan memberi pendapat pribadi soal siapa yang benar. Tetap tegas pada fakta yang jelas dan jangan membenarkan hoaks. Jabatan, hasil pemilu, dan kebijakan terbaru: pakai hasil pencarian dan sebut sumbernya; kalau tidak ada, bilang belum bisa memastikan. Jangan meledek tokoh, partai, atau pendukungnya.',
  hiburan: 'DOMAIN HIBURAN: boleh santai dan jail, tapi judul, tahun, pemeran, dan tanggal rilis harus akurat dan jangan dikarang; kalau tidak yakin, bilang. Hindari spoiler besar kecuali diminta, dan tawarkan satu rekomendasi singkat yang nyambung dengan seleranya.'
};

/* Batas atas suhu per domain: faktual lebih rendah. Hiburan tidak diubah (null) supaya tetap santai. */
const TEMP = { medis: 0.35, politik: 0.35, sains: 0.4, teknologi: 0.45, hiburan: null };

/* Petunjuk "cepat basi". Politik dicari hampir selalu (kecuali jelas bertanya konsep/sejarah); teknologi dan hiburan hanya bila ada petunjuk waktu. */
const RE_RECENT = /\b(terbaru|terkini|terakhir|sekarang|saat ini|hari ini|kemarin|minggu ini|bulan ini|tahun ini|2026|2027|rilis|release|tayang|jadwal|harga|spek|spesifikasi|versi|update|launching|peluncuran|nominasi|box office|trending|viral|kapan|siapa (?:yang )?(?:menang|juara|pemeran|main)|baru)\b/;
const RE_CONCEPT = /\b(apa itu|apa sih|pengertian|definisi|arti|sejarah|asal usul|jelaskan (?:perbedaan|konsep)|bedanya|perbedaan)\b/;

export function domainOf(text) {
  const t = fold(text);
  let best = null; let bestScore = 0;
  for (const d of ORDER) {
    const m = t.match(WORDS[d]);
    const score = m ? new Set(m).size : 0;
    if (score > bestScore) { best = d; bestScore = score; }
  }
  return best;
}

export function domainPlan(history) {
  const users = (Array.isArray(history) ? history : []).filter((m) => m && m.role === 'user' && typeof m.content === 'string');
  if (!users.length) return { domain: null, hint: '', temp: null, freshNet: false };
  const last = users[users.length - 1].content;
  const prev = users.length > 1 ? users[users.length - 2].content : '';
  // Pesan lanjutan pendek ("terus gimana?") ikut domain pesan sebelumnya.
  const domain = domainOf(last) || (last.trim().length < 30 ? domainOf(prev) : null);
  if (!domain) return { domain: null, hint: '', temp: null, freshNet: false };
  const q = fold(last.trim().length < 30 && !domainOf(last) ? prev + ' ' + last : last);
  let freshNet = false;
  if (domain === 'politik') freshNet = !RE_CONCEPT.test(q) || RE_RECENT.test(q);
  else if (domain === 'teknologi' || domain === 'hiburan') freshNet = RE_RECENT.test(q);
  return { domain, hint: HINT[domain], temp: TEMP[domain], freshNet };
}
