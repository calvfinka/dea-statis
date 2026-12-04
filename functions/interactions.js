export async function onRequestPost(context) {
  const { request, env } = context;
  const body = await request.json();

  // 1. Ping dari Discord
  if (body.type === 1) {
    return new Response(JSON.stringify({ type: 1 }), { headers: { 'Content-Type': 'application/json' } });
  }

  // 2. Slash command /dea
  if (body.type === 2) {
    const question = body.data.options?.[0]?.value || 'halo';
    const appId = body.application_id;
    const token = body.token;

    // Balas dulu "lagi mikir" biar ga timeout
    const deferred = new Response(JSON.stringify({ type: 5, data: { content: 'Dea lagi mikir... 🤔' } }), { headers: { 'Content-Type': 'application/json' } });

    // Jalanin AI di background
    context.waitUntil((async () => {
      try {
        const geminiRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${env.GEMINI_API_KEY}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `Kamu adalah Dea, AI assistant yang friendly, gaul, bahasa Indonesia santai. Jawab singkat max 3 kalimat. Pertanyaan user: ${question}` }] }]
          })
        });
        const geminiData = await geminiRes.json();
        let answer = geminiData.candidates?.[0]?.content?.parts?.[0]?.text || 'Duh, Dea lagi nge-blank beb, coba lagi ya.';
        // Discord max 2000 char
        if (answer.length > 1900) answer = answer.slice(0, 1900);

        await fetch(`https://discord.com/api/v10/webhooks/${appId}/${token}/messages/@original`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: answer })
        });
      } catch (e) {
        await fetch(`https://discord.com/api/v10/webhooks/${appId}/${token}/messages/@original`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: 'Error beb: ' + e.message })
        });
      }
    })());

    return deferred;
  }

  return new Response('ok');
}
