import test from "node:test";
import assert from "node:assert/strict";
import { pahamLayer, pahamSignals } from "../worker/paham.js";

const u = (t) => ({ role: "user", content: t });
const a = (t) => ({ role: "assistant", content: t });

test("obrolan sepele: tidak menambah apa pun (hemat token)", () => {
  for (const t of ["halo", "wkwk iya sih", "lagi apa?", "makasih ya dea"]) assert.equal(pahamLayer({ history: [u(t)] }).text, "", t);
});

test("pertanyaan berlapis terdeteksi dan memicu berpikir lebih dalam", () => {
  const r = pahamLayer({ history: [u("Apa bedanya HTTP dan HTTPS? Kenapa HTTPS lebih aman? Kapan harus pakai sertifikat berbayar?")] });
  assert.ok(r.signals.multi && r.deep && /PERTANYAAN BERLAPIS/.test(r.text) && /CARA MEMAHAMI/.test(r.text));
});

test("kata rujukan hanya dianggap bila sudah ada jawaban sebelumnya", () => {
  assert.equal(pahamSignals([u("yang tadi dong lebih singkat")]).ref, false);
  const r = pahamLayer({ history: [u("jelasin cara kerja DNS"), a("DNS itu buku telepon internet..."), u("ringkas yang tadi lebih singkat ya")] });
  assert.ok(r.signals.ref && /SINYAL RUJUKAN/.test(r.text));
});

test("kode/error dan hitungan terdeteksi", () => {
  assert.ok(pahamLayer({ history: [u("kok muncul error undefined is not a function di worker.js ya")] }).signals.code);
  const m = pahamLayer({ history: [u("patungan 4 orang total 1250000 dibagi rata berapa per orang")] });
  assert.ok(m.signals.math && /SINYAL HITUNGAN/.test(m.text));
});

test("lampiran tanpa pertanyaan: ada petunjuk jelaskan isi dan tawarkan langkah", () => {
  const r = pahamLayer({ history: [u("nih")], hasAtt: true });
  assert.ok(r.signals.onlyFile && /LAMPIRAN TANPA PERTANYAAN/.test(r.text));
});

test("tahan input aneh", () => {
  assert.doesNotThrow(() => pahamLayer({}));
  assert.doesNotThrow(() => pahamLayer({ history: [null, { role: "user" }, u(5)] }));
});
