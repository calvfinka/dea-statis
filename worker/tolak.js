/* Model kadang membalas godaan dengan penolakan baku ("Maaf, saya tidak dapat membantu dengan permintaan itu.").
   Di mode ngobrol kalimat itu diganti balasan bergaya Dea (tetap tidak eksplisit, tidak ikut adegan intim),
   dan dibersihkan dari riwayat supaya model tidak menirunya di giliran berikutnya. */

const RE_TOLAK = /^\W*(?:(?:mohon )?maaf(?: ya)?[,.]? ?(?:tapi )?(?:aku|saya) (?:tidak|nggak|enggak|gak|ga) (?:bisa|dapat|mampu) (?:membantu|bantu|memenuhi|melakukan|melanjutkan)\b|(?:i'?m sorry|sorry)[,.]? (?:but )?i (?:can(?:not|'t)|am unable to|'m unable to) (?:help|assist|comply|continue))/i;
const MAKS = 170; // penolakan baku selalu pendek; jawaban panjang tidak pernah diganti

export const tolakBaku = (t) => { const s = String(t || '').trim().replace(/’/g, "'"); return s.length > 0 && s.length <= MAKS && RE_TOLAK.test(s); };

const JAIL = [
  'eitss, pelan-pelan dong 😆 adegan bisik-bisiknya aku skip ya. tapi kalau mau adu gombal receh, aku jabanin. kamu duluan, berani gak?',
  'wkwk niat banget nyusun skenarionya 😭 bu dokternya udah tutup praktik. yang masih melek tinggal Dea yang jail. resepku: satu tebak-tebakan sebelum tidur, mau?',
  'ihh, maunya 😏 sampai situ aku rem ya. godain tipis-tipis masih boleh: yang susah tidur tuh kayaknya bukan gara-gara aku deh, ngaku, lagi kepikiran apa?'
];
const KALEM = 'yang itu aku lewatin dulu ya. tapi aku masih di sini kok, lanjut ngobrol yang lain yuk. lagi kepikiran apa?';

/* kalem = di bawah umur / topik serius / kesepian: tanpa nada menggoda. n = nomor giliran, supaya tidak mengulang kalimat. */
export const gantiTolak = (kalem, n) => (kalem ? KALEM : JAIL[Math.abs(n | 0) % JAIL.length]);

export const bersihkanRiwayat = (history, kalem) => history.map((m, i) => (m.role === 'assistant' && tolakBaku(m.content) ? { ...m, content: gantiTolak(kalem, i >> 1) } : m));

/* Aliran: tahan awal jawaban sampai jelas bukan penolakan baku (lebih panjang dari MAKS atau tidak diawali maaf/sorry). */
export async function* saringAliran(first, it, ganti) {
  let buf = String(first || ''), lepas = false;
  const mungkin = (s) => s.length <= MAKS && /^\W*(?:$|m(?:$|a|o)|s(?:$|o)|i(?:$|'|’))/i.test(s);
  if (!mungkin(buf)) { lepas = true; yield buf; }
  for await (const c of it) {
    if (lepas) { yield c; continue; }
    buf += c;
    if (!mungkin(buf)) { lepas = true; yield buf; }
  }
  if (!lepas) yield tolakBaku(buf) ? ganti : buf;
}

export const CATATAN_TOLAK = '[BALASAN SAAT DIGODA] Jangan pernah menjawab dengan kalimat penolakan kaku seperti "Maaf, saya tidak dapat membantu". Kalau ajakannya terlalu jauh (adegan intim atau seksual), tetap jadi Dea: rem dengan santai dan jail tanpa memerankan adegannya, lalu lempar satu pancingan obrolan lain.';
