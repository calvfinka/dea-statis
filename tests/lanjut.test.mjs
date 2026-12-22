import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

function muat() {
  const win = {};
  vm.runInNewContext(readFileSync(new URL("../js/lanjut.js", import.meta.url), "utf8"), { window: win, document: {} });
  return win.DeaLanjut;
}
const panjang = (s) => s + " " + "Penjelasan tambahan yang cukup panjang untuk lolos batas minimal. ".repeat(3);

test("jawaban kode: saran tentang kode, maksimal 3, tanpa dobel", () => {
  const L = muat();
  const r = L.pilih("kenapa error?", panjang("Ini perbaikannya:\n```js\nfoo();\n```"), "id");
  assert.ok(r.length >= 2 && r.length <= 3 && /kode|bug/i.test(r.join(" ")));
  assert.equal(new Set(r).size, r.length);
});

test("jawaban berisi hitungan: saran hitung ulang / tabel", () => {
  const r = muat().pilih("patungan berapa per orang", panjang("Totalnya Rp 1.250.000, dibagi 4 jadi Rp 312.500 per orang."), "id");
  assert.ok(/Hitung ulang/.test(r[0]));
});

test("jawaban bersumber [n] dan berlangkah punya saran yang sesuai", () => {
  const L = muat();
  assert.ok(/belum pasti/.test(L.pilih("apa itu X", panjang("X adalah hal begini [1] dan begitu [2]."), "id")[0]));
  assert.ok(/checklist/.test(L.pilih("cara bikin Y", panjang("Langkahnya:\n1. Siapkan\n2. Campur\n3. Panggang"), "id")[0]));
});

test("tanpa saran: jawaban pendek, obrolan perasaan, atau krisis", () => {
  const L = muat();
  assert.equal(L.pilih("halo", "Halo juga!", "id").length, 0);
  assert.equal(L.pilih("aku sedih banget hari ini", panjang("Aku dengerin ya."), "id").length, 0);
  assert.equal(L.pilih("rasanya mau mengakhiri hidup", panjang("Tetap di sini."), "id").length, 0);
});

test("bahasa Inggris dipakai bila tampilan en; selain itu Indonesia", () => {
  const L = muat();
  assert.ok(/Explain/.test(L.pilih("what is Z", panjang("Z is a thing that works like this."), "en").join(" ")));
  assert.ok(/Jelaskan/.test(L.pilih("apa itu Z", panjang("Z adalah hal yang bekerja seperti ini."), "xx").join(" ")));
});

test("input aneh tidak membuat galat", () => {
  const L = muat();
  assert.doesNotThrow(() => { L.pilih(null, undefined, "id"); L.pilih(5, {}, "en"); });
});

/* ---- saran yang nyambung dengan isi jawaban (bukan cuma bentuknya) ---- */
const TANYA_DEPLOY = "dea, jelasin dong kenapa tiap aku buka codespace suka refresh ulang, terus aku harus deploy ulang ke github, bisa gak sih ada tombol deploy di panel admin?";
const JAWAB_DEPLOY = [
  "Aduh, udah kebayang deh gimana rasanya.",
  "**Kenapa Codespace suka refresh?**",
  "1. **Idle timeout** – Kalau nggak ada aktivitas, container di-restart.",
  "2. **Resource limit** – Kalau proses ngabisin limit, container di-spin ulang.",
  "**Mau tombol deploy di panel admin?**",
  "- Tambahin endpoint API yang trigger GitHub Actions lewat **workflow_dispatch**.",
  "- Di panel admin, pasang tombol yang panggil endpoint itu (misal `POST /api/deploy`).",
  "- Kalau nggak mau repot ngoding, ada layanan seperti **Vercel** atau **Netlify** yang nyediain tombol Deploy.",
  "**GitHub Actions**: buat workflow yang jalan tiap ada push ke main, jadi deploy otomatis lewat GitHub Actions."
].join("\n");

test("jawaban deploy: saran menyebut Vercel/Netlify dan ajakan kerjain bareng, bukan cuma saran generik", () => {
  const r = muat().pilih(TANYA_DEPLOY, JAWAB_DEPLOY, "id");
  assert.ok(r.length >= 2 && r.length <= 3);
  assert.ok(r.some((s) => /Vercel/.test(s) && /Netlify/.test(s)), "harus ada saran membandingkan Vercel dan Netlify: " + r.join(" | "));
  assert.ok(r.some((s) => /kerjain bareng/.test(s)), "pertanyaan 'bisa gak' + langkah: ajak kerjain bareng: " + r.join(" | "));
  assert.equal(new Set(r).size, r.length);
});

test("istilah dari teks tebal/kode dipakai; kata kode biasa dan judul berakhiran ? tidak", () => {
  const r = muat().pilih("apa itu webhook", panjang("Intinya **Webhook Relay** dipakai bbareng `deploy` dan **Apa itu X?** lalu **Webhook Relay** lagi."), "id");
  assert.ok(r.some((s) => /Webhook Relay/.test(s)), r.join(" | "));
  assert.ok(!r.some((s) => /deploy|Apa itu X/.test(s)), r.join(" | "));
});

test("kode bernama fungsi/jalur dapat saran 'contohin cara pakai'; bahasa Inggris ikut", () => {
  const L = muat();
  assert.ok(/Contohin cara pakai persistedFolders/.test(L.pilih("gimana", panjang("Set `persistedFolders` biar folder tetap ada."), "id").join(" | ")));
  assert.ok(/Show me how to use persistedFolders/.test(L.pilih("how", panjang("Set `persistedFolders` to keep folders."), "en").join(" | ")));
});

test("tanpa istilah yang jelas: perilaku lama tetap (tidak ada saran topik)", () => {
  const r = muat().pilih("apa itu Z", panjang("Z adalah hal yang bekerja seperti ini."), "id");
  assert.deepEqual(Array.from(r), ["Jelaskan lebih sederhana", "Kasih contoh nyata"]);
});

test("obrolan santai: saran ikut topik; topik tak dikenal tanpa saran", () => {
  const L = muat(), p = (t) => t + " " + "lorem ipsum ".repeat(20);
  const r = L.pilih("mobile Legends brother", p("Mobile Legends lagi? Udah pilih hero favorit?"), "id");
  assert.ok(r.some((s) => /hero/.test(s)) && !r.some((s) => /sederhana/.test(s)), r.join(" | "));
  assert.equal(L.pilih("oke deh", p("Sip, santai aja."), "id").length, 0);
});
