/* Bahasa tampilan (v28): id (asli) atau en. Teks Indonesia dipakai sebagai kunci; yang tidak ada di kamus tampil apa adanya.
   Hanya tampilan. Bahasa balasan Dea diatur Worker (persona), bukan di sini. Ganti bahasa = simpan pilihan lalu muat ulang. */
(function () {
  var KEY = "dea-lang";
  var EN = {
 "Jeda": "Pause",
 "Lanjutkan": "Resume",
 "Kecepatan": "Speed",
 "Menyiapkan suara…": "Preparing audio…",
 "Suara Gemini lagi nggak bisa.": "Gemini voice is unavailable right now.",
 "Dengar": "Listen",
 "Berhenti dengar": "Stop listening",
 "Kamera": "Camera",
 "Foto": "Photos",
 "Dea lagi gambar...": "Dea is drawing...",
 "Ini gambarnya.": "Here is your image.",
 "Unduh gambar": "Download image",
 "Muat ulang gambar": "Reload image",
 "Gambar buatan Dea": "Image made by Dea",
 "Gambarnya gagal dibuat. Coba lagi sebentar ya.": "The image could not be created. Please try again shortly.",
 "Permintaan ini belum bisa diproses.": "This request can't be processed.",
 "Unduhan gagal. Buka gambarnya, lalu tekan lama untuk menyimpan.": "Download failed. Open the image, then long-press to save.",
 "Ilustrasi buatan AI. Bentuk dan labelnya bisa salah, cocokkan dengan buku atau sumber medis.": "AI-generated illustration. Shapes and labels can be wrong; check a textbook or medical source.",
 "Riwayat obrolan": "Chat history",
 "Mode gelap": "Dark mode",
 "Mode terang": "Light mode",
 "Masuk": "Sign in",
 "Riwayat": "History",
 "Tutup riwayat": "Close history",
 "Bagian dari": "Part of",
 "Hai, aku Dea": "Hi, I'm Dea",
 "Teman ngobrol dan asisten rencana gunung, konser, dan trip.": "A chat companion and planner for hikes, concerts, and trips.",
 "— Dea AI, teman ngobrol dan asisten rencana gunung, konser, dan trip dari GoWithDME": "— Dea AI, a chat companion and planner for hikes, concerts, and trips by GoWithDME",
 "Pesan untuk Dea": "Message to Dea",
 "Tanya apa aja ke Dea...": "Ask Dea anything...",
 "Tanya apa aja ke Dea…": "Ask Dea anything…",
 "Tulis pesan…": "Write a message…",
 "Tambah lampiran": "Add attachment",
 "Mode suara": "Voice mode",
 "Kirim": "Send",
 "Fitur": "Features",
 "Panduan": "Guide",
 "Tanya Jawab": "FAQ",
 "Privasi": "Privacy",
 "Obrolan Baru": "New chat",
 "Obrolan baru": "New chat",
 "Live Event": "Live events",
 "Suasana Dea": "Dea's mood",
 "Suasana di chat": "Chat mood",
 "Buat Slide": "Make slides",
 "Bagikan": "Share",
 "Menu lainnya": "More options",
 "Gelap / terang": "Dark / light",
 "Unduh": "Download",
 "Hapus Obrolan": "Delete chat",
 "Berhenti": "Stop",
 "Dea bisa keliru. Untuk gunung dan tiket, cek sumber resmi.": "Dea can make mistakes. For hikes and tickets, check official sources.",
 "Belum ada riwayat. Percakapan tersimpan di akunmu.": "No history yet. Chats are saved to your account.",
 "Belum ada riwayat. Percakapan tersimpan di perangkat ini. Masuk untuk menyimpannya di akun.": "No history yet. Chats are saved on this device. Sign in to keep them in your account.",
 "baru saja": "just now",
 "Hapus ": "Delete ",
 "Akun ": "Account ",
 "Akun: ": "Account: ",
 "Coba lagi": "Try again",
 "Sepertinya kamu sedang offline. Cek koneksi, lalu coba lagi.": "You seem to be offline. Check your connection, then try again.",
 "Dea belum bisa memproses lampirannya. Koneksi terputus atau terlalu lama. Lampirannya ikut dikirim ulang.": "Dea couldn't process the attachment. The connection dropped or timed out. It will be sent again when you retry.",
 "Dea belum bisa menjawab. Koneksi ke server terputus atau terlalu lama.": "Dea couldn't answer. The server connection dropped or timed out.",
 "Masuk untuk jatah lebih besar": "Sign in for a higher limit",
 "Salin": "Copy",
 "Salin kode": "Copy code",
 "kode": "code",
 "Gagal menyalin.": "Couldn't copy.",
 "Sebentar, lagi dicari...": "One moment, searching...",
 "Gagal memuat. Ketuk tab lagi untuk mencoba.": "Couldn't load. Tap the tab again to retry.",
 "Ubah jawaban jadi…": "Turn answer into…",
 "Teks polos (salin)": "Plain text (copy)",
 "Markdown (salin)": "Markdown (copy)",
 "Disalin sebagai teks.": "Copied as text.",
 "Disalin sebagai Markdown.": "Copied as Markdown.",
 "Ekspor": "Export",
 "Unduh .txt": "Download .txt",
 "Unduh .md": "Download .md",
 "Salin jawaban": "Copy answer",
 "Jawaban disalin.": "Answer copied.",
 "Bagikan jawaban": "Share answer",
 "Jawaban membantu": "Helpful answer",
 "Jawaban kurang tepat": "Not a good answer",
 "Mengarang / tidak ada di sumber": "Made up / not in sources",
 "Salah atau tidak akurat": "Wrong or inaccurate",
 "Kurang lengkap": "Incomplete",
 "Cari gambar": "Find images",
 "Cari video": "Find videos",
 "Masuk dulu untuk menilai jawaban Dea.": "Sign in to rate Dea's answers.",
 "Jawaban ini belum tersimpan di akunmu, jadi belum bisa dinilai.": "This answer isn't saved to your account yet, so it can't be rated.",
 "Penilaianmu sudah tercatat.": "Your rating is already recorded.",
 "Makasih! Dea jadi tahu jawaban ini membantu.": "Thanks! Dea now knows this helped.",
 "Makasih, masukanmu dicatat.": "Thanks, your feedback is recorded.",
 "Makasih. Boleh kasih tahu apa yang kurang?": "Thanks. What was missing?",
 "Disalin, tinggal tempel untuk dibagikan.": "Copied. Paste it to share.",
 "Belum ada jawaban untuk dijadikan slide.": "No answer to turn into slides yet.",
 "Belum ada jawaban untuk dibagikan.": "No answer to share yet.",
 "Thread masih kosong.": "This chat is empty.",
 "Tidak ada thread yang dihapus.": "No chat to delete.",
 "Hapus thread ini? Tidak bisa dibatalkan.": "Delete this chat? This can't be undone.",
 "Thread dihapus.": "Chat deleted.",
 "Ceria": "Cheerful",
 "Galak": "Strict",
 "Manja": "Sweet",
 "Hangat, ringan, nemenin kayak bestie yang lagi semangat.": "Warm and light, like an upbeat best friend.",
 "Hai. Aku Dea. Cerita aja, aku dengerin sambil senyum.": "Hi, I'm Dea. Tell me anything, I'm listening with a smile.",
 "Tegas dan to the point. Tetap sayang, tidak menghina.": "Firm and to the point. Still caring, never insulting.",
 "Duduk dulu. Cerita yang jujur, jangan muter-muter.": "Sit down. Tell me honestly, no beating around the bush.",
 "Lembut dan nempel. Minta perhatian, tetap sopan.": "Soft and clingy. Wants attention, stays polite.",
 "Jangan pergi dulu. Aku mau nemenin kamu hari ini.": "Don't go yet. I want to keep you company today.",
 "Ngobrol": "Chat",
 "Gunung": "Hiking",
 "Konser": "Concert",
 "Trip": "Trip",
 "Mau ngobrol apa hari ini?": "What shall we talk about today?",
 "Curhat, jokes, atau sekadar ditemenin. Dea tidak buru-buru.": "Vent, joke, or just have company. Dea isn't in a hurry.",
 "Curhat aja…": "Tell me anything…",
 "Lagi capek banget nih": "I'm really tired today",
 "Temenin ngobrol dong": "Keep me company",
 "Bikinin jokes receh": "Tell me a silly joke",
 "Mau naik gunung mana?": "Which mountain are you climbing?",
 "Kerangka itinerary, checklist, dan hal yang wajib dicek di pengelola.": "Itinerary outline, checklist, and what to confirm with the park manager.",
 "Tanya soal pendakian…": "Ask about hiking…",
 "Itinerary Gunung Prau 2 hari": "2-day Mount Prau itinerary",
 "Gunung apa yang cocok untuk pemula?": "Which mountain suits a beginner?",
 "Checklist perlengkapan naik gunung": "Hiking gear checklist",
 "Konser mana yang mau kamu datangi?": "Which concert are you going to?",
 "Budget, cara pergi, dan titik kumpul. Tanggal pasti dicek di sumber resmi.": "Budget, transport, and meeting points. Confirm dates with official sources.",
 "Tanya soal konser…": "Ask about concerts…",
 "Budget nonton festival di Jakarta": "Budget for a festival in Jakarta",
 "Tips pergi konser sendirian": "Tips for going to a concert alone",
 "Cara patungan tiket sama teman": "How to split ticket costs with friends",
 "Mau jalan ke mana kali ini?": "Where to this time?",
 "Rute harian dan hitungan patungan, tanpa mengarang harga kaku.": "Daily routes and cost splitting, without made-up prices.",
 "Mau trip ke mana?": "Where do you want to go?",
 "Itinerary Jogja 3 hari 2 malam": "Yogyakarta itinerary, 3 days 2 nights",
 "Hitung patungan trip 4 orang": "Split trip costs for 4 people",
 "Spot santai dekat Bandung": "Relaxing spots near Bandung",
 "Suasana ": "Mood: "
};
  function detect() {
    try {
      var q = /[?&]lang=(id|en)\b/.exec(location.search);
      if (q) { localStorage.setItem(KEY, q[1]); return q[1]; }
      var s = localStorage.getItem(KEY);
      if (s === "id" || s === "en") return s;
    } catch (e) {}
    /* Perayap tetap melihat versi Indonesia (halaman kanonik). */
    if (/bot|crawl|spider|slurp/i.test(navigator.userAgent || "")) return "id";
    var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || "id"];
    if (list.some(function (l) { return /^(id|in)\b/i.test(l); })) return "id";
    /* Banyak HP di Indonesia berbahasa Inggris: zona waktu Indonesia tetap dapat bahasa Indonesia. */
    try { if (/^Asia\/(Jakarta|Pontianak|Makassar|Jayapura)$/.test(Intl.DateTimeFormat().resolvedOptions().timeZone)) return "id"; } catch (e) {}
    return "en";
  }
  var lang = detect();
  function t(s) { return lang === "en" && Object.prototype.hasOwnProperty.call(EN, s) ? EN[s] : s; }
  function set(next) {
    try { localStorage.setItem(KEY, next); } catch (e) {}
    var u = new URL(location.href); u.searchParams.delete("lang");
    if (u.href === location.href) location.reload(); else location.replace(u.href);
  }
  /* Teks statis di index.html: hanya layar utama dan studio (bukan lembar masuk/suara), dijalankan sebelum skrip lain mengisi konten. */
  function paintStatic() {
    document.documentElement.lang = lang;
    ["home", "studio"].forEach(function (id) {
      var root = document.getElementById(id); if (!root) return;
      var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n;
      while ((n = w.nextNode())) {
        var k = n.nodeValue.trim();
        if (k && t(k) !== k) n.nodeValue = n.nodeValue.replace(k, t(k));
      }
      [root].concat(Array.prototype.slice.call(root.querySelectorAll("[aria-label],[placeholder],[title]"))).forEach(function (el) {
        ["aria-label", "placeholder", "title"].forEach(function (a) { var v = el.getAttribute(a); if (v) el.setAttribute(a, t(v)); });
      });
    });
  }
  window.DeaI18n = { lang: lang, t: t, set: set, other: lang === "en" ? "id" : "en" };
  if (lang === "en") paintStatic();
  var b = document.getElementById("lang-home");
  if (b) {
    b.textContent = lang === "en" ? "ID" : "EN";
    b.setAttribute("aria-label", lang === "en" ? "Ganti ke Bahasa Indonesia" : "Switch to English");
    b.addEventListener("click", function () { set(window.DeaI18n.other); });
  }
  var m = document.getElementById("s-lang");
  if (m) m.textContent = lang === "en" ? "Bahasa Indonesia" : "English";
})();
