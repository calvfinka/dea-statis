/* Menyusun data/riwayat.json dari pesan commit. Dijalankan GitHub Actions setiap push. */
import { execFileSync } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";

export function susun(log) {
  return log.split("\n").map((b) => b.split("\t")).filter((p) => p.length >= 2)
    .map(([tanggal, ...s]) => ({ tanggal, judul: s.join(" ").trim().slice(0, 160) }))
    .filter((x) => x.judul && !/^(merge |revert "merge|catat riwayat|add files via upload|update \S+\.\w+$|create \S+\.\w+$|delete \S+\.\w+$|wip\b)/i.test(x.judul))
    .slice(0, 60);
}
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const log = execFileSync("git", ["log", "--no-merges", "-300", "--pretty=format:%cI%x09%s"], { encoding: "utf8" });
  mkdirSync("data", { recursive: true });
  writeFileSync("data/riwayat.json", JSON.stringify(susun(log), null, 1) + "\n");
}
