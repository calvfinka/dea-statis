import test from "node:test";
import assert from "node:assert/strict";

/* DOM tiruan secukupnya: attach.js hanya butuh createElement, getElementById, body, dan addEventListener. */
const handlers = {};
const mk = () => { const e = { children: [], classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, has(c) { return this._s.has(c); } },
  appendChild(c) { this.children.push(c); return c; }, setAttribute() {}, addEventListener() {}, remove() {}, click() {}, style: {} }; return e; };
const forms = { "demo-form": Object.assign(mk(), { parentNode: { insertBefore() {} } }), "h-plus": mk() };
forms["chat-form"] = Object.assign(mk(), { parentNode: { insertBefore() {} } }); forms["c-plus"] = mk();
globalThis.window = globalThis;
globalThis.document = { body: mk(), getElementById: (id) => forms[id] || null, querySelector: () => null, createElement: () => mk(),
  addEventListener: (n, f, cap) => { (handlers[n] = handlers[n] || []).push(f); } };
await import("../js/attach.js");
const fire = (n, e) => { e.preventDefault = () => { e._p = true; }; (handlers[n] || []).forEach((f) => f(e)); return e; };
const txt = (name, body, size) => ({ name, type: "text/plain", size: size == null ? body.length : size, text: async () => body });
const dt = (files, types = ["Files"]) => ({ types, files });
const tunggu = () => new Promise((r) => setTimeout(r, 20));

test("fmtSize: B, KB, MB dengan koma desimal", () => {
  const f = window.DeaAttach.fmtSize;
  assert.equal(f(500), "500 B"); assert.equal(f(2048), "2 KB"); assert.equal(f(1572864), "1,5 MB");
});

test("seret-lepas: berkas teks masuk sebagai lampiran; gerak seret tanpa berkas diabaikan", async () => {
  assert.equal(fire("dragover", { dataTransfer: dt([], ["text/plain"]) })._p, undefined);
  assert.equal(fire("dragover", { dataTransfer: dt([txt("a.txt", "x")]) })._p, true);
  fire("dragenter", { dataTransfer: dt([txt("a.txt", "x")]) });
  assert.ok(document.body.classList.has("att-drag"));
  const e = fire("drop", { dataTransfer: dt([txt("cerita.txt", "halo dunia")]) });
  assert.equal(e._p, true); assert.ok(!document.body.classList.has("att-drag"));
  await tunggu();
  const out = window.DeaAttach.take();
  assert.deepEqual(out, [{ type: "text", text: "halo dunia", name: "cerita.txt" }]); // tidak ada kolom tambahan yang ikut terkirim
  assert.deepEqual(window.DeaAttach.take(), []);
});

test("tempel: berkas dari clipboard masuk; tempel teks biasa tidak dicegat", async () => {
  assert.equal(fire("paste", { clipboardData: { files: [] } })._p, undefined);
  assert.equal(fire("paste", { clipboardData: { files: [txt("catatan.md", "isi catatan")] } })._p, true);
  await tunggu();
  assert.equal(window.DeaAttach.take()[0].text, "isi catatan");
});

test("maksimal 4 lampiran; berkas gagal tidak menghentikan yang lain", async () => {
  await window.DeaAttach.add([txt("1.txt", "a"), txt("kosong.txt", "  "), txt("2.txt", "b"), txt("3.txt", "c"), txt("4.txt", "d"), txt("5.txt", "e")]);
  assert.deepEqual(window.DeaAttach.take().map((x) => x.name), ["1.txt", "2.txt", "3.txt", "4.txt"]);
});

test("arsip ZIP ditolak tanpa merusak lampiran lain", async () => {
  await window.DeaAttach.add([{ name: "paket.zip", type: "application/zip", size: 10 }, txt("ok.txt", "isi")]);
  assert.deepEqual(window.DeaAttach.take().map((x) => x.name), ["ok.txt"]);
});
