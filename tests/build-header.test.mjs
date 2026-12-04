import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, cpSync, mkdtempSync, rmSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const csp = (readFileSync(join(ROOT, "_headers"), "utf8").match(/Content-Security-Policy:\s*(.+)/) || [])[1] || "";
const dir = (name) => (csp.split(";").map((x) => x.trim()).find((x) => x.startsWith(name + " ")) || "");

function semuaHtml(d, out = []) {
  for (const f of readdirSync(d)) {
    if (["node_modules", "dist", ".git", "worker", "supabase"].includes(f)) continue;
    const p = join(d, f);
    if (statSync(p).isDirectory()) semuaHtml(p, out); else if (f.endsWith(".html")) out.push(p);
  }
  return out;
}

test("_headers: CSP ketat (tanpa skrip inline/eval), frame dilarang, nosniff, referrer", () => {
  assert.ok(csp, "CSP ada");
  const s = dir("script-src");
  assert.ok(s.includes("'self'") && !/unsafe-inline|unsafe-eval|\*/.test(s), s);
  assert.ok(dir("object-src").includes("'none'"));
  assert.ok(dir("frame-ancestors").includes("'none'"));
  assert.ok(dir("base-uri").includes("'self'"));
  assert.ok(dir("connect-src").includes("https://dme-ai.calvfinka.workers.dev"));
  const h = readFileSync(join(ROOT, "_headers"), "utf8");
  assert.ok(/X-Content-Type-Options:\s*nosniff/.test(h) && /Referrer-Policy:/.test(h));
});

test("tidak ada skrip inline di HTML mana pun (selain data JSON-LD), jadi CSP tidak memblokir halaman", () => {
  for (const f of semuaHtml(ROOT)) {
    const s = readFileSync(f, "utf8");
    for (const m of s.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>/g)) assert.ok(/application\/ld\+json/.test(m[1]), f + ": skrip inline");
    assert.ok(!/\son(click|load|error)=/i.test(s), f + ": handler on* inline");
  }
});

test("build.sh: ?v= diganti hash isi berkas, stabil antar build, _headers ikut ke dist", () => {
  const tmp = mkdtempSync(join(tmpdir(), "dea-build-"));
  try {
    cpSync(ROOT, tmp, { recursive: true, filter: (p) => !/(^|\/)(node_modules|dist|\.git)(\/|$)/.test(p) });
    execSync("sh build.sh", { cwd: tmp, stdio: "ignore" });
    assert.ok(existsSync(join(tmp, "dist/_headers")));
    const html = readFileSync(join(tmp, "dist/index.html"), "utf8");
    const refs = [...html.matchAll(/(?:css|js)\/([\w.-]+\.(?:css|js))\?v=([0-9A-Za-z._-]+)/g)];
    assert.ok(refs.length >= 8, "jumlah rujukan: " + refs.length);
    for (const [, nama, v] of refs) {
      const isi = readFileSync(join(tmp, "dist", nama.endsWith(".css") ? "css" : "js", nama));
      assert.equal(v, createHash("sha1").update(isi).digest("hex").slice(0, 8), nama);
    }
    assert.ok(refs.some(([, n]) => n === "kenal.js") && refs.some(([, n]) => n === "boot.js"));
    const sebelum = html;
    execSync("sh build.sh", { cwd: tmp, stdio: "ignore" });
    assert.equal(readFileSync(join(tmp, "dist/index.html"), "utf8"), sebelum, "build kedua harus sama");
    // ubah satu berkas: hash berubah
    execSync("echo '/* ubah */' >> js/home.js", { cwd: tmp });
    execSync("sh build.sh", { cwd: tmp, stdio: "ignore" });
    const baru = readFileSync(join(tmp, "dist/index.html"), "utf8");
    assert.notEqual(baru.match(/home\.js\?v=(\w+)/)[1], sebelum.match(/home\.js\?v=(\w+)/)[1]);
    assert.equal(baru.match(/app\.js\?v=(\w+)/)[1], sebelum.match(/app\.js\?v=(\w+)/)[1], "berkas lain tidak ikut berubah");
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});
