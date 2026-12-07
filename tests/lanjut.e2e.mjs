/* Uji tampilan Saran Lanjutan di browser (Worker dan Supabase DITIRU, CSP asli). Sama cara pakainya dengan tests/front.e2e.mjs:
   PLAYWRIGHT_MODULE=/jalur/ke/playwright/index.mjs node --test tests/lanjut.e2e.mjs */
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
async function muat() {
  for (const k of ["playwright", process.env.PLAYWRIGHT_MODULE && pathToFileURL(process.env.PLAYWRIGHT_MODULE).href].filter(Boolean)) { try { return await import(k); } catch (e) { /* berikutnya */ } }
  return null;
}
const pw = await muat();
const lewati = pw ? false : "playwright tidak terpasang";
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".txt": "text/plain", ".xml": "application/xml" };
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST, GET, OPTIONS" };
const JAWAB = "Cara bikin kopi susu di rumah itu gampang banget, ini langkahnya:\n1. Seduh kopi kuat dulu\n2. Tuang susu dingin ke gelas\n3. Campur kopi pelan-pelan lalu tambah es batu sesuai selera kamu.";

let browser;
test.before(async () => { if (pw) browser = await pw.chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); });

async function halaman() {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const posts = [], masalah = [];
  await ctx.addInitScript(() => { try { localStorage.setItem("dea-nama", "Tes"); } catch (e) {} }); // tamu sudah kenalan, supaya pesan pertama langsung ke Worker
  await ctx.route("**/*", async (route) => {
    const req = route.request(), u = new URL(req.url());
    if (u.hostname === "ai.gowithdme.com") {
      let f = join(DIST, decodeURIComponent(u.pathname));
      if (existsSync(f) && statSync(f).isDirectory()) f = join(f, "index.html");
      if (!existsSync(f)) return route.fulfill({ status: 404, body: "tidak ada" });
      return route.fulfill({ status: 200, body: readFileSync(f), headers: { "content-type": MIME[extname(f)] || "application/octet-stream", "content-security-policy": CSP } });
    }
    if (u.hostname === "dme-ai.calvfinka.workers.dev") {
      if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
      let b = {}; try { b = JSON.parse(req.postData() || "{}"); } catch (e) {}
      posts.push(b);
      return route.fulfill({ status: 200, body: JAWAB, headers: { ...CORS, "content-type": "text/plain; charset=utf-8" } });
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

test("saran lanjutan muncul di bawah jawaban, mengetuknya mengirim pesan itu, tanpa galat JS/CSP", { skip: lewati }, async () => {
  const { ctx, page, posts, masalah } = await halaman();
  await kirimHome(page, "gimana cara bikin kopi susu?");
  await page.waitForSelector(".t-next .t-next-b", { timeout: 8000 });
  const tombol = await page.locator(".t-next .t-next-b").allInnerTexts();
  assert.ok(tombol.length >= 2 && tombol.length <= 3, "2-3 saran, dapat: " + tombol.length);
  assert.match(tombol.join(" "), /checklist/);
  const box = await page.locator(".t-next").boundingBox(), vp = page.viewportSize();
  assert.ok(box.x >= 0 && box.x + box.width <= vp.width + 1, "saran tidak keluar layar");
  await page.screenshot({ path: process.env.SHOT || "/tmp/lanjut.png" });
  const sebelum = posts.length;
  await page.locator(".t-next .t-next-b").first().click();
  await page.waitForFunction((n) => true, sebelum);
  await page.waitForTimeout(600);
  assert.equal(posts.length, sebelum + 1, "mengetuk saran = satu permintaan baru");
  const terakhir = posts[posts.length - 1].history.slice(-1)[0];
  assert.equal(terakhir.role, "user"); assert.equal(terakhir.content, tombol[0]);
  assert.deepEqual(masalah, []);
  await ctx.close();
});

test("obrolan perasaan: tidak ada saran lanjutan", { skip: lewati }, async () => {
  const { ctx, page, masalah } = await halaman();
  await kirimHome(page, "aku sedih banget hari ini");
  await page.waitForSelector("#thread .msg:not(.user):not(.live) .bubble", { timeout: 8000 });
  await page.waitForTimeout(800);
  assert.equal(await page.locator(".t-next").count(), 0);
  assert.deepEqual(masalah, []);
  await ctx.close();
});

test("tidak saling pancing dengan thread.js: tombol saran stabil (tidak dibuat ulang terus-menerus)", { skip: lewati }, async () => {
  const { ctx, page, masalah } = await halaman();
  await kirimHome(page, "gimana cara bikin kopi susu?");
  await page.waitForSelector(".t-next .t-next-b", { timeout: 8000 });
  await page.evaluate(() => { window.__mut = 0; new MutationObserver((l) => { window.__mut += l.length; }).observe(document.getElementById("thread"), { childList: true, subtree: true }); });
  await page.waitForTimeout(1500);
  assert.ok((await page.evaluate(() => window.__mut)) <= 2, "DOM thread harus tenang, dapat " + (await page.evaluate(() => window.__mut)) + " perubahan");
  assert.equal(await page.locator(".t-next").count(), 1);
  assert.deepEqual(masalah, []);
  await ctx.close();
});
