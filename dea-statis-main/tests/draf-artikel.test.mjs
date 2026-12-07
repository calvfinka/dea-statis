import test from "node:test";
import assert from "node:assert/strict";
import "../js/draf-artikel.js";
import { keSlug as keSlugWorker } from "../worker/artikel.js";

const D = globalThis.DrafArtikel;
test("slug front-end sama persis dengan slug Worker", () => {
  for (const j of ["Jujur Saja: Aku Coba Semua AI Gratis, Kenapa Akhirnya Aku Pilih Claude + Meta AI Buat Bangun GoWithDME", "Café Ünïcode & Co.", "x", "***"]) assert.equal(D.keSlug(j), keSlugWorker(j));
});
test("tag: koma jadi daftar, maksimal 8 dan 300 karakter, tanpa duplikat", () => {
  assert.deepEqual(D.tagJadiDaftar("ai, AI, claude ,, meta ai"), ["ai", "claude", "meta ai"]);
  assert.equal(D.tagJadiDaftar(Array.from({ length: 20 }, (_, i) => "tag" + i).join(",")).length, 8);
  assert.ok(D.tagJadiDaftar(Array.from({ length: 8 }, () => "x".repeat(60)).map((s, i) => s + i).join(",")).join("|").length <= 300);
});
test("catatan AI ditambah hanya bila dicentang dan tidak dobel", () => {
  assert.equal(D.rakitBody("<p>a</p>", false), "<p>a</p>");
  const s = D.rakitBody("<p>a</p>", true);
  assert.ok(s.includes("dibantu AI")); assert.equal(D.rakitBody(s, true), s);
});
test("hitung kata dan baris", () => {
  assert.equal(D.hitungKata("<p>satu dua</p><p>tiga</p>"), 3);
  assert.deepEqual(D.barisJadiDaftar("a\n\n b \nc"), ["a", "b", "c"]);
});
