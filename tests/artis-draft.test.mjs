import test from "node:test";
import assert from "node:assert/strict";
import { validate, pickLinks, artisDraft, buildDraft, ADMIN_ORIGIN } from "../worker/artis.js";

const S = [
  { title: ".Feast - profil", url: "https://contoh.id/feast", snippet: ".Feast adalah band rock asal Jakarta yang dibentuk 2012. Anggotanya Baskara Putra (vokal). Lagu: Peradaban." },
  { title: "Band lain", url: "https://contoh.id/lain", snippet: "Band dari Bandung genre pop." },
  { title: ".Feast (@feast_) Instagram", url: "https://www.instagram.com/dotfeast/?hl=id", snippet: ".Feast" },
];
const get = (r, f) => r.draft.find((d) => d.field === f);

test("isian yang tertulis di sumber diterima, dengan bukti tautan", () => {
  const r = validate(".Feast", { fields: { kota_asal: { v: "Jakarta", s: 1 }, tahun_aktif_mulai: { v: "2012", s: 1 }, members: [{ nama: "Baskara Putra", peran: "vokal", s: 1 }], songs: [{ judul: "Peradaban", s: 1 }] } }, S);
  assert.equal(get(r, "kota_asal").nilai_baru, "Jakarta");
  assert.equal(get(r, "kota_asal").bukti_link, "https://contoh.id/feast");
  assert.deepEqual(JSON.parse(get(r, "members").nilai_baru), [{ nama: "Baskara Putra", peran: "vokal" }]);
  assert.deepEqual(JSON.parse(get(r, "songs").nilai_baru), [{ judul: "Peradaban" }]);
});
test("karangan dibuang: tidak ada di sumber, sumber tidak menyebut nama, nomor sumber palsu", () => {
  const r = validate(".Feast", { fields: { genre: { v: "dangdut", s: 1 }, kota_asal: { v: "Bandung", s: 2 }, label: { v: "Sun Eater", s: 9 }, members: [{ nama: "Orang Karangan", s: 1 }], bio_singkat: { v: "Band yang berdiri tahun 1999.", s: 1 } } }, S);
  assert.deepEqual(r.draft.map((d) => d.field).filter((f) => f !== "links"), []);
  assert.equal(r.dropped.length, 5);
});
test("biografi salin-tempel ditolak", () => {
  const long = { title: "Feast", url: "https://a.id/x", snippet: "Feast satu dua tiga empat lima enam tujuh delapan sembilan sepuluh sebelas duabelas" };
  assert.equal(get(validate("Feast", { fields: { bio_singkat: { v: long.snippet, s: 1 } } }, [long]), "bio_singkat"), undefined);
});
test("tautan hanya dari URL hasil pencarian yang cocok nama", () => {
  assert.deepEqual(pickLinks(".Feast", S), [{ platform: "instagram", url: "https://www.instagram.com/dotfeast/", is_primary: false }]);
  assert.deepEqual(pickLinks("Hindia", S), []);
  assert.deepEqual(pickLinks(".Feast", [{ title: "x", url: "https://www.instagram.com/p/feastabc", snippet: "" }]), []);
});
test("model ragu = draf kosong; pencarian gagal dilaporkan", async () => {
  const r = await buildDraft(".Feast", "", {}, { search: async () => ({ ok: true, results: S }), llm: async () => '{"ragu":true,"fields":{}}' });
  assert.equal(r.ragu, true); assert.equal(r.draft.length, 0);
  assert.equal((await buildDraft("x1", "", {}, { search: async () => ({ ok: false }), llm: async () => "" })).code, "search");
});
test("rute: hanya origin admin dan hanya Pemilik", async () => {
  const req = (origin) => new Request("https://w/artis-draft", { method: "POST", headers: { Origin: origin }, body: JSON.stringify({ name: ".Feast" }) });
  let called = 0;
  const deps = { owner: async () => false, search: async () => { called++; return { ok: false }; }, llm: async () => "" };
  assert.equal((await artisDraft(req("https://jahat.example"), {}, deps)).status, 403);
  assert.equal((await artisDraft(req(ADMIN_ORIGIN), {}, deps)).status, 403);
  assert.equal(called, 0);
  assert.equal((await artisDraft(req(ADMIN_ORIGIN), {}, { ...deps, owner: undefined })).status, 403); // tanpa token
});
