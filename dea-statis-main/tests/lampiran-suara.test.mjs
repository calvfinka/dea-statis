import test from "node:test";
import assert from "node:assert/strict";
import { cleanAttachments } from "../worker/worker.js";
import { loginOnly } from "../worker/guard.js";
const b64 = (s) => Buffer.from(s, "binary").toString("base64");
test("suara: MP3, WAV, M4A sungguhan diterima; palsu, format asing, dan ZIP ditolak", () => {
  assert.equal(cleanAttachments([{ type: "audio", mime: "audio/mpeg", data: b64("ID3\x03\x00\x00\x00\x00\x00\x0f" + "\x00".repeat(60)), name: "a.mp3" }]).items.length, 1);
  assert.equal(cleanAttachments([{ type: "audio", mime: "audio/wav", data: b64("RIFF\x00\x00\x00\x00WAVE" + "\x00".repeat(40)), name: "a.wav" }]).items.length, 1);
  assert.equal(cleanAttachments([{ type: "audio", mime: "audio/mp4", data: b64("\x00\x00\x00\x18ftypM4A \x00\x00\x00\x00" + "\x00".repeat(40)), name: "a.m4a" }]).items.length, 1);
  assert.ok(cleanAttachments([{ type: "audio", mime: "audio/mpeg", data: b64("bukan suara sama sekali"), name: "x.mp3" }]).error);
  assert.ok(cleanAttachments([{ type: "audio", mime: "audio/webm", data: b64("ID3abc"), name: "x.webm" }]).error);
  assert.ok(cleanAttachments([{ type: "zip", mime: "application/zip", data: b64("PK\x03\x04"), name: "x.zip" }]).error);
  assert.ok(cleanAttachments([{ type: "audio", mime: "audio/mpeg", data: "A".repeat(5600001), name: "besar.mp3" }]).error);
});
test("suara khusus akun login; tamu diarahkan masuk", () => {
  assert.ok(/suara/i.test(loginOnly("guest", false, false, true)));
  assert.equal(loginOnly("user", false, false, true), "");
});
