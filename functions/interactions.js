export async function onRequestPost(context) {
  const { request, env } = context;
  const signature = request.headers.get('x-signature-ed25519');
  const timestamp = request.headers.get('x-signature-timestamp');
  const body = await request.text();

  // Verify
  try {
    const keyHex = env.DISCORD_PUBLIC_KEY;
    const keyBytes = new Uint8Array(keyHex.match(/.{1,2}/g).map(b => parseInt(b, 16)));
    const sigBytes = new Uint8Array(signature.match(/.{1,2}/g).map(b => parseInt(b, 16)));
    const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'Ed25519' }, false, ['verify']);
    const valid = await crypto.subtle.verify('Ed25519', sigBytes, new TextEncoder().encode(timestamp + body), key);
    if (!valid) return new Response('Bad signature', { status: 401 });
  } catch { return new Response('Verify error', { status: 401 }); }

  const interaction = JSON.parse(body);
  if (interaction.type === 1) {
    return Response.json({ type: 1 });
  }
  if (interaction.type === 2 && interaction.data.name === 'dea') {
    const q = interaction.data.options?.[0]?.value || 'hi';
    return Response.json({ type: 4, data: { content: `Halo beb! Kamu nanya: "${q}"\n\nDea lagi mikir nih... 🎵` } });
  }
  return Response.json({ type: 4, data: { content: 'Perintah ga dikenal beb' } });
}

export async function onRequestGet() {
  return new Response('Dea Pages siap beb, pake POST ya!', { status: 405 });
}
