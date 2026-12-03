/* Mendaftarkan perintah /dea ke server Discord GoWithDME (jalankan sekali, atau lagi bila perintah berubah).
   Rahasia dibaca dari variabel lingkungan di terminal, TIDAK disimpan di repo:
     DISCORD_APP_ID=... DISCORD_BOT_TOKEN=... DISCORD_GUILD_ID=... node scripts/discord-register.mjs */
const { DISCORD_APP_ID: app, DISCORD_BOT_TOKEN: token, DISCORD_GUILD_ID: guild } = process.env;
if (!app || !token || !guild) { console.error('Isi dulu DISCORD_APP_ID, DISCORD_BOT_TOKEN, DISCORD_GUILD_ID.'); process.exit(1); }
const perintah = [{
  name: 'dea', description: 'Ngobrol sama Dea, teman ngobrol GoWithDME', type: 1,
  options: [{ type: 1, name: 'tanya', description: 'Tanya apa saja ke Dea (event, gunung, trip, atau curhat ringan)',
    options: [{ type: 3, name: 'pertanyaan', description: 'Isi pertanyaanmu', required: true, max_length: 500 }] }]
}];
const r = await fetch('https://discord.com/api/v10/applications/' + app + '/guilds/' + guild + '/commands', {
  method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: 'Bot ' + token }, body: JSON.stringify(perintah)
});
console.log(r.status, r.ok ? 'Perintah /dea terdaftar.' : await r.text());
process.exit(r.ok ? 0 : 1);
