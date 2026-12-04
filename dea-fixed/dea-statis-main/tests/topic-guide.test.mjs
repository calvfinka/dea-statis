import test from "node:test";
import assert from "node:assert/strict";
import { topicGuide } from "../worker/worker.js";
const u = (...t) => t.map((x) => ({ role: "user", content: x }));
test("satu mode: topik dikenali otomatis dari pesan", () => {
  assert.ok(/pendakian|jalur/i.test(topicGuide(u("itinerary naik gunung prau 2 hari"))));
  assert.ok(/penjual resmi/i.test(topicGuide(u("tips beli tiket konser"))));
  assert.ok(/tidak padat/i.test(topicGuide(u("rencana liburan ke jogja"))));
  assert.equal(topicGuide(u("jelasin fotosintesis")), "");
  assert.equal(topicGuide(u("halo dea")), "");
});
