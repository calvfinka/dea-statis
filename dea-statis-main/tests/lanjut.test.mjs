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
