// node scripts/contoh-suara.mjs  (butuh env GEMINI_API_KEY dan GOOGLE_TTS_API_KEY)
import { writeFileSync } from 'node:fs';
import { geminiSuara, chirpSuara } from '../worker/suara.js';
const teks = 'Hai! Aku Dea. Hari ini cerah banget, ya. Mau aku bantu cari acara seru buat akhir pekan?';
for (const buat of [geminiSuara, chirpSuara]) {
  const a = await buat(process.env, teks);
  if (!a) { console.log(buat.name, 'gagal (cek key)'); continue; }
  writeFileSync(`contoh-${a.mesin}.${a.ext}`, a.bytes);
  console.log('jadi:', `contoh-${a.mesin}.${a.ext}`);
}
