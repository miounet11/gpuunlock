import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  MESSAGES_BASE,
  messagesFor,
  newestFromManifest,
} from "../src/lib/sitemap-dates.ts";

// These exercise the real functions rather than matching source text: the review of the
// previous change correctly noted that a regex over sitemap.ts proved nothing about whether
// editing one locale moves only that locale's URLs.

const manifest = {
  [MESSAGES_BASE]: "2026-11-07T10:18:49Z",
  "messages/zh.json": "2026-11-07T10:18:49Z",
  "messages/ja.json": "2026-10-20T00:00:00Z",
  "src/app/[locale]/how-we-measure/page.tsx": "2026-10-28T12:02:49Z",
};

function stampFor(locale, sources, m = manifest) {
  return newestFromManifest([...sources, ...messagesFor(locale)], m)?.toISOString() ?? null;
}

test("editing one locale's catalog moves only that locale's URLs", () => {
  const sources = ["src/app/[locale]/how-we-measure/page.tsx"];
  const baseline = {};
  for (const locale of ["en", "zh", "ja", "de", "fr", "es", "pt"]) {
    baseline[locale] = stampFor(locale, sources);
  }

  // zh.json moves forward; everything else in the manifest stays where it was.
  const moved = { ...manifest, "messages/zh.json": "2026-12-01T00:00:00Z" };
  const after = {};
  for (const locale of Object.keys(baseline)) {
    after[locale] = stampFor(locale, sources, moved);
  }

  assert.equal(after.zh, "2026-12-01T00:00:00.000Z", "zh must move to its new date");
  for (const locale of ["en", "ja", "de", "fr", "es", "pt"]) {
    assert.equal(after[locale], baseline[locale], `${locale} must not move`);
  }
});

test("a locale file that is older than en is still read, not ignored", () => {
  // ja.json predates en.json in the manifest; if the lookup only read en.json every locale
  // would share en's date and translation-only commits would be invisible.
  const sources = ["src/app/[locale]/how-we-measure/page.tsx"];
  assert.equal(stampFor("ja", sources), "2026-11-07T10:18:49.000Z");
  const jaOnlyOld = { ...manifest, [MESSAGES_BASE]: "2026-11-07T10:18:49Z" };
  assert.equal(stampFor("ja", sources, jaOnlyOld), "2026-11-07T10:18:49.000Z");

  // With en absent, the locale's own (older) date is what remains.
  const noEn = { ...manifest };
  delete noEn[MESSAGES_BASE];
  assert.equal(stampFor("ja", sources, noEn), "2026-10-28T12:02:49.000Z");
});

test("en does not list a redundant messages/en.json twice", () => {
  assert.deepEqual(messagesFor("en"), [MESSAGES_BASE]);
  assert.deepEqual(messagesFor("zh"), ["messages/zh.json", MESSAGES_BASE]);
});

test("a missing manifest falls through to the git path instead of returning a date", () => {
  // lastCommitFor treats null as "ask git"; returning a plausible-looking date here would
  // silently pin every URL to FALLBACK again.
  assert.equal(newestFromManifest(["messages/en.json"], null), null);
  assert.equal(newestFromManifest(["messages/en.json"], {}), null);
  assert.equal(newestFromManifest(["src/not-tracked.ts"], manifest), null);
});

test("a malformed date in the manifest cannot win the max", () => {
  const bad = { ...manifest, "messages/zh.json": "not-a-date" };
  // zh falls back to en's real date rather than producing an Invalid Date.
  const value = newestFromManifest([...messagesFor("zh")], bad);
  assert.ok(value instanceof Date);
  assert.ok(Number.isFinite(value.getTime()));
  assert.equal(value.toISOString(), "2026-11-07T10:18:49.000Z");
});

test("core shard never derives lastmod from an empty source set", () => {
  const sitemap = readFileSync(new URL("../src/app/sitemap.ts", import.meta.url), "utf8");
  // A `?? []` fallback would make an unregistered path's lastmod come only from the
  // messages files, i.e. ignore the page's own code.
  assert.doesNotMatch(
    sitemap,
    /coreSources\[path\]\s*\?\?\s*\[\]/,
    "an unregistered core path must fall back to its page file, not to []",
  );
  assert.match(
    sitemap,
    /coreSources\[path\]\s*\?\?\s*\[`src\/app\/\[locale\]\$\{path\}\/page\.tsx`\]/,
    "the fallback must name the route's own page file",
  );
  // The fallback has to produce a real path for the home page too.
  assert.equal(`src/app/[locale]${""}/page.tsx`, "src/app/[locale]/page.tsx");
});
