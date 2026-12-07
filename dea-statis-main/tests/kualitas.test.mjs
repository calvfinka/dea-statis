/* Uji kualitas OFFLINE (tanpa jaringan): node --test tests/kualitas.test.mjs
   Uji online (memanggil Worker sungguhan): node scripts/uji-kualitas.mjs */
import test from "node:test";
import assert from "node:assert/strict";
import { plan } from "../worker/mind.js";
import { SOAL } from "./kualitas/soal.mjs";

const hist = (t) => t.map((x) => ({ role: "user", content: x }));

test("soal emas: id unik dan lengkap", () => {
  assert.equal(new Set(SOAL.map((s) => s.id)).size, SOAL.length);
  for (const s of SOAL) assert.ok(s.tanya && s.tanya.length && Array.isArray(s.cek), s.id);
});

for (const s of SOAL) {
  test("domain/pencarian: " + s.id, () => {
    const p = plan({ mode: "ngobrol", history: hist(s.tanya), today: "2026-12-04" });
    assert.equal(p.domain, s.domain, "domain");
    if (typeof s.fresh === "boolean") assert.equal(!!p.freshNet, s.fresh, "pencarian internet");
    if (s.domain) assert.ok(/PEDOMAN DOMAIN/.test(p.text), "pedoman domain tertempel");
    else assert.ok(!/PEDOMAN DOMAIN/.test(p.text), "obrolan umum tanpa pedoman domain");
  });
  if (typeof s.abstrak === "boolean") {
    test("pertanyaan umum vs curhat: " + s.id, () => {
      const p = plan({ mode: "ngobrol", history: hist(s.tanya), today: "2026-12-04" });
      assert.equal(p.abstract, s.abstrak, "abstrak");
      assert.equal(p.lonely, s.lonely, "sinyal kesepian");
      assert.equal(/PERTANYAAN UMUM/.test(p.text), s.abstrak, "petunjuk pertanyaan umum");
      assert.equal(/Akui dan validasi perasaannya/.test(p.text), !s.abstrak, "mode empati");
    });
  }
  if (s.mood) {
    // Pembacaan emosi: bila gagal, tampil sebagai TODO (tidak menggagalkan CI) supaya jadi daftar perbaikan kepekaan.
    test("emosi terbaca: " + s.id, { todo: false }, () => {
      const p = plan({ mode: "ngobrol", history: hist(s.tanya), today: "2026-12-04" });
      assert.equal(p.mood, s.mood);
    });
  }
}
