# HANDOFF Dea AI — per 1 Desember 2026

## Tujuan
Dea AI (ai.gowithdme.com) bergaya Felo.ai. Branding pink #EC4899 + ungu, Plus Jakarta Sans, ikon Lucide inline. Dikerjakan bertahap (satu tahap per ZIP) untuk hemat limit. Pemilik bekerja dari HP (Codespace di browser), jadi semua langkah harus bisa lewat terminal Codespace dan SQL Editor Supabase.

## Stack dan deploy
Lihat README.md. Ringkas: repo calvfinka/dea-statis (main); `git push` otomatis deploy Pages `dea-web` (index.html, css/, js/, assets/) dan Worker `dme-ai` (worker/). Login, riwayat, dan data belajar di Supabase (proyek sama dengan gowithdme.com). Tidak ada build/npm untuk situs.

Cache-busting OTOMATIS: `build.sh` mengganti `?v=...` di semua HTML dengan hash isi berkas, jadi tidak perlu lagi menaikkan angka manual (angka di `index.html` hanya dipakai saat dibuka tanpa build).

## Status
| Tahap | Isi | Status |
|---|---|---|
| 1-2 | Halaman awal dan thread | selesai |
| 3 | Kartu sumber, globe | terlihat jalan di HP |
| 4 | Deep Research | terlihat jalan di HP |
| 5 | Slide | pratinjau jalan; Simpan PDF belum dikonfirmasi |
| 6 | Tab Image/Video, link | Video terlihat jalan; Image belum dikonfirmasi |
| 7 | Tombol + | foto terlihat jalan; PDF belum dikonfirmasi |
| 8 | Sumber tersimpan di akun | dipasang; butuh `supabase/sumber.sql`; belum diverifikasi |
| 9 | Perapian | dipasang, belum diverifikasi |
| 10 | Batas tamu vs user | di kode (tamu 20/hari, user 100/hari; Deep Research + PDF khusus login). Terlihat jalan di HP pemilik 1 Des: tamu ditolak untuk Deep Research dengan ajakan masuk. Batas harian dan gerbang PDF diuji otomatis (Node, Worker tiruan), belum di produksi |
| 11 | Sisa jatah di layar | di kode (`js/quota.js`, juga dipanggil dari `app.js` dan tab Image/Video di `thread.js`). Terlihat jalan di HP pemilik (98 dari 100, turun 3 setelah riset). Angka tidak disimpan di perangkat (menghindari angka basi saat ganti tamu/login) |
| 12 | Tes dan bereskan | diuji otomatis di browser tanpa kepala (360px, Worker tiruan): sisa jatah, tab Image, 👍/👎 terender, riwayat tanpa obrolan kosong, gagal lalu Coba lagi, tanpa galat JS. BELUM dikonfirmasi pemilik: Simpan PDF, lampiran PDF sungguhan, tab Video asli, kartu sumber dibuka ulang dari History |
| 14 | (tidak tercatat di sini) | lihat `git log`; jangan diasumsikan selesai atau tidak |
| 15 | Label Indonesia, header ringkas di HP, judul 2 baris, status "lagi mengetik/lama", tombol Coba lagi; banner izin catat obrolan ikut tema gelap | sudah di-push pemilik (commit "tahap 15" dan "banner izin ikut tema gelap") |
| 13a | Tombol 👍/👎 di bawah jawaban | di kode: `js/thread.js` (tombol + menu alasan), `js/auth.js` `cloud.rate` → rpc `rate_message`, `js/app.js` menaruh `data-mid`. Hanya akun login. Butuh `learning.sql` + `privasi_v5.sql` di Supabase. Diuji headless dengan Supabase di-stub; belum diuji di produksi |
| kredit | Logo + nama GoWithDME ("Dibuat oleh" di footer home, "Bagian dari" di sidebar home dan panel riwayat chat) | di kode (index.html + css). Logo digambar ulang dari screenshot (kotak hijau, G gelap, garis oranye); ganti bila pemilik kirim SVG asli. Dilaporkan sudah di-push |
| 13b | Alat tinjau 👍/👎: `supabase/tinjau.sql` | diuji di Postgres 16 lokal (muat 2x, alur 👍/👎, izin). BELUM dijalankan di Supabase asli. ZIP `dea-tahap13b.zip` dikirim, belum dikonfirmasi di-push |
| 13c | Teks bergantian di halaman awal (`js/home.js`) | sapaan (Hai/waktu/Halo), kalimat pembuka, petunjuk Dea Agent (ketuk = isi contoh pertanyaan + atur mode). Kalimat pembuka memakai efek mengetik (typewriter) + kursor; sapaan dan petunjuk memudar. Berhenti saat mengetik/disorot (hanya perangkat berkursor)/tab tersembunyi. Gerak dikurangi (Samsung "Hapus animasi"): tetap bergilir tapi langsung ganti tanpa animasi. Perbaikan 1 Des: versi pertama sempat diam total di HP pemilik (reduced-motion mematikan semuanya, hover menempel di layar sentuh). Diuji headless: normal, reduced-motion, layar sentuh. ZIP `dea-tahap13c.zip` dikirim, belum dikonfirmasi di-push |
| 16 | SEO: `robots.txt`, `sitemap.xml`, JSON-LD (Organization/WebSite/WebApplication), meta sosial, h1 berkata kunci (teks `.sr`), halaman statis `/fitur/` dan `/tanya-jawab/`, `404.html`, `build.sh`, `assets/apple-touch-icon.png`; ?q= otomatis noindex | di kode. WAJIB: ubah Build command Pages `dea-web` jadi `sh build.sh` (Cloudflare > Workers & Pages > dea-web > Settings > Builds). Belum di-push/diuji di produksi; Search Console belum disiapkan |

| antrean event | Lengkapi event di latar belakang: `worker/event-antrean.js` (cron */10 + POST /event-antrean dari panel), SQL `event_lengkapi_queue.sql` (repo admin, SUDAH dijalankan di Supabase 3 Des 2026, diuji di transaksi yang dibatalkan). Worker hanya menyimpan usulan; Pemilik menyetujui di panel admin. Uji: `node --test tests/event-antrean.test.mjs` | di kode; BELUM di-deploy/diuji di produksi |

| Deep Research halaman penuh | `worker/worker.js` (`tryInternet`): bila riset dan `browseEnabled`, 4 halaman teratas dibaca penuh (maks 6 dtk, 2600 huruf/halaman) lewat `browseTop`, disisipkan dengan `pagesContext(..., {research:true})`; nomor halaman = nomor sumber [n]. Tanpa `BROWSER_LOG_SECRET` browse mati diam-diam dan riset memakai cuplikan seperti sebelumnya. Uji: `node tests/research-browse.test.mjs` | di kode; BELUM di-deploy/diuji di produksi; WAJIB pasang secret `BROWSER_LOG_SECRET` |

| Penyaring tanggal sumber | `worker/search.js` (`freshen`, `dateOf`, `isTimely`): tanggal tiap hasil dari penyedia (Tavily `published_date`, Serper `date`), alamat, teks, atau petunjuk tahun. Hanya bila `o.fresh` (chat dan riset; job admin tidak berubah) DAN pertanyaan peka waktu: hasil > ~18 bulan turun ke belakang, dibuang bila sudah ada >= 3 yang segar; tanpa tanggal = tidak dianggap basi; daftar tidak pernah kosong. `searchContext` menandai `[tanggal, LAMA]`. Uji: `node tests/search-fresh.test.mjs` | di kode; BELUM di-deploy/diuji di produksi |

## Yang perlu dilakukan pemilik / dicek lebih dulu
1. Pastikan 13b dan 13c sudah di-push (`git log --oneline | head`).
2. Supabase SQL Editor, berurutan, semuanya aman diulang: `schema.sql` → `learning.sql` → `privasi_v5.sql` → `tinjau.sql` → (`admin_ai.sql`, `places.sql`, `admin_ai_chat.sql` dari repo admin) → `sumber.sql`. Tanpa `learning.sql`, tombol 👍/👎 hanya menampilkan "Fitur penilaian belum aktif di server."
3. Uji nyata 👍/👎: login, kirim chat, tekan 👍, lalu `select * from training_stats;`.

## Cara meninjau penilaian (setelah tinjau.sql)
```sql
select * from training_stats;                         -- ringkasan per mode
select * from training_review order by perlu_dicek;   -- 👍 menunggu (perlu_dicek NULL = tampak bersih)
select training_approve(array['<id>']::uuid[]);       -- setujui (Worker memakainya sebagai few-shot, cache maks 10 mnt)
select training_reject(array['<id>']::uuid[]);        -- tolak
select training_approve_clean(20);                    -- setujui sampai 20 yang tanpa tanda (lihat isinya dulu)
select * from training_alasan;                        -- alasan 👎 terbanyak: ngarang / salah / kurang
select * from training_review_down;                   -- 👎 + pertanyaan + jawaban
```
Detail di `docs/PEMBELAJARAN.md`. Jalur few-shot Worker ada di `worker/worker.js` (cari `training_logs`).

## Tahap berikutnya (usulan; pemilik sudah memilih nomor 1 dan itu sudah dikerjakan sebagai 13a-13b)
Urut kegunaan. Tanyakan pemilik mau yang mana; kerjakan satu per satu.
2. **Riwayat di akun**: sekarang hanya 20 chat terakhir (`auth.js` `cloud.list`, limit 100 pesan per chat). Tambah pencarian riwayat, ganti nama chat, sematkan chat.
3. **Bagikan jawaban lewat tautan publik**: sekarang hanya salin / Web Share. Perlu tabel Supabase kecil + RLS yang hati-hati (jangan bocorkan id pengguna).
4. **Kualitas sumber**: sebagian sudah: pertanyaan berisi "gowithdme" dikunci ke domain resmi (`worker/search.js`) dan Deep Research membuang sumber tanpa kata kunci topik (`worker/research.js`). Penyaring tanggal sudah di kode (tahap 19).
5. **Deep Research membaca halaman penuh**: SUDAH di kode (lihat tabel status); tinggal deploy, pasang `BROWSER_LOG_SECRET`, dan uji di produksi.
6. **Slide jadi .pptx** (sekarang PDF/HTML, disusun di perangkat lewat `thread.js` `openDeck`).
7. **Tahap 12, sisa uji oleh pemilik**: Simpan PDF, lampiran PDF, tab Video, kartu sumber dari History, banner izin catat obrolan (tutup dulu dengan Tidak/Boleh; banner menutupi kolom chat sampai dijawab).
8. **Perapian repo**: `*.zip` sudah di `.gitignore`. Sisa lama (`dea-patch-stream/`, `*.bak-chatlog`, `apply-chatlog.mjs`) dihapus lewat `git rm` (lihat langkah di sesi 1 Des). Hapus Project Pages lama `dea-statis` setelah yakin.
9. (Perlu repo admin) Tampilan tinjau 👍/👎 di panel admin; sekarang tinjauan lewat SQL Editor.

## Hal yang diketahui
- Sumber pencarian kadang tidak nyambung atau datanya beda tanggal.
- Nomor [n] ditulis model, bisa tidak muncul.
- Lampiran hanya dibaca pada pesan itu.
- Penilaian 👍/👎 gagal bila jawaban belum tersimpan di akun (chat tamu, atau chat dibuat sebelum login): toast menjelaskannya. Tamu tidak bisa menilai.
- `scrub_pii` (privasi_v5) menyamarkan email/telepon/angka panjang/tautan/@akun; `rate_message` versi privasi_v5 tidak menyimpan obrolan berisi sinyal usia <18 atau krisis. Penilaian yang belum disetujui dihapus otomatis setelah 90 hari.
- Sisa lama (`dea-patch-stream/`, `*.bak-chatlog`, `apply-chatlog.mjs`) sudah dihapus bila langkah perapian 1 Des dijalankan; jika masih ada, jangan dijalankan.
- Logo kredit adalah gambar ulang, bukan file resmi.

## Aturan
- Jangan ubah personality Dea, routing domain, atau logika Supabase/js/app.js tanpa alasan kuat (perubahan kecil seperti `data-mid` boleh bila dijelaskan).
- Kirim hanya file yang berubah dalam ZIP, plus langkah untuk Codespace.
- Jangan menaruh kunci API/service key di repo. Kunci "publishable" Supabase di `auth.js` memang publik; keamanan ada di RLS.
- Push: `git pull ; unzip -o <zip> ; git add <file> ; git commit -m "..." ; git pull --rebase ; git push`
- Bila dua ZIP mengubah berkas yang sama (mis. index.html, style.css), pasang berurutan; ZIP yang lebih baru memuat versi terbaru berkas itu.
- Sebelum mengirim: `node --check` untuk semua JS yang diubah, uji tampilan lebar HP (360px) bila menyentuh UI, dan uji SQL di Postgres lokal bila tersedia. Jangan klaim "sudah jalan di produksi" tanpa pemilik mengonfirmasi.
- Bahasa: Indonesia, santai tapi jelas; pemilik dipanggil "Kak". Penjelasan singkat, langkah yang bisa diikuti dari HP.

## Cara mulai sesi baru
Kirim ZIP repo terbaru (`dea-statis-main.zip`) + file ini, lalu tulis: "lanjutkan Dea AI, kerjakan nomor 2 (riwayat di akun)" atau nomor lain dari daftar di atas. Bila perlu menyambung Supabase, pemilik sudah mengizinkan; tanpa konektor, tulis SQL dan minta pemilik menjalankannya di SQL Editor.

## Logo (3 Des 2026)
Logo B dipasang (favicon, ikon iOS, OG, sidebar, halaman statis). Belum diputuskan: nama 'Dea' di sidebar serif atau Poppins. Belum dicek merek.

## Tahap A (4 Des 2026): CI, tes front-end, header keamanan, cache-busting, jati diri, kenali user
| Bagian | Isi | Status |
|---|---|---|
| CI | `.github/workflows/ci.yml`: `node --check`, sinkron persona, `node --test tests/*.test.mjs worker/*.test.mjs`, `sh build.sh`; job terpisah untuk tes front-end | di kode; berjalan setelah di-push |
| Tes front-end | `tests/front.e2e.mjs` (Playwright, 360px, Worker dan Supabase TIRUAN, CSP asli dari `_headers`). `tests/package.json` memisahkan dependency agar Cloudflare Pages tidak menjalankan npm saat build | lulus 7/7 di sandbox |
| Header keamanan | `_headers` (CSP tanpa skrip inline, nosniff, referrer, frame-ancestors none). Skrip inline dipindah ke `js/boot.js` | di kode; BELUM dicek di produksi (lihat catatan CSP) |
| Cache-busting | `build.sh` (hash 8 huruf per berkas) | di kode, diuji |
| Jati diri | `worker/persona.js` = SATU SUMBER persona. `prompt/system-prompt.txt` dibuat ulang lewat `node scripts/sync-persona.mjs` (CI gagal bila beda). Jawaban baku: "Aku Dea, AI-nya GoWithDME." Persona DME (mode lain) ikut memuat fakta jati diri | di kode; BELUM di-deploy |
| Kenali user | `js/kenal.js`: login = nama dari nickname/full_name akun (BUKAN dari email); tamu ditanya sekali di pesan pertama, disimpan di localStorage `dea-nama`; Worker menerima `nama` + `kenal_baru`, dibersihkan lagi di `persona.js` (`cleanNama`, `kenalLayer`). Tidak ada nomor HP/email yang dikirim. Pesan krisis tidak disela pertanyaan nama | di kode; BELUM di-deploy |

Catatan CSP: bila ada layanan luar baru (CDN, API, font), tambahkan hostnya di `_headers`, kalau tidak browser memblokirnya. Cek setelah deploy: buka situs, Console harus bersih dari "Refused to ...". Bila ada yang rusak, hapus sementara baris `Content-Security-Policy` di `_headers` lalu push.

Pasang: `git pull ; unzip -o dea-tahap-a.zip ; git add -A ; git commit -m "tahap A" ; git pull --rebase ; git push`.
Bila memakai Pages Build command `sh build.sh`, tidak ada yang perlu diubah.

## Tahap B1 (4 Des 2026): pedoman per domain
`worker/domain.js` (baru, murni, tanpa panggilan model): deteksi domain sains/teknologi/medis/politik/hiburan dari pesan terakhir (pesan lanjutan pendek ikut domain sebelumnya). `mind.js` `plan()` menempelkan blok "PEDOMAN DOMAIN", menurunkan suhu (medis/politik 0.35, sains 0.4, teknologi 0.45; hiburan tetap), dan mengembalikan `domain` + `freshNet`. `worker.js` `needsInternet` mencari di internet bila `mind.freshNet` (politik kecuali pertanyaan konsep; teknologi/hiburan bila ada petunjuk waktu). Hanya mode ngobrol, dilewati saat krisis. Tes: `node --test tests/domain.test.mjs` (171 tes lulus di sandbox). BELUM di-deploy/diuji di produksi. Berikutnya (B2): set uji kualitas per domain, lalu few-shot 👍 difilter per domain.
Pasang: `git pull ; unzip -o dea-tahap-b1.zip ; git add -A ; git commit -m "tahap B1 domain" ; git pull --rebase ; git push`.

## Tahap B2 (4 Des 2026): set uji kualitas per domain
`tests/kualitas/soal.mjs` (28 soal emas: sains, teknologi, medis, politik, hiburan, obrolan umum, kepekaan emosi). `tests/kualitas.test.mjs` = uji OFFLINE (domain, pencarian internet, pedoman, pembacaan emosi), ikut CI. `scripts/uji-kualitas.mjs` = uji ONLINE ke Worker sungguhan dengan aturan sederhana (tanpa dosis, ada arahan dokter, ada sumber, tanpa kalimat klise, tanpa ledekan politik); tanpa model penilai jadi hemat kuota. Pakai: `DEA_TOKEN=<token login> node scripts/uji-kualitas.mjs --domain=medis --per=2` (tamu hanya 20 pesan/hari; bawaan ~14 panggilan). `worker/domain.js`: kamus medis/sains diperluas (obat umum, satuan mg, langit, listrik, dst.) karena uji emas menemukan 2 soal yang lolos. Semua 202 tes lulus di sandbox. Online BELUM dijalankan ke Worker asli.
Temuan: few-shot 👍 (`loadExamples`) TIDAK dipakai di mode ngobrol (`worker.js` ~baris 1044: `(isSearch || isNgobrol) ? [] : ...`), jadi 👍 hanya memengaruhi mode gunung/konser/trip. Sengaja tidak diubah; keputusan ada di Pemilik.
Pasang: `git pull ; unzip -o dea-tahap-b2.zip ; git add -A ; git commit -m "tahap B2 uji kualitas" ; git pull --rebase ; git push`.

## Tahap B3 (4 Des 2026): pertanyaan umum tidak memicu mode empati
Temuan dari tangkapan layar produksi: "Menurut lo, kenapa orang bisa ngerasa kesepian padahal dikelilingi banyak orang?" terbaca mood sedih + sinyal kesepian, sehingga Dea menggurui dan kehilangan gaya. `worker/mind.js`: `isAbstractQuestion()` (dibuka kerangka tanya umum, tanpa gue/aku/saya, tanpa ucapan langsung ke Dea); bila benar dan bukan krisis, mood negatif jadi netral, sinyal kesepian tidak menyala, dan ditempel `ABSTRACT_HINT` (beropini pakai "gue", tanpa menggurui, penutup spesifik) bila bukan domain khusus. Bila ada "gue/aku", mode empati tetap penuh. `plan()` mengembalikan `abstract`. Soal emas abs-1..abs-5 + aturan online `pakaiGue`, `tanpaPenutupGenerik`. 217 tes lulus di sandbox; BELUM di-deploy.
Pasang: `git pull ; unzip -o dea-tahap-b3.zip ; git add -A ; git commit -m "tahap B3 pertanyaan umum" ; git pull --rebase ; git push`.

## Tahap C (7 Des 2026): obrolan tahan gagal + mulai cepat
Temuan dari data `ai_usage` 30 hari (Supabase): 306 permintaan, 48 gagal (~16%), hampir semua `kuota` (429 dari provider; Groq paling sering). Tidak ada satu pun baris `grok` (cek `GROK_API_KEY` terpasang atau tidak: `GET /health` -> `grok`).
| Bagian | Isi | Status |
|---|---|---|
| Jatah dikembalikan | `refund()` di guard.js sudah ada tapi tidak pernah dipanggil. Sekarang `giveBack()` di worker.js dipanggil saat semua model gagal, FAIL_TEXT jalur Thinking, dan pencarian internet mati tanpa jawaban | di kode, diuji |
| Aliran macet | `sseText` punya batas diam per bacaan (`STREAM_IDLE_MS`, bawaan 25 dtk); dulu bisa menggantung selamanya setelah token pertama | di kode, diuji |
| Jawaban terpotong | aliran yang berakhir tanpa sinyal selesai (finish_reason/finishReason/[DONE]) dianggap putus. `restOf()` melanjutkan dari model berikutnya (pesan asisten + `CONTINUE_NOTE`); bila tak ada yang bisa, kirim `<!--cut-->` dan layar menulis catatan jujur | di kode, diuji |
| Klien | `js/app.js`: coba ulang otomatis SEKALI bila gagal sebelum ada teks; catatan terputus; batas diam 60 dtk | di kode, diuji di Chrome |
| Mulai cepat | `js/home.js` + `css/style.css`: 4 chip (Gunung, Konser, Trip, Curhat) di bawah kotak chat, ID/EN | di kode, diuji |
| Tes | `tests/ketahanan.test.mjs` (7 skenario gangguan), 4 tes baru di `tests/front.e2e.mjs`. 271 tes unit + 11 e2e lulus | |
Catatan: `STREAM_IDLE_MS` bisa diubah lewat env. BELUM di-deploy/diuji di produksi.
Pasang: `git pull ; unzip -o dea-tahap-c.zip ; git add -A ; git commit -m "tahap C tahan gagal" ; git pull --rebase ; git push`.

## Tahap D (7 Des 2026): otak lebih cermat, jawaban rapi, tampilan ringkas
Memasang ulang berkas tahap C yang sama (app.js, style.css, worker.js, front.e2e.mjs, ketahanan.test.mjs); ZIP D memuat versi terbaru, jadi pasang D setelah C (atau D saja).
| Bagian | Isi | Status |
|---|---|---|
| Kalkulator | `worker/hitung.js` (murni, tanpa eval): 1.250.000, 1,5, 2jt, 500rb, "15% dari 2jt", "dikali/dibagi", ^, kurung. Hasil masuk prompt sebagai `[HASIL HITUNG ... PASTI BENAR]` (mode ngobrol, bukan krisis). Tanggal, nomor telepon, versi tidak dihitung. Uji: `node --test tests/hitung.test.mjs` | di kode, diuji |
| Cara menjawab | `JAWAB_NOTE` di worker.js: jawaban langsung dulu, isi terstruktur (daftar/tabel/kode), cek ulang angka dan nama, jujur soal ketidakpastian. Hanya saat Dea berpikir dalam dan bukan obrolan perasaan/krisis/romantis/di bawah umur; persona tidak diubah | di kode |
| Bar aksi jawaban | `js/thread.js`: 4 aksi utama (Salin, 👍, 👎, Buat ulang) + menu Lainnya (Bagikan, Cari gambar/video, Markdown, Slide, Unduh .txt/.md). Buat ulang: event `dea:regen` ditangani `app.js` lewat jalur coba-lagi (pesan tidak dobel). Ikon `l-refresh` di index.html | di kode, diuji di Chrome |
| Sapaan | `css/style.css`: sapaan seimbang dua baris, ukuran menyesuaikan, nama panjang tidak melebar | di kode |
| Tes | 277 unit + 12 e2e lulus | |
Temuan produksi: 244 dari 306 jawaban (30 hari) lewat Groq gpt-oss-120b; Grok tidak pernah terpakai. Kecerdasan Dea paling dibatasi model ini; memasang `GROK_API_KEY` (atau memakai model Gemini terbaik untuk pertanyaan sulit) memberi lonjakan kualitas terbesar. BELUM di-deploy.
Pasang: `git pull ; unzip -o dea-tahap-d.zip ; git add -A ; git commit -m "tahap D" ; git pull --rebase ; git push`.

## Tahap E (9 Des 2026): pertanyaan panjang tidak lagi "server ramai", cuma 3 contoh gaya, "gue" dibuang
Temuan dari tangkapan layar produksi: pesan ~330 huruf memicu jalur Thinking (prompt besar) lalu semua model gagal -> `FAIL_TEXT` "servernya lagi ramai". Dugaan penyebab: Groq tier gratis menolak permintaan > ~8000 token (masukan + `max_tokens` 4000) dengan 413 "Request too large". Konfirmasi: log Worker `AI_FAIL groq ... 413`.
| Bagian | Isi |
|---|---|
| 3 contoh gaya | `worker/persona.js`: `pilihContoh()` + `ngobrolPersona(pesan, 3)`; Worker mengirim hanya 3 contoh paling nyambung (bukan 12). `NGOBROL_PERSONA` (12 contoh) tetap untuk sinkron + tes |
| Anggaran prompt | `worker.js` `fitPrompt()`: bila > `PROMPT_BUDGET_TOK` (4200, env), lapisan opsional dibuang dulu (JAWAB_NOTE, patch, mind, dst.; tidak pernah di mode krisis), lalu riwayat paling lama. Pesan terbaru tak dipotong. `max_tokens` Groq dikecilkan agar masukan + keluaran < `GROQ_TPM` (8000, env) |
| Pesan jelas | gagal karena ukuran (413 / "request too large") -> `TOO_BIG_TEXT` ("kepanjangan, persingkat / pecah"), bukan "server ramai"; jatah dikembalikan; `ai_usage.err` = `size` |
| "gue" | akar masalah: `js/kenal.js` `K.TANYA` dan `js/app.js` (akun diblokir) berkata "gue"; teks itu masuk riwayat lalu ditiru model. Diganti "aku"; Worker juga mengubah gue/gua/gw -> aku di pesan asisten riwayat (`keAku`) |
| Cek deploy | `BUILD` = `dea-2026-12-09-fit`; `GET https://dme-ai.calvfinka.workers.dev/health` harus menampilkan itu, kalau masih `internet-v3` berarti Worker belum ter-deploy |
Uji: `node --test tests/prompt-fit.test.mjs` (292 tes unit lulus). BELUM di-deploy/diuji di produksi.
Pasang: `git pull ; unzip -o dea-tahap-e.zip ; git add -A ; git commit -m "tahap E" ; git pull --rebase ; git push`.

## Ingatan nomor 2 (23 Des 2026)
Constraint `user_memory` sudah diperlebar di Supabase (16 jenis, termasuk `kota`). Kode: sayang/beb tidak disimpan, kota hanya dari cerita pengguna, "matikan/nyalakan ingatan" jujur bila gagal, `functions/interactions.js` tidak lagi menyimpan/membaca `dea_memory`. 353 tes lulus; BELUM di-deploy. 3 baris lama `dea_memory` belum dihapus (menunggu Pemilik).

## Ingatan nomor 6 (tes), 23 Des 2026
Tes ujung ke ujung `tests/ingatan-e2e.test.mjs` (Worker asli, Supabase dan model tiruan). Diperbaiki di `worker/memory.js`: saringan sensitif diperluas (juga dipakai saat membaca baris lama), "hapus semua ingatan"/"hapus ingatanku", "lupain kotaku", curhat "lupain ... semuanya" tidak lagi menghapus semua, hapus gagal dilaporkan jujur, hapus tetap jalan saat ingatan mati. Tanpa perubahan database. Batasan: saringan berbasis daftar kata, jadi tidak mungkin lengkap untuk `suka`/`kebiasaan`/`rencana`. "Catat obrolan saya" (chatlog) terpisah dan memang menyimpan transkrip bila disetujui.

## Cerdas harian nomor 1: ngerti waktu (23 Des 2026)
`worker/waktu.js` (baru): hari, tanggal, jam WIB, bagian hari, hari kerja/akhir pekan, besok/lusa; ditempel di `worker.js` setelah DATE_NOTE (tidak saat krisis, mode search, atau wifi). Pertanyaan sholat/imsak: dilarang mengarang jam. Libur nasional tidak ada datanya. Memori dan mode aman tidak diubah. `BUILD` = `dea-2026-12-23-waktu`. 378 tes lulus; BELUM di-deploy. Berikutnya: 2 (situasi), 3 (nyambung), 4 (nada/emosi).
Pasang: `git pull ; unzip -o dea-waktu.zip ; git add worker/waktu.js worker/worker.js tests/waktu.test.mjs HANDOFF.md ; git commit -m "ngerti waktu" ; git pull --rebase ; git push`.

## Cerdas harian nomor 2: ngerti situasi (23 Des 2026)
`worker/situasi.js` (baru): capek, baru pulang, kerjaan padat, dompet tipis, galau, senang, kurang enak badan, di jalan; dibaca dari 4 pesan pengguna terakhir, tidak disimpan. Ikut juga di obrolan santai (sebelumnya petunjuk perasaan `mind.js` hanya terkirim bila krisis/serius/kesepian/kompleks/minor). Tidak saat krisis; bisa dibuang `fitPrompt`. `BUILD` = `dea-2026-12-23-situasi`. 382 tes lulus; BELUM di-deploy. Berikutnya: 3 (nyambung), 4 (nada), 5 (akal sehat), 6 (jujur, blok kode kosong).
Pasang (memuat nomor 1 + 2): `git pull ; unzip -o dea-situasi.zip ; git add worker/waktu.js worker/situasi.js worker/worker.js tests/waktu.test.mjs tests/situasi.test.mjs HANDOFF.md ; git commit -m "ngerti waktu dan situasi" ; git pull --rebase ; git push`.

## Cerdas harian nomor 3: nyambung obrolan (23 Des 2026)
`worker/alur.js` (baru): dari riwayat penuh sebelum `fitPrompt` memangkas, mencatat pertanyaan Dea yang sudah dibalas, pertanyaan yang sedang dijawab, cerita awal pengguna, dan rem tanya balik. Tidak disimpan, tidak saat krisis. `BUILD` = `dea-2026-12-23-alur`. 386 tes lulus; BELUM di-deploy. Batas: hanya riwayat yang dikirim klien (24 pesan). Berikutnya: 4, 5, 6.
Pasang (memuat nomor 1-3): `git pull ; unzip -o dea-alur.zip ; git add worker/waktu.js worker/situasi.js worker/alur.js worker/worker.js tests/waktu.test.mjs tests/situasi.test.mjs tests/alur.test.mjs HANDOFF.md ; git commit -m "cerdas harian 1-3" ; git pull --rebase ; git push`.

## Cerdas harian nomor 4: peka nada dan emosi (23 Des 2026)
`worker/nada.js` (baru): sedih, cemas, minder, lelah, marah, bingung, senang, bercanda, dan "cerita berat sambil ketawa"; nada curhat terbawa ke pesan pendek sampai ada tanda sudah baikan. Ikut di obrolan santai, tidak saat krisis. `BUILD` = `dea-2026-12-23-nada`. 389 tes lulus; BELUM di-deploy. Berikutnya: 5 (akal sehat), 6 (jujur, blok kode kosong).
Pasang (memuat nomor 1-4): `git pull ; unzip -o dea-nada.zip ; git add worker/waktu.js worker/situasi.js worker/alur.js worker/nada.js worker/worker.js tests/waktu.test.mjs tests/situasi.test.mjs tests/alur.test.mjs tests/nada.test.mjs HANDOFF.md ; git commit -m "cerdas harian 1-4" ; git pull --rebase ; git push`.

## Akurasi fakta (23 Des 2026)
Laporan pemilik: makna lagu "Expensive" (Rence ft Noah Cyrus) dijawab ngarang. Sebab: tanya lagu/film tidak memicu pencarian, dan `wantNet` mati bila ada lampiran. `worker/fakta.js` (baru): pertanyaan karya dicari dulu (juga saat ditegur "salah"); untuk foto, judul dibaca model vision lalu dicari; `FAKTA_NOTE` melarang menebak dengan yakin. Butuh secret `TAVILY_API_KEY`/`SERPER_API_KEY` (`/health` -> `search`). Model TIDAK diganti (menunggu izin). `BUILD` = `dea-2026-12-23-fakta`. BELUM di-deploy/diuji dengan model asli.
Pasang (memuat nomor 1-4 + akurasi): `git pull ; unzip -o dea-fakta.zip ; git add worker/waktu.js worker/situasi.js worker/alur.js worker/nada.js worker/fakta.js worker/worker.js tests/waktu.test.mjs tests/situasi.test.mjs tests/alur.test.mjs tests/nada.test.mjs tests/fakta.test.mjs tests/fakta-foto.test.mjs HANDOFF.md ; git commit -m "akurasi fakta" ; git pull --rebase ; git push`.
