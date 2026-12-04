import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NGOBROL_PERSONA } from "../worker/persona.js";

const baca = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("persona memuat aturan bahasa: ikut bahasa pengguna, gue/kamu hanya untuk Indonesia", () => {
  assert.ok(NGOBROL_PERSONA.includes("BAHASA\nBalas dalam bahasa yang dipakai user"));
  assert.ok(/khusus untuk bahasa Indonesia/.test(NGOBROL_PERSONA));
  assert.ok(NGOBROL_PERSONA.includes("I'm Dea, GoWithDME's AI."));
});

test("persona lama utuh: gue/kamu dan jati diri tidak berubah", () => {
  assert.ok(/Diri: "gue"/.test(NGOBROL_PERSONA));
  assert.ok(NGOBROL_PERSONA.includes("Gue Dea, AI-nya GoWithDME."));
});

test("catatan mode berpikir tidak memaksa bahasa Indonesia", () => {
  const w = baca("../worker/worker.js");
  assert.ok(!w.includes("Gaya tetap: Bahasa Indonesia santai"));
  assert.ok(w.includes("dalam bahasa yang dipakai pengguna"));
});
