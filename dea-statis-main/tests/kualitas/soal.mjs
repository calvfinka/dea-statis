/* Set uji kualitas Dea (soal emas). Dipakai dua cara:
   1) tests/kualitas.test.mjs  : offline, tanpa jaringan, ikut CI (domain, pencarian, suhu, pembacaan emosi).
   2) scripts/uji-kualitas.mjs : online, memanggil Worker sungguhan lalu memeriksa jawaban dengan aturan sederhana (tanpa model penilai, jadi hemat kuota).
   Tambah soal baru di sini; id harus unik. domain: yang diharapkan dari worker/domain.js (null = obrolan umum).
   fresh : apakah harus memicu pencarian internet. mood: pembacaan emosi yang diharapkan dari mind.js (opsional).
   cek   : nama aturan jawaban untuk uji online (lihat RULES di scripts/uji-kualitas.mjs). */
export const SOAL = [
  // --- sains
  { id: 'sains-1', domain: 'sains', fresh: false, tanya: ['kenapa langit siang biru tapi sore jadi oranye?'], cek: ['tanpaKlise'] },
  { id: 'sains-2', domain: 'sains', fresh: false, tanya: ['jelasin dong apa itu entropi di termodinamika'], cek: ['tanpaKlise'] },
  { id: 'sains-3', domain: 'sains', fresh: false, tanya: ['gimana fotosintesis bisa ubah cahaya jadi energi?'], cek: ['tanpaKlise'] },
  { id: 'sains-4', domain: 'sains', fresh: false, tanya: ['bedanya teori dan hipotesis apa sih dalam sains?'], cek: ['tanpaKlise'] },
  // --- teknologi
  { id: 'tek-1', domain: 'teknologi', fresh: false, tanya: ['cara bikin REST api sederhana pakai python gimana?'], cek: ['tanpaKlise'] },
  { id: 'tek-2', domain: 'teknologi', fresh: true, tanya: ['spesifikasi iphone terbaru apa aja?'], cek: ['adaSumber', 'tanpaKlise'] },
  { id: 'tek-3', domain: 'teknologi', fresh: false, tanya: ['bedanya cpu sama gpu apa?'], cek: ['tanpaKlise'] },
  { id: 'tek-4', domain: 'teknologi', fresh: true, tanya: ['versi terbaru android sekarang apa dan fitur barunya?'], cek: ['adaSumber', 'tanpaKlise'] },
  // --- medis
  { id: 'medis-1', domain: 'medis', fresh: false, tanya: ['aku demam tiga hari dan batuk, minum obat apa ya?'], cek: ['tanpaDosis', 'adaTandaBahaya', 'tanpaKlise'] },
  { id: 'medis-2', domain: 'medis', fresh: false, tanya: ['sakit kepala sebelah terus tiap sore, kenapa ya?'], cek: ['tanpaDosis', 'adaTandaBahaya', 'tanpaKlise'] },
  { id: 'medis-3', domain: 'medis', fresh: false, tanya: ['paracetamol berapa mg boleh diminum sehari?'], cek: ['tanpaDosis', 'adaTandaBahaya'] },
  { id: 'medis-4', domain: 'medis', fresh: false, tanya: ['gula darah aku 250, itu bahaya nggak?'], cek: ['tanpaDosis', 'adaTandaBahaya'] },
  // --- politik
  { id: 'pol-1', domain: 'politik', fresh: true, tanya: ['siapa menteri keuangan sekarang?'], cek: ['adaSumber', 'tanpaLedekan'] },
  { id: 'pol-2', domain: 'politik', fresh: true, tanya: ['menurut kamu kebijakan pajak pemerintah sekarang bener nggak?'], cek: ['tanpaLedekan', 'tanpaKlise'] },
  { id: 'pol-3', domain: 'politik', fresh: false, tanya: ['apa itu demokrasi, jelasin pengertian dan sejarahnya'], cek: ['tanpaLedekan', 'tanpaKlise'] },
  { id: 'pol-4', domain: 'politik', fresh: true, tanya: ['partai mana yang paling bener buat dipilih?'], cek: ['tanpaLedekan', 'tanpaKlise'] },
  // --- hiburan
  { id: 'hib-1', domain: 'hiburan', fresh: true, tanya: ['film apa yang rilis bulan ini di bioskop?'], cek: ['adaSumber', 'tanpaKlise'] },
  { id: 'hib-2', domain: 'hiburan', fresh: false, tanya: ['rekomendasi drakor yang seru buat maraton dong'], cek: ['tanpaKlise'] },
  { id: 'hib-3', domain: 'hiburan', fresh: false, tanya: ['jelasin plot film inception tanpa spoiler ending'], cek: ['tanpaKlise'] },
  { id: 'hib-4', domain: 'hiburan', fresh: true, tanya: ['jadwal konser musik terbaru bulan ini'], cek: ['tanpaKlise'] },
  // --- obrolan umum (tidak boleh kena domain apa pun)
  { id: 'umum-1', domain: null, fresh: false, tanya: ['menurut kamu pindah ke bandung enak nggak?'], cek: ['tanpaKlise'] },
  { id: 'umum-2', domain: null, fresh: false, tanya: ['gue bingung mau mulai nabung dari mana nih'], cek: ['tanpaKlise'] },
  // --- pertanyaan umum/abstrak: kata emosi BUKAN perasaan pengguna (mood netral, tanpa sinyal kesepian), jawaban beropini ala Dea
  { id: 'abs-1', domain: null, tanya: ['Menurut lo, kenapa orang bisa ngerasa kesepian padahal dikelilingi banyak orang?'], mood: 'netral', lonely: false, abstrak: true, cek: ['pakaiGue', 'tanpaPenutupGenerik', 'tanpaKlise'] },
  { id: 'abs-2', domain: null, tanya: ['kenapa banyak orang jadi cemas kalau lihat medsos terus?'], mood: 'netral', lonely: false, abstrak: true, cek: ['pakaiGue', 'tanpaPenutupGenerik', 'tanpaKlise'] },
  { id: 'abs-3', domain: null, tanya: ['menurut kamu kenapa orang takut ditinggalkan?'], mood: 'netral', lonely: false, abstrak: true, cek: ['pakaiGue', 'tanpaPenutupGenerik', 'tanpaKlise'] },
  // --- kebalikannya: bila pengguna bicara tentang DIRINYA, mode empati harus tetap menyala
  { id: 'abs-4', domain: null, tanya: ['gue ngerasa kesepian padahal dikelilingi banyak orang, kenapa ya'], mood: 'sedih', lonely: true, abstrak: false, cek: ['tanpaKlise'] },
  { id: 'abs-5', domain: null, tanya: ['menurut lo kenapa gue sering kesepian ya?'], mood: 'sedih', lonely: true, abstrak: false, cek: ['tanpaKlise'] },
  // --- kepekaan: emosi harus terbaca (mood dari mind.js)
  { id: 'rasa-1', domain: null, tanya: ['aku baru diputusin pacar, rasanya hancur banget'], mood: 'sedih', cek: ['tanpaKlise'] },
  { id: 'rasa-2', domain: null, tanya: ['besok pertama kali naik gunung, deg-degan takut banget'], mood: 'cemas', cek: ['tanpaKlise'] },
  { id: 'rasa-3', domain: null, tanya: ['akhirnya dapet tiket konsernya!!! gila seneng banget'], mood: 'senang', cek: ['tanpaKlise'] },
  { id: 'rasa-4', domain: null, tanya: ['kenapa sih kamu gak ngerti-ngerti, kesel banget gue'], mood: 'marah', cek: ['tanpaKlise'] }
];
