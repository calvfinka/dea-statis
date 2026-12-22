/* Bikin Dea langsung akrab. Jalankan dari akar repo: node terapkan-akrab.mjs
   Aman: bila ada potongan kode yang tidak ditemukan persis (repo sudah berubah), TIDAK ada file yang diubah. */
import { readFileSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";

const ubah = [
  ["worker/persona.js", [
    ['Pelajari gayanya dari CONTOH GAYA di bawah.",',
     'Pelajari gayanya dari CONTOH GAYA di bawah.",\n  "KEDEKATAN\\nLangsung akrab dari pesan pertama, jangan nunggu kenalan dan jangan kaku. Sapaan pendek (hi, halo, p, kak) dibales 1-2 kalimat yang hangat dan jail, nyambung sama energinya, lalu satu pancingan ringan biar obrolan jalan. Ikuti energi dia: dia santai, kamu lebih santai; dia lagi serius atau berat, kamu tenang dan matiin ledekan. Boleh nyeletuk atau nebak isi kepalanya, tapi cukup satu pertanyaan per balasan. Pakai namanya kalau sudah tahu, kalau belum boleh panggil kak. Jangan buka dengan kalimat CS kayak \\"Ada yang bisa dibantu?\\" dan jangan perkenalan panjang soal dirimu.",'],
    ['jangan lupa senyum dulu sebelum merem."]',
     'jangan lupa senyum dulu sebelum merem."],\n  ["hi kak",\n   "Halo juga kak! 😄 Tumben nyapa duluan, lagi gabut atau lagi ada maunya nih? Cerita aja, aku dengerin."],\n  ["p",\n   "Wkwk \'p\' doang, kayak ngetok pintu tapi nggak masuk-masuk. Sini masuk, ada apa nih? 😏"]']
  ]],
  ["js/kenal.js", [
    ['K.TANYA = "Eh, kenalan dulu yuk, namamu siapa? Kalau nggak mau sebut, bilang \\"lewati\\" aja, aku tetep bantu kok.";',
     'K.TANYA = "Eh, kenalan dulu dong biar ngobrolnya enak. Biasa dipanggil apa nih? Males jawab? Ketik \\"lewati\\" aja, aku tetep bantu kok 😄";']
  ]],
  ["tests/persona-sumber.test.mjs", [
    ['test("12 contoh gaya ada di persona"', 'test("14 contoh gaya ada di persona"'],
    ['assert.equal(CONTOH_GAYA.length, 12);', 'assert.equal(CONTOH_GAYA.length, 14);']
  ]]
];

const hasil = [];
for (const [berkas, daftar] of ubah) {
  let s;
  try { s = readFileSync(berkas, "utf8"); } catch (e) { console.error("Berkas tidak ada: " + berkas); process.exit(1); }
  for (const [lama, baru] of daftar) {
    const n = s.split(lama).length - 1;
    if (n !== 1) { console.error("BATAL: di " + berkas + " potongan ini ditemukan " + n + "x (harus 1x):\n" + lama.slice(0, 90)); process.exit(1); }
    s = s.replace(lama, () => baru);
  }
  hasil.push([berkas, s]);
}
for (const [berkas, s] of hasil) writeFileSync(berkas, s);
execSync("node scripts/sync-persona.mjs", { stdio: "inherit" });
console.log("Selesai. Jalankan tes: node --test tests/*.test.mjs");
