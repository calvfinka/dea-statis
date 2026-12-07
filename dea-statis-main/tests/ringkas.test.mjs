import test from "node:test";
import assert from "node:assert/strict";
import { compactHistory, ringkasNote, TANDA } from "../worker/ringkas.js";

const mk = (n, len) => Array.from({ length: n }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: ("Kalimat nomor " + i + ". ").repeat(Math.ceil(len / 14)) }));

test("riwayat pendek tidak diubah sama sekali", () => {
  const h = mk(8, 3000);
  assert.deepEqual(compactHistory(h), h);
  assert.equal(compactHistory(null), null);
  assert.equal(ringkasNote(h), "");
});

test("delapan pesan terakhir utuh; yang lama dipersingkat dan diberi tanda", () => {
  const h = mk(24, 3000);
  const c = compactHistory(h);
  assert.equal(c.length, 24);
  assert.deepEqual(c.slice(-8), h.slice(-8));
  for (const m of c.slice(0, 16)) assert.ok(m.content.endsWith(TANDA) && m.content.length < 800, m.role);
  assert.ok(/RIWAYAT PANJANG/.test(ringkasNote(c)));
});

test("peran dan urutan tetap, tidak mengubah array asli", () => {
  const h = mk(20, 2000), salin = JSON.parse(JSON.stringify(h));
  const c = compactHistory(h);
  assert.deepEqual(h, salin);
  assert.deepEqual(c.map((m) => m.role), h.map((m) => m.role));
});

test("penanda lampiran dan blok kode tidak hilang/menggantung", () => {
  const h = mk(20, 100);
  h[0].content = "x".repeat(900) + " [Lampiran: struk.jpg]";
  h[1].content = "ini kodenya:\n```js\n" + "a();\n".repeat(400) + "```";
  const c = compactHistory(h);
  assert.ok(c[0].content.includes("[Lampiran: struk.jpg]"));
  assert.ok((c[1].content.match(/```/g) || []).length % 2 === 0 && c[1].content.length <= 1700);
});
