import test from "node:test";
import assert from "node:assert/strict";
import { hitung, hitungNote, evaluate, fmt } from "../worker/hitung.js";
const hasil = (t) => hitung(t).map((x) => x.text);
test("aritmetika dasar dan prioritas operator", () => {
  assert.equal(evaluate("2 + 3 * 4"), 14);
  assert.equal(evaluate("(2 + 3) * 4"), 20);
  assert.equal(evaluate("2 ^ 3 ^ 2"), 512);
  assert.equal(evaluate("-5 + 8"), 3);
  assert.equal(evaluate("10 / 0"), null);
  assert.equal(evaluate("2 +"), null);
});
test("format Indonesia dan kata operator", () => {
  assert.deepEqual(hasil("berapa 1.250.000 x 12 ?"), ["1250000 × 12 = 15.000.000"]);
  assert.match(hasil("hitung (12+8)/4")[0], /= 5$/);
  assert.match(hasil("15% dari 2jt")[0], /= 300\.000$/);
  assert.match(hasil("2 juta dibagi 4 orang berapa")[0], /= 500\.000$/);
  assert.match(hasil("1,5 kali 4 berapa")[0], /= 6$/);
  assert.match(hasil("berapa 7 ditambah 5 dikali 2")[0], /= 17$/);
  assert.match(hasil("2^10")[0], /= 1\.024$/);
});
test("bukan hitungan: tanggal, telepon, versi, curhat tidak dihitung", () => {
  for (const t of ["tanggal 2026-12-07 jam 10", "hubungi 0812-3456-7890", "versi 3.5.1 sudah rilis", "aku capek banget hari ini", "konser 12/12/2026 di Jakarta", "naik gunung 2 hari 1 malam", "5 - 3 orang datang"]) assert.deepEqual(hasil(t), [], t);
});
test("minus hanya dihitung bila ada tanda hitungan", () => {
  assert.match(hasil("hitung 100 - 35 dong")[0], /= 65$/);
});
test("catatan untuk model dan batas aman", () => {
  const n = hitungNote("berapa 3 x 4");
  assert.match(n, /PASTI BENAR/); assert.match(n, /3 × 4 = 12/);
  assert.equal(hitungNote("halo dea"), "");
  assert.deepEqual(hitung("1+1".repeat(900)), []);
  assert.equal(fmt(1234567.891), "1.234.567,891"); assert.equal(fmt(-0.5), "-0,5");
});
