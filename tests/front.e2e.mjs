/* Smoke test front-end: halaman dibuka dari hasil `sh build.sh` dengan header CSP asli (_headers), Worker dan Supabase DITIRU.
   Menjalankan: cd tests && npm install && npx playwright install chromium && node --test front.e2e.mjs
   (lokal tanpa npm install: PLAYWRIGHT_MODULE=/jalur/ke/playwright/index.mjs node --test tests/front.e2e.mjs)  */
import test from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { readFileSync, existsSync, statSync } from "node:fs";
import { dirname, join, extname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
execSync("sh build.sh", { cwd: ROOT, stdio: "ignore" });
const DIST = join(ROOT, "dist");
const CSP = (readFileSync(join(ROOT, "_headers"), "utf8").match(/Content-Security-Policy:\s*(.+)/) || [])[1];
assert.ok(CSP, "CSP tidak ditemukan di _headers");

async function muatPlaywright() {
  const kandidat = ["playwright", process.env.PLAYWRIGHT_MODULE && pathToFileURL(process.env.PLAYWRIGHT_MODULE).href].filter(Boolean);
  for (const k of kandidat) { try { return await import(k); } catch (e) { /* coba berikutnya */ } }
  return null;
}
const pw = await muatPlaywright();
if (!pw && process.env.CI) throw new Error("playwright tidak terpasang di CI");
const lewati = pw ? false : "playwright tidak terpasang (lihat komentar di atas)";
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".txt": "text/plain", ".xml": "application/xml" };
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST, GET, OPTIONS" };

let browser;
async function halaman({ jawab = "Halo! Ini jawaban Dea.", viewport = { width: 360, height: 740 }, respon = null } = {}) {
  const ctx = await browser.newContext({ viewport });
  const posts = [], masalah = [];
  await ctx.route("**/*", async (route) => {
    const req = route.request(), u = new URL(req.url());
    if (u.hostname === "ai.gowithdme.com") {
      let p = decodeURIComponent(u.pathname);
      let f = join(DIST, p);
      if (existsSync(f) && statSync(f).isDirectory()) f = join(f, "index.html");
      if (!existsSync(f)) return route.fulfill({ status: 404, body: "tidak ada" });
      return route.fulfill({ status: 200, body: readFileSync(f), headers: { "content-type": MIME[extname(f)] || "application/octet-stream", "content-security-policy": CSP } });
    }
    if (u.hostname === "dme-ai.calvfinka.workers.dev") {
      if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
      let b = {}; try { b = JSON.parse(req.postData() || "{}"); } catch (e) {}
      posts.push(b);
      if (respon) { const r = respon(posts.length); return route.fulfill({ status: r.status || 200, body: r.body, headers: { ...CORS, "content-type": "text/plain; charset=utf-8" } }); }
      return route.fulfill({ status: 200, body: jawab, headers: { ...CORS, "content-type": "text/plain; charset=utf-8" } });
    }
    if (u.hostname === "cdn.jsdelivr.net") return route.fulfill({ status: 200, body: "/* stub */", headers: { "content-type": "text/javascript" } });
    if (u.hostname.endsWith("supabase.co")) return route.fulfill({ status: 200, body: "{}", headers: { ...CORS, "content-type": "application/json" } });
    if (u.hostname === "fonts.googleapis.com") return route.fulfill({ status: 200, body: "", headers: { "content-type": "text/css" } });
    return route.abort();
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => masalah.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) masalah.push("console: " + m.text()); });
  await page.goto("https://ai.gowithdme.com/?lang=id", { waitUntil: "load" });
  await page.waitForSelector("#demo-input");
  return { ctx, page, posts, masalah };
}
const kirimHome = (page, t) => page.evaluate((x) => { const i = document.getElementById("demo-input"); i.value = x; i.dispatchEvent(new Event("input", { bubbles: true })); document.getElementById("demo-form").requestSubmit(); }, t);
const kirimThread = (page, t) => page.evaluate((x) => { const i = document.getElementById("chat-input"); i.value = x; i.dispatchEvent(new Event("input", { bubbles: true })); document.getElementById("chat-form").requestSubmit(); }, t);
const teks = (page, sel) => page.locator(sel).allInnerTexts();

test.before(async () => { if (pw) browser = await pw.chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); });

test("halaman awal terbuka tanpa galat JS atau pelanggaran CSP; tamu disapa \"Hai, aku Dea\"", { skip: lewati }, async () => {
  const { ctx, page, masalah } = await halaman();
  assert.match(await page.locator("#h-greet").innerText(), /Hai, aku Dea/);
  const inline = await page.evaluate(() => [...document.scripts].filter((s) => !s.src && s.type !== "application/ld+json").length);
  assert.equal(inline, 0, "tidak boleh ada skrip inline");
  assert.deepEqual(masalah, []);
  await ctx.close();
});

test("panel Masuk terbuka dari tombol Masuk", { skip: lewati }, async () => {
  const { ctx, page, masalah } = await halaman();
  await page.locator("button[data-auth]").first().click();
  await page.waitForSelector("#login:not([hidden])");
  assert.match(await page.locator("#login-title").innerText(), /Masuk ke Dea/);
  assert.deepEqual(masalah, []);
  await ctx.close();
});

test("tamu: Dea tanya nama dulu (tanpa Worker), lalu jawab pertanyaan awal dengan nama tersimpan", { skip: lewati }, async () => {
  const { ctx, page, posts, masalah } = await halaman({ jawab: "Halo Dimas! Rinjani 3 hari itu bisa." });
  await kirimHome(page, "itinerary rinjani 3 hari");
  await page.waitForSelector(`#thread .bubble:has-text("Kenalan dulu yuk")`);
  assert.equal(posts.length, 0, "pertanyaan nama tidak boleh memanggil Worker");
  await kirimThread(page, "Dimas");
  await page.waitForSelector(`#thread .bubble:has-text("Rinjani 3 hari itu bisa")`);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].nama, "Dimas");
  assert.equal(posts[0].kenal_baru, true);
  assert.equal(posts[0].message, "itinerary rinjani 3 hari");
  assert.equal(posts[0].history.length, 1);
  assert.equal(await page.evaluate(() => localStorage.getItem("dea-nama")), "Dimas");
  assert.equal((await teks(page, "#thread .bubble")).filter((t) => /kenalan dulu/i.test(t)).length, 1, "ditanya sekali saja");
  assert.deepEqual(masalah, []);
  await ctx.close();
});

test("nama diingat setelah muat ulang: sapaan personal, tidak ditanya lagi, nama ikut ke Worker", { skip: lewati }, async () => {
  const { ctx, page, posts } = await halaman();
  await page.evaluate(() => localStorage.setItem("dea-nama", "Dimas"));
  await page.reload();
  await page.waitForSelector("#demo-input");
  assert.equal(await page.locator("#h-greet").innerText(), "Halo Dimas, mau tanya apa hari ini?");
  await kirimHome(page, "cuaca bromo gimana");
  await page.waitForSelector(`#thread .bubble:has-text("Halo! Ini jawaban Dea")`);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].nama, "Dimas");
  assert.ok(!posts[0].kenal_baru);
  assert.equal((await teks(page, "#thread .bubble")).filter((t) => /kenalan dulu/i.test(t)).length, 0);
  await ctx.close();
});

test("tamu menolak (\"lewati\"): tidak ada nama tersimpan dan tidak ditanya lagi di obrolan baru", { skip: lewati }, async () => {
  const { ctx, page, posts } = await halaman();
  await kirimHome(page, "halo dea");
  await page.waitForSelector(`#thread .bubble:has-text("Kenalan dulu yuk")`);
  await kirimThread(page, "lewati");
  await page.waitForSelector(`#thread .bubble:has-text("Halo! Ini jawaban Dea")`);
  assert.equal(await page.evaluate(() => localStorage.getItem("dea-nama")), null);
  assert.ok(!posts[0].nama);
  await page.evaluate(() => document.getElementById("new-chat").click());
  await kirimHome(page, "pertanyaan kedua").catch(() => {});
  await page.evaluate(() => { const i = document.getElementById("chat-input"), d = document.getElementById("demo-input"); (d && d.offsetParent ? d : i).value = "pertanyaan kedua"; (d && d.offsetParent ? document.getElementById("demo-form") : document.getElementById("chat-form")).requestSubmit(); }).catch(() => {});
  await page.waitForTimeout(700);
  assert.equal((await teks(page, "#thread .bubble")).filter((t) => /kenalan dulu/i.test(t)).length, 0);
  await ctx.close();
});

test("user login: nama dari akun dipakai, tidak ditanya; nama dari email/nomor tidak dipakai", { skip: lewati }, async () => {
  const { ctx, page, posts } = await halaman();
  await page.evaluate(() => { window.DeaAuth.user = { email: "dimas.rahasia@mail.com", user_metadata: { nickname: "Dimas" } }; });
  await kirimHome(page, "tanya sesuatu");
  await page.waitForSelector(`#thread .bubble:has-text("Halo! Ini jawaban Dea")`);
  assert.equal(posts[0].nama, "Dimas");
  assert.ok(!JSON.stringify(posts[0]).includes("dimas.rahasia"), "email tidak boleh ikut terkirim");
  assert.equal((await teks(page, "#thread .bubble")).filter((t) => /kenalan dulu/i.test(t)).length, 0);
  await ctx.close();
});

test("pesan krisis dari tamu tidak disela pertanyaan nama", { skip: lewati }, async () => {
  const { ctx, page, posts } = await halaman();
  await kirimHome(page, "gue pengen mati rasanya");
  await page.waitForSelector(`#thread .bubble:has-text("Halo! Ini jawaban Dea")`);
  assert.equal(posts.length, 1);
  assert.equal((await teks(page, "#thread .bubble")).filter((t) => /kenalan dulu/i.test(t)).length, 0);
  await ctx.close();
});

test("gagal sesaat (503) -> dicoba ulang otomatis sekali, pengguna langsung dapat jawaban", { skip: lewati }, async () => {
  const { ctx, page, posts } = await halaman({ respon: (n) => n === 1 ? { status: 503, body: '{"code":"busy"}' } : { body: "Jawaban setelah coba ulang otomatis." } });
  await page.evaluate(() => localStorage.setItem("dea-nama", "Dimas"));
  await page.reload();
  await page.waitForSelector("#demo-input");
  await kirimHome(page, "halo dea, ceritain dong");
  await page.waitForFunction(() => /setelah coba ulang otomatis/.test(document.body.innerText), null, { timeout: 15000 });
  assert.equal(posts.length, 2);
  assert.equal(await page.locator(".t-fail").count(), 0);
  await ctx.close();
});
test("gagal terus -> kartu gagal dengan tombol Coba lagi (tidak diulang tanpa henti)", { skip: lewati }, async () => {
  const { ctx, page, posts } = await halaman({ respon: () => ({ status: 503, body: '{"code":"busy"}' }) });
  await page.evaluate(() => localStorage.setItem("dea-nama", "Dimas"));
  await page.reload();
  await page.waitForSelector("#demo-input");
  await kirimHome(page, "halo dea, ceritain dong");
  await page.waitForSelector(".t-fail", { timeout: 15000 });
  assert.equal(posts.length, 2);
  await ctx.close();
});
test("jawaban terputus (penanda dari Worker) -> catatan jujur ditampilkan, penanda tidak bocor", { skip: lewati }, async () => {
  const { ctx, page } = await halaman({ respon: () => ({ body: "Awal jawaban yang panjang\n\n<!--cut-->" }) });
  await page.evaluate(() => localStorage.setItem("dea-nama", "Dimas"));
  await page.reload();
  await page.waitForSelector("#demo-input");
  await kirimHome(page, "halo dea, ceritain dong");
  await page.waitForFunction(() => /terputus karena koneksi/.test(document.body.innerText), null, { timeout: 15000 });
  assert.ok(!/cut-->/.test(await page.evaluate(() => document.body.innerText)));
  await ctx.close();
});

test("mulai cepat: ketuk chip mengirim pertanyaan ke Worker", { skip: lewati }, async () => {
  const { ctx, page, posts } = await halaman({ jawab: "Jawaban rencana gunung." });
  await page.evaluate(() => localStorage.setItem("dea-nama", "Dimas"));
  await page.reload();
  await page.waitForSelector("#h-chips button");
  assert.equal(await page.locator("#h-chips button").count(), 4);
  await page.locator("#h-chips button").first().click();
  await page.waitForFunction(() => /Jawaban rencana gunung/.test(document.body.innerText), null, { timeout: 15000 });
  assert.match(posts[0].history.at(-1).content, /naik gunung/);
  await ctx.close();
});

test("bar aksi: 4 aksi utama + menu Lainnya; Buat ulang mengirim ulang pertanyaan tanpa menggandakan pesan", { skip: lewati }, async () => {
  const { ctx, page, posts } = await halaman({ respon: (n) => ({ body: n === 1 ? "Jawaban pertama dari Dea." : "Jawaban kedua setelah dibuat ulang." }) });
  await page.evaluate(() => localStorage.setItem("dea-nama", "Dimas"));
  await page.reload(); await page.waitForSelector("#demo-input");
  await kirimHome(page, "jelaskan singkat apa itu API");
  await page.waitForFunction(() => /Jawaban pertama dari Dea/.test(document.body.innerText), null, { timeout: 15000 });
  const nUser = await page.locator(".msg.user").count();
  await page.locator(".msg:not(.user) .bubble").last().click();
  await page.waitForSelector(".t-actions.open");
  assert.equal(await page.locator(".t-actions.open > .a-ico, .t-actions.open > .a-wrap").count(), 5);
  await page.locator(".t-actions.open .a-wrap").last().locator("button").first().click();
  assert.ok((await page.locator(".t-actions.open .s-menu:not([hidden]) button").count()) >= 5);
  await page.keyboard.press("Escape"); await page.evaluate(() => document.body.click());
  await page.locator(".t-actions.open .a-regen").click();
  await page.waitForFunction(() => /Jawaban kedua setelah dibuat ulang/.test(document.body.innerText), null, { timeout: 15000 });
  assert.equal(posts.length, 2);
  assert.equal(await page.locator(".msg.user").count(), nUser);
  assert.ok(!/Jawaban pertama dari Dea/.test(await page.evaluate(() => document.body.innerText)));
  await page.screenshot({ path: "/home/claude/scratch/bar.png" });
  await ctx.close();
});
