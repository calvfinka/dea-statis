function hexToBytes(hex) {
  const clean = hex.trim();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const signature = request.headers.get('x-signature-ed25519');
  const timestamp = request.headers.get('x-signature-timestamp');
  const body = await request.text();

  if (!signature || !timestamp || !env.DISCORD_PUBLIC_KEY) {
    return new Response('Missing signature or key', { status: 401 });
  }

  try {
    const key = await crypto.subtle.importKey(
      'raw',
      hexToBytes(env.DISCORD_PUBLIC_KEY),
      { name: 'Ed25519' },
      false,
      ['verify']
    );
    const valid = await crypto.subtle.verify(
      { name: 'Ed25519' },
      hexToBytes(signature),
      new TextEncoder().encode(timestamp + body),
      hexToBytes(env.DISCORD_PUBLIC_KEY) // dummy, will be replaced below
    ).catch(() => false);
    // verify yang bener:
    const isValid = await crypto.subtle.verify(
      { name: 'Ed25519' },
      hexToBytes(signature),
      new TextEncoder().encode(timestamp + body),
      key
    ).catch(() => false);
    if (!isValid) return new Response('Bad signature', { status: 401 });
  } catch (e) {
    return new Response('Verify error: ' + e.message, { status: 401 });
  }

  const interaction = JSON.parse(body);
  if (interaction.type === 1) {
    return Response.json({ type: 1 });
  }
  if (interaction.type === 2 && interaction.data?.name === 'dea') {
    const q = interaction.data.options?.[0]?.value || 'hi';
    return Response.json({ type: 4, data: { content: `Halo! Kamu nanya: "${q}"` } });
  }
  return Response.json({ type: 4, data: { content: 'Perintah ga dikenal' } });
}

export async function onRequestGet() {
  return new Response('Dea Pages siap, pake POST ya!', { status: 405 });
}
