import test from "node:test";
import assert from "node:assert/strict";
import { domainOf, domainPlan } from "../worker/domain.js";
import { plan } from "../worker/mind.js";

const h = (...t) => t.map((x) => ({ role: "user", content: x }));
const P = (...t) => plan({ mode: "ngobrol", history: h(...t), today: "2026-12-04" });

test("domainOf: mengenali lima domain", () => {
  assert.equal(domainOf("kenapa langit biru, jelasin fisika cahayanya dong"), "sains");
  assert.equal(domainOf("cara bikin REST api pakai python gimana"), "teknologi");
  assert.equal(domainOf("aku demam tiga hari dan batuk, minum obat apa"), "medis");
  assert.equal(domainOf("menurut kamu kebijakan pajak pemerintah gimana"), "politik");
  assert.equal(domainOf("rekomendasi film dan drakor yang lagi tayang"), "hiburan");
  assert.equal(domainOf("pindah ke bandung enak nggak"), null);
});

test("pesan lanjutan pendek ikut domain pesan sebelumnya", () => {
  assert.equal(domainPlan(h("aku batuk dan demam dari kemarin", "terus gimana?")).domain, "medis");
  assert.equal(domainPlan(h("aku batuk dan demam dari kemarin", "ceritain panjang soal liburan keluarga kamu ke bali dong")).domain, null);
});

test("medis: pedoman tanda bahaya, tanpa dosis, suhu rendah, tidak memaksa pencarian", () => {
  const p = P("aku demam tiga hari dan batuk, minum obat apa");
  assert.equal(p.domain, "medis");
  assert.ok(/tanda bahaya/.test(p.text) && /tanpa angka dosis/.test(p.text));
  assert.ok(p.temp <= 0.35);
  assert.equal(p.freshNet, false);
});

test("politik: netral, dicari di internet kecuali pertanyaan konsep", () => {
  const a = P("siapa menteri keuangan sekarang, dan gimana kebijakan pajaknya");
  assert.equal(a.domain, "politik");
  assert.ok(/jangan memihak/.test(a.text));
  assert.equal(a.freshNet, true);
  assert.ok(a.temp <= 0.35);
  assert.equal(P("apa itu demokrasi, jelasin pengertian dan sejarahnya").freshNet, false);
});

test("teknologi dan hiburan: dicari hanya bila ada petunjuk waktu", () => {
  assert.equal(P("spesifikasi iphone terbaru apa aja").freshNet, true);
  assert.equal(P("cara kerja database relasional gimana").freshNet, false);
  assert.equal(P("film apa yang rilis bulan ini di bioskop").freshNet, true);
  assert.equal(P("jelasin plot film inception dong").freshNet, false);
});

test("hiburan tidak menurunkan suhu santai; obrolan umum tetap 0.85", () => {
  assert.equal(P("film apa yang seru buat ditonton bareng temen").temp, 0.85);
  assert.equal(P("menurut kamu pindah ke bandung enak nggak").temp, 0.85);
});

test("krisis dan mode non-ngobrol tidak memakai domain", () => {
  const c = P("aku demam dan batuk tapi lebih parah, aku pengen mati aja rasanya");
  assert.ok(c.crisis ? c.domain === null : true);
  const g = plan({ mode: "gunung", history: h("obat apa buat demam"), today: "2026-12-04" });
  assert.equal(g.domain, null);
  assert.ok(!/PEDOMAN DOMAIN/.test(g.text));
});
