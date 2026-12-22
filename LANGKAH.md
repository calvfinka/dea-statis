# Event otomatis harian: cara pasang

1. SQL: SUDAH dijalankan di Supabase `infobarengan` (tabel `event_auto_harian` + fungsi `event_harian_claim`). Berkasnya `supabase/event_harian.sql` (simpan di repo admin).
2. Salin ke repo Dea (folder worker/): `event-harian.js`, `worker.js` (+2 bagian: import & blok cron), `wrangler.toml` (cron baru `30 1 * * *`). Tes: `tests/event-harian.test.mjs`.
3. Pastikan secret ada: `SUPABASE_SERVICE_KEY` (sudah dipakai antrean lain) dan salah satu `TAVILY_API_KEY`/`SERPER_API_KEY`.
4. Deploy: `cd worker && bash deploy.sh`
5. Uji tanpa menunggu besok: `npx wrangler dev --test-scheduled`, lalu `curl "http://localhost:8787/__scheduled?cron=30+1+*+*+*"`.

Pengaturan (teks biasa di [vars], opsional): EVENT_HARIAN_MAKS (bawaan 3, maks 8), EVENT_HARIAN_DRAFT="1" (semua jadi draft), EVENT_HARIAN="off".
Hasil harian: tabel `event_auto_harian` dan tab Log Dea di panel admin (aksi `event_harian`).
