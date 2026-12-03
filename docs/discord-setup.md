# Pasang /dea di Discord GoWithDME

Semua rahasia hanya diketik di terminal Codespace, tidak ditempel ke chat atau repo.

1. Buka https://discord.com/developers/applications > New Application > beri nama "Dea".
2. Di halaman General Information salin: **Application ID** dan **Public Key**.
3. Menu Bot > Reset Token > salin **Bot Token** (jangan dibagikan). Bot tidak perlu Privileged Intents.
4. Menu Installation (atau OAuth2 > URL Generator): scope `applications.commands` dan `bot`, izin cukup "Send Messages" dan "Use Slash Commands". Buka URL-nya, pilih server GoWithDME.
5. Di Discord: Pengaturan > Advanced > aktifkan Developer Mode. Klik kanan server > Copy Server ID (**Guild ID**). Klik kanan #tanya-jawab > Copy Channel ID.
6. Isi secret Worker (di folder `worker`):
   ```
   npx wrangler secret put DISCORD_PUBLIC_KEY
   npx wrangler secret put DISCORD_CHANNEL_IDS    # id #tanya-jawab (boleh beberapa, dipisah koma)
   ```
7. Deploy: `npx wrangler deploy`
8. Developer Portal > General Information > **Interactions Endpoint URL** = `https://dme-ai.calvfinka.workers.dev/discord` > Save.
   Discord langsung mengirim PING; kalau tersimpan tanpa error, tanda tangan dan Worker sudah benar.
9. Daftarkan perintah (dari folder atas repo):
   ```
   DISCORD_APP_ID=... DISCORD_BOT_TOKEN=... DISCORD_GUILD_ID=... node scripts/discord-register.mjs
   ```
10. Coba di #tanya-jawab: `/dea tanya pertanyaan: ada konser apa bulan ini?`

Catatan: tiap pengguna Discord memakai jatah tamu sendiri; obrolan Discord tidak masuk log situs dan tidak memakai memori akun.
