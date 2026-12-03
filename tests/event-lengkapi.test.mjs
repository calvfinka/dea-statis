import test from "node:test";
import assert from "node:assert/strict";
import { kolomKosong, samaEvent, periksa, buildLengkapi, bersihTautan } from "../worker/event-lengkapi.js";

const today = "2026-12-02";
const e = { id: 7, title: "Bandung Night Market", city: "Bandung", category: "festival", event_date: "2026-12-12", end_date: "", organizer: "", price_label: "Info menyusul", lineup: "", genre: "", description: "pendek", ticket_url: "", source_ig: "" };
const TEKS = "Bandung Night Market 12 Desember 2026 Lapangan Gasibu Bandung HTM Rp 25.000 Penyelenggara Komunitas Kota Hits Live music Hindia Perunggu instagram.com/kotahits tiket di loket";
const sumber = { title: "Bandung Night Market 2026", url: "https://contoh.id/bnm", snippet: TEKS, page: { text: TEKS, ld: [], image: "", ticket: "" } };
const gaya = { emoji: false, descMed: 250, descMin: 100, descMax: 600, lineupSep: ", ", spasiRp: false, gratis: "Gratis", mulai: "Mulai ", pemisah: " - " };

test("kolomKosong: hanya kolom kosong, 'menyusul' dan deskripsi pendek dihitung kosong", () => {
  const k = kolomKosong(e);
  for (const x of ["organizer", "price_label", "lineup", "description", "ticket_url", "source_ig", "end_date", "poster_url"]) assert.ok(k.includes(x), x);
  assert.ok(!k.includes("genre")); // genre hanya untuk konser
  assert.deepEqual(kolomKosong({ ...e, organizer: "A", price_label: "Rp1.000", lineup: "X", description: "x".repeat(60), ticket_url: "https://a.id", source_ig: "a", end_date: "2026-12-13", poster_url: "https://a.id/p.jpg" }), []);
  assert.deepEqual(kolomKosong({ ...e, organizer: "A", price_label: "Rp1.000", lineup: "X", description: "x".repeat(60), ticket_url: "https://a.id", source_ig: "a", end_date: "2026-12-13" }), ["poster_url"]);
});
test("kolomKosong: pameran tanpa lineup/genre", () => {
  const k = kolomKosong({ ...e, category: "pameran" });
  assert.ok(!k.includes("lineup") && !k.includes("genre"));
});
test("samaEvent: butuh judul DAN tanggal tertulis", () => {
  assert.ok(samaEvent(e, sumber));
  assert.ok(!samaEvent(e, { ...sumber, snippet: TEKS.replace("12 Desember 2026", "19 Desember 2026"), page: null, title: "Bandung Night Market" }));
  assert.ok(!samaEvent(e, { ...sumber, title: "Jazz Gunung", snippet: "12 Desember 2026", page: null }));
});
test("periksa: hanya yang terbukti di sumber yang diterima", () => {
  const raw = { s: 1, organizer: "Komunitas Kota Hits", price: "Rp 25.000", lineup: "Hindia, Perunggu, Band Karangan", ig: "kotahits", end: "2026-12-13", ticket_url: "https://toko.id/palsu" };
  const r = periksa(e, ["organizer", "price_label", "lineup", "source_ig", "end_date", "ticket_url"], raw, [sumber], { gaya });
  assert.equal(r.fields.organizer.value, "Komunitas Kota Hits");
  assert.equal(r.fields.price_label.value, "Rp25.000");
  assert.equal(r.fields.lineup.value, "Hindia, Perunggu"); // "Band Karangan" tidak ada di sumber
  assert.equal(r.fields.source_ig.value, "kotahits");
  assert.ok(!r.fields.end_date); // 13 Desember tidak tertulis
  assert.ok(!r.fields.ticket_url); // tautan karangan model bukan dari daftar sumber
  assert.equal(r.fields.organizer.source, "https://contoh.id/bnm");
});
test("periksa: akun IG yang tidak tertulis ditolak; kolom yang tidak diminta tidak muncul", () => {
  const r = periksa(e, ["source_ig"], { s: 1, ig: "akunpalsu", organizer: "Komunitas Kota Hits" }, [sumber], { gaya });
  assert.deepEqual(Object.keys(r.fields), []);
});
test("buildLengkapi: alur penuh dengan pencarian dan model tiruan, tanpa sumber cocok = kosong", async () => {
  const deps = { search: async () => ({ ok: true, results: [{ title: sumber.title, url: sumber.url, snippet: TEKS }] }), page: async () => null, llm: async () => JSON.stringify({ s: 1, organizer: "Komunitas Kota Hits", price: "Rp 25.000" }) };
  const r = await buildLengkapi({ today, events: [e], style: [] }, {}, deps);
  assert.ok(r.ok);
  assert.equal(r.hasil[0].fields.organizer.value, "Komunitas Kota Hits");
  assert.ok(r.hasil[0].catatan.some((c) => /belum terbukti/.test(c)));
  const none = await buildLengkapi({ today, events: [e] }, {}, { ...deps, search: async () => ({ ok: true, results: [{ title: "Lain", url: "https://x.id/a", snippet: "tidak relevan" }] }) });
  assert.deepEqual(none.hasil[0].fields, {});
});
test("buildLengkapi: batas 4 event per permintaan, pencarian mati = galat jelas", async () => {
  const many = Array.from({ length: 9 }, (_, i) => ({ ...e, id: i + 1 }));
  const d = { search: async () => ({ ok: false, results: [] }), page: async () => null, llm: async () => "{}" };
  const r = await buildLengkapi({ today, events: many }, {}, d);
  assert.equal(r.ok, false); assert.equal(r.code, "search");
  const ok = await buildLengkapi({ today, events: many }, {}, { ...d, search: async () => ({ ok: true, results: [] }) });
  assert.equal(ok.hasil.length, 4);
});

test("bersihTautan membuang parameter pelacak dan mempertahankan yang lain", () => {
  assert.equal(bersihTautan("https://www.loket.com/event/x?utm_source=ig&fbclid=ABC&id=5#bio"), "https://www.loket.com/event/x?id=5");
  assert.equal(bersihTautan("https://a.id/e?utm_medium=social&igshid=1"), "https://a.id/e");
  assert.equal(bersihTautan("http://a.id/e"), "");
});
test("situs sendiri (gowithdme) tidak dipakai sebagai sumber", async () => {
  const own = { title: sumber.title, url: "https://gowithdme.com/event/bnm", snippet: TEKS };
  const deps = { search: async () => ({ ok: true, results: [own] }), page: async () => null, llm: async () => JSON.stringify({ s: 1, organizer: "Komunitas Kota Hits" }) };
  const r = await buildLengkapi({ today, events: [e] }, {}, deps);
  assert.deepEqual(r.hasil[0].fields, {});
});
test("judul pendek harus tertulis utuh; kota wajib tertulis", () => {
  const pendek = { ...e, title: "25/7 Festival", city: "Jakarta", event_date: "2026-12-04" };
  const lain = { title: "Rawamangun Festival 2026", url: "https://x.id/r", snippet: "Rawamangun Festival 25 Desember 2026 Jakarta festival 4 Desember 2026", page: null };
  assert.ok(!samaEvent(pendek, lain));
  const betul = { title: "25/7 Festival", url: "https://x.id/b", snippet: "25/7 Festival 4 Desember 2026 di Jakarta", page: null };
  assert.ok(samaEvent(pendek, betul));
  assert.ok(!samaEvent(pendek, { ...betul, snippet: "25/7 Festival 4 Desember 2026 di Surabaya" }));
});

import { posterAman, periksa as periksaP } from "../worker/event-lengkapi.js";
test("posterAman: hanya https, bukan logo/ikon/svg/situs buruk", () => {
  assert.equal(posterAman("https://cdn.contoh.id/poster/bnm.jpg"), "https://cdn.contoh.id/poster/bnm.jpg");
  for (const u of ["http://a.id/p.jpg", "https://a.id/logo.png", "https://a.id/x.svg", "https://a.id/favicon.ico", "https://www.facebook.com/p.jpg", "javascript:alert(1)", ""]) assert.equal(posterAman(u), "", u);
});
test("periksa: poster diambil dari gambar halaman sumber yang cocok, dengan link sumber", () => {
  const s2 = { ...sumber, page: { ...sumber.page, image: "/img/bnm-poster.jpg" } };
  const r = periksaP(e, ["poster_url"], { s: 1 }, [s2], { gaya });
  assert.equal(r.fields.poster_url.value, "https://contoh.id/img/bnm-poster.jpg");
  assert.equal(r.fields.poster_url.source, "https://contoh.id/bnm");
  assert.deepEqual(periksaP(e, ["poster_url"], { s: 1 }, [sumber], { gaya }).fields, {});
});
