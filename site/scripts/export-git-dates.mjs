#!/usr/bin/env node
// Export each tracked file's last-commit date so the sitemap keeps real `lastmod` values on
// a host that has no git history.
//
// Why this file exists: deploy.sh rsyncs the source tree with `--exclude '.git'` and the
// build runs on the server, so `git log` inside sitemap.ts fails there and every one of the
// 203 URLs fell back to the same fixed date. The dates have to travel with the source.
//
// One `git log` pass over the whole history is enough: the newest commit comes first, so the
// first time a path appears is its last change. Writing nothing when git is unavailable is
// deliberate — on the server this script runs again (prebuild) and must not overwrite the
// file that was just synced.

import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const SITE = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = resolve(SITE, ".git-dates.json");
// Repo-root-relative paths start with this; the sitemap addresses files relative to site/.
const PREFIX = "site/";

let log;
try {
  log = execFileSync("git", ["log", "--pretty=format:__%cI", "--name-only"], {
    cwd: SITE,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
    maxBuffer: 64 * 1024 * 1024,
  });
} catch {
  console.error("export-git-dates: no git history here, keeping any synced .git-dates.json");
  process.exit(0);
}

const dates = {};
let current = null;
for (const line of log.split("\n")) {
  if (line.startsWith("__")) {
    current = line.slice(2).trim();
    continue;
  }
  const path = line.trim();
  if (!path || !current || !path.startsWith(PREFIX)) continue;
  const rel = path.slice(PREFIX.length);
  // Newest-first traversal: the first date seen for a path is its last change.
  if (!(rel in dates)) dates[rel] = current;
}

const count = Object.keys(dates).length;
if (count === 0) {
  console.error("export-git-dates: history had no site/ paths, not writing");
  process.exit(0);
}

writeFileSync(OUT, JSON.stringify(dates, null, 0) + "\n");
console.log(`export-git-dates: ${count} paths -> .git-dates.json`);
