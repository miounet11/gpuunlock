import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sitemap = readFileSync(
  new URL("../src/app/sitemap.ts", import.meta.url),
  "utf8",
);

// The file explains the old behaviour in a comment, so stripping comments first keeps the
// assertions about code rather than about prose.
const code = sitemap
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/^\s*\/\/.*$/gm, "");

test("sitemap does not stamp every URL with the build time", () => {
  // `lastModified: new Date()` told crawlers that all 133 URLs changed on every deploy,
  // which made lastmod useless. Pin the replacement so it cannot come back.
  assert.doesNotMatch(
    code,
    /lastModified:\s*new Date\(\)/,
    "sitemap must derive lastmod from source history, not the build clock",
  );
  assert.match(code, /execFileSync/, "sitemap must ask git for commit dates");
  assert.match(code, /--format=%cI/, "sitemap must use committer ISO dates");
});

test("each route declares the files it is built from", () => {
  // A page whose data is edited should move only its own lastmod.
  for (const key of ['""', '"/gpus"', '"/benchmarks"', '"/windows"']) {
    assert.ok(
      sitemap.includes(`${key}:`),
      `pageSources must cover ${key || "the home page"}`,
    );
  }
  assert.match(sitemap, /cardSource/, "per-card pages need their own source set");
});

test("the deployed build reads dates exported from git, not the host's git", () => {
  // deploy.sh syncs with --exclude '.git' and builds on the server, so `git log` cannot work
  // there. The manifest is the only thing that carries the dates across; if this lookup
  // disappears the live sitemap silently goes back to one date for every URL.
  assert.match(code, /\.git-dates\.json/, "sitemap must read the exported date manifest");
  assert.match(code, /readFileSync/, "the manifest is read from disk");

  const exporter = readFileSync(
    new URL("../scripts/export-git-dates.mjs", import.meta.url),
    "utf8",
  );
  assert.match(exporter, /--format=__%cI|__%cI/, "exporter must use committer ISO dates");
  assert.match(exporter, /site\//, "exporter must strip the repo-root prefix");
  // Newest-first traversal is what makes "first sighting wins" correct.
  assert.match(exporter, /if \(!\(rel in dates\)\)/, "first sighting of a path must win");
});

test("each locale's own messages file feeds its lastmod", () => {
  // next-intl falls back to en for untranslated keys but prefers the locale's own file.
  // Registering only messages/en.json meant a commit touching zh.json alone left every
  // Chinese page's lastmod where it was. Verified by rebuilding with one locale's date
  // pushed forward: that locale's URLs moved, the other six stayed put.
  assert.match(
    sitemap,
    /function messagesFor\(locale: string\)/,
    "messages must be resolved per locale",
  );
  assert.match(
    sitemap,
    /`messages\/\$\{locale\}\.json`/,
    "the locale's own messages file must be in its source set",
  );
  assert.match(
    sitemap,
    /\.\.\.messagesFor\(locale\)/,
    "modifiedFor must fold the locale's messages into the source set",
  );
  // A missing entry must not silently reuse one shared array for every locale.
  assert.doesNotMatch(
    code,
    /MESSAGES\b(?!_BASE)/,
    "the old shared MESSAGES constant must be gone",
  );
});

test("a build without git history still yields a valid date", () => {
  // Shallow clones and tarballs have no history; the fallback must be a fixed date so the
  // output stays deterministic instead of injecting the build clock.
  assert.match(sitemap, /const FALLBACK = new Date\("\d{4}-\d{2}-\d{2}T/, "fallback must be a fixed date");
  assert.match(sitemap, /catch/, "git failure must be caught, not thrown");
});
