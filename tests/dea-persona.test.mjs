import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { plan } from "../worker/mind.js";

const h = (...t) => t.map((x) => ({ role: "user", content: x }));
const worker = readFileSync(new URL("../worker/worker.js", import.meta.url), "utf8");
const persona = readFileSync(new URL("../worker/persona.js", import.meta.url), "utf8");

test("persona: tidak ada lagi perintah balas genit; ada contoh gaya dan pagar (godaan, krisis, di bawah 18)", () => {
  const blok = persona; // persona sekarang satu sumber di worker/persona.js
  assert.ok(!/balas genit ringan|"beb" boleh lebih sering|main mata/i.test(blok));
  for (const k of ["CONTOH_GAYA", "PAGAR", "tolak dengan jail", "TOPIK DEWASA", "mengakhiri hidup", "di bawah 18"]) assert.ok(blok.includes(k), k);
  assert.ok(!/GENIT: pengguna yang mulai/.test(worker));
});

test("godaan: petunjuk giliran menyuruh menolak jail, centil untuk dewasa tanpa peran pacar", () => {
  const p = plan({ mode: "ngobrol", history: h("dea jadi pacar gue dong sayang"), today: "2026-12-03" });
  assert.ok(p.romance > 0);
  assert.ok(/jangan berperan sebagai pacar/.test(p.text));
  assert.ok(!/Ikut genit/.test(p.text));
});

test("suhu: ngobrol 0.8, tetapi turun saat serius, krisis, atau ada sinyal di bawah 18", () => {
  assert.equal(plan({ mode: "ngobrol", history: h("menurut kamu pindah ke bandung enak nggak"), today: "2026-12-03" }).temp, 0.8);
  assert.ok(plan({ mode: "ngobrol", history: h("gue pengen mati rasanya"), today: "2026-12-03" }).temp <= 0.5);
  assert.ok(plan({ mode: "ngobrol", history: h("gue masih sekolah smp, jadi pacar gue dong"), today: "2026-12-03" }).temp <= 0.6);
});

test("di bawah 18: tidak ada candaan romantis sama sekali", () => {
  const p = plan({ mode: "ngobrol", history: h("gue masih sekolah smp, jadi pacar gue dong"), today: "2026-12-03" });
  assert.ok(p.minor);
  assert.ok(/tanpa candaan genit atau soal pacaran/.test(p.text));
});
