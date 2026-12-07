export async function onRequestGet(context) {
  const { env } = context;
  const guildId = '1577864483647397990';
  const res = await fetch(`https://discord.com/api/v10/applications/${env.DISCORD_APPLICATION_ID}/guilds/${guildId}/commands`, {
    method: 'POST',
    headers: { 'Authorization': `Bot ${env.DISCORD_BOT_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'dea',
      description: 'Tanya ke Dea AI',
      options: [{ name: 'pertanyaan', description: 'Apa yang mau ditanya?', type: 3, required: true }]
    })
  });
  const text = await res.text();
  return new Response('Register Guild: ' + res.status + ' ' + text, { status: 200 });
}
