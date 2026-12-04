// src/discord.js - Dea AI buat Discord
// Copy-paste aja, jangan diubah-ubah

function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
  }
  return bytes;
}

async function verifyDiscord(body, signature, timestamp, publicKeyHex) {
  try {
    const key = await crypto.subtle.importKey(
      'raw',
      hexToBytes(publicKeyHex),
      { name: 'Ed25519' },
      false,
      ['verify']
    );
    return await crypto.subtle.verify(
      'Ed25519',
      hexToBytes(signature),
      new TextEncoder().encode(timestamp + body),
      key
    );
  } catch {
    return false;
  }
}

export async function handleDiscord(request, env) {
  const signature = request.headers.get('x-signature-ed25519');
  const timestamp = request.headers.get('x-signature-timestamp');
  const body = await request.text();

  const isValid = await verifyDiscord(body, signature, timestamp, env.DISCORD_PUBLIC_KEY);
  if (!isValid) {
    return new Response('Bad signature', { status: 401 });
  }

  const interaction = JSON.parse(body);

  // 1 = PING dari Discord pas save URL
  if (interaction.type === 1) {
    return Response.json({ type: 1 });
  }

  // 2 = Slash Command
  if (interaction.type === 2) {
    const namaCommand = interaction.data.name;
    const pertanyaan = interaction.data.options?.[0]?.value || 'hi';

    if (namaCommand === 'dea') {
      return Response.json({
        type: 4,
        data: {
          content: `Halo beb! Kamu nanya: "${pertanyaan}"\n\nDea lagi mikir nih... 🎵\nNanti di sini Dea bakal jawab pake GWM Search konser, tunggu update berikutnya ya!`
        }
      });
    }
  }

  return Response.json({
    type: 4,
    data: { content: 'Perintah ga dikenal beb' }
  });
}
