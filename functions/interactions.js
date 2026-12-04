function hexToBytes(hex) {
  const c = hex.trim();
  const out = new Uint8Array(c.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(c.slice(i*2, i*2+2), 16);
  return out;
}
export async function onRequestPost(context) {
  const { request, env } = context;
  const sig = request.headers.get('x-signature-ed25519');
  const ts = request.headers.get('x-signature-timestamp');
  const body = await request.text();
  try {
    const key = await crypto.subtle.importKey('raw', hexToBytes(env.DISCORD_PUBLIC_KEY), { name: 'Ed25519' }, false, ['verify']);
    const ok = await crypto.subtle.verify({ name: 'Ed25519' }, key, hexToBytes(sig), new TextEncoder().encode(ts + body));
    if (!ok) return new Response('Bad signature', { status: 401 });
  } catch { return new Response('Verify error', { status: 401 }); }
  const j = JSON.parse(body);
  if (j.type === 1) return Response.json({ type: 1 });
  if (j.type === 2 && j.data?.name === 'dea') {
    const q = j.data.options?.[0]?.value || 'hi';
    return Response.json({ type: 4, data: { content: `Halo! Kamu nanya: "${q}"` } });
  }
  return Response.json({ type: 4, data: { content: 'Perintah ga dikenal' } });
}
export async function onRequestGet() {
  return new Response('Dea Pages siap, pake POST ya!', { status: 405 });
}
