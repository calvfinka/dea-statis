/* Memasang fitur Saran Lanjutan: tambah <script> di index.html dan blok CSS di css/style.css. Aman diulang. Jalankan dari akar repo: node terapkan-lanjut.mjs */
import { readFileSync, writeFileSync } from "node:fs";
let html = readFileSync("index.html", "utf8");
if (html.includes("js/lanjut.js")) console.log("index.html: sudah terpasang, dilewati.");
else {
  const anchor = '  <script src="js/thread.js?v=19"></script>\n';
  const n = html.split(anchor).length - 1;
  if (n !== 1) { console.error("GAGAL: baris <script> thread.js ditemukan " + n + "x (harus 1x), mungkin nomor ?v= berubah. Tidak ada file yang diubah."); process.exit(1); }
  html = html.replace(anchor, () => anchor + '  <script src="js/lanjut.js?v=2"></script>\n');
  writeFileSync("index.html", html);
  console.log("index.html: skrip lanjut.js dipasang.");
}
let css = readFileSync("css/style.css", "utf8");
if (css.includes("Saran Lanjutan")) console.log("css/style.css: sudah terpasang, dilewati.");
else { writeFileSync("css/style.css", css.replace(/\s*$/, "\n") + readFileSync(new URL("./css-tambahan.css", import.meta.url), "utf8")); console.log("css/style.css: blok CSS ditambahkan."); }
console.log("Selesai.");
