/* node --test tests/suara.test.mjs */
import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/worker.js";

const minta = (env) => worker.fetch(new Request("https://w/", { method: "POST", headers: { Origin: "https://ai.gowithdme.com", "Content-Type": "application/json" }, body: JSON.stringify({ voice: true, text: "halo" }) }), env, { waitUntil() {} });

test("suara Gemini dipakai saat tidak ada key Grok; tanpa key = 503", async () => {
  const asli = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { data: "UklGRg==" } }] } }] }));
  try {
    const res = await minta({ GEMINI_API_KEY: "x" });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("Content-Type"), "audio/wav");
    assert.equal((await res.arrayBuffer()).byteLength, 4);
    assert.equal((await minta({})).status, 503);
  } finally { globalThis.fetch = asli; }
});
