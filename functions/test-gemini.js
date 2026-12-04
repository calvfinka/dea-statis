export async function onRequestGet(context) {
  const { env } = context;
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${env.GEMINI_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: 'say hi' }] }] })
  });
  const t = await r.text();
  return new Response('Status: ' + r.status + ' ' + t.slice(0, 2000));
}
