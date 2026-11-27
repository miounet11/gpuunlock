// Specs and example builds stay inside the published record.
//
// A missing hardware field is null, never zero. A build may name only cards that
// exist. A percentage or gain written into builds.ts has to be the same
// (card, mode, value) triple already stored on a BENCH_RUNS row.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { DEVICES } from "../src/data/devices.ts";
import { GPU_SPECS } from "../src/data/specs.ts";
import { BUILDS } from "../src/data/builds.ts";
import { BENCH_RUNS } from "../src/data/benchmarks.ts";

const LOCALES = ["en", "zh", "ja", "de", "fr", "es", "pt"];

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");

function flatten(obj, prefix = "") {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? flatten(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

const NUMERIC_SPEC_FIELDS = [
  "vramGB",
  "cudaCores",
  "smCount",
  "tdpW",
  "recommendedPsuW",
  "launchYear",
  "memoryBusBits",
  "lengthMm",
];

/** A bench row owns `value` when it is that row's stock, unlocked, or ratio. */
export function matchBench(cardSlug, mode, value) {
  return BENCH_RUNS.some((run) =>
    run.rows.some((row) => {
      if (row.cardSlug !== cardSlug || row.mode !== mode) return false;
      return row.stock === value || row.unlocked === value || row.ratio === value;
    }),
  );
}

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

/**
 * Pull (card, mode, value) claims out of builds.ts. A bare percent with no card and
 * mode next to it is returned with card/mode null so the test can fail it.
 */
function claimsIn(src) {
  const claims = [];
  const cardRe = /cardSlug:\s*"([^"]+)"/g;
  const modeRe = /mode:\s*"([^"]+)"/g;
  for (const match of src.matchAll(/(\d+(?:\.\d+)?)\s*%/g)) {
    const value = Number(match[1]);
    const window = src.slice(Math.max(0, match.index - 500), match.index);
    const cards = [...window.matchAll(cardRe)];
    const modes = [...window.matchAll(modeRe)];
    claims.push({
      value,
      card: cards.at(-1)?.[1] ?? null,
      mode: modes.at(-1)?.[1] ?? null,
      kind: "percent",
    });
  }
  for (const match of src.matchAll(
    /cardSlug:\s*"([^"]+)"[\s\S]{0,240}?mode:\s*"([^"]+)"[\s\S]{0,80}?value:\s*(\d+(?:\.\d+)?)/g,
  )) {
    claims.push({
      card: match[1],
      mode: match[2],
      value: Number(match[3]),
      kind: "value",
    });
  }
  return claims;
}

test("every spec slug is a real device and missing numbers stay null", () => {
  const slugs = new Set(DEVICES.map((d) => d.slug));
  const seen = new Set();
  assert.ok(GPU_SPECS.length > 0);
  for (const spec of GPU_SPECS) {
    assert.ok(slugs.has(spec.slug), `${spec.slug} is not in DEVICES`);
    assert.ok(!seen.has(spec.slug), `${spec.slug} is duplicated`);
    seen.add(spec.slug);
    assert.equal(typeof spec.chip, "string");
    assert.equal(typeof spec.architecture, "string");
    assert.match(spec.source, /^https:\/\//, `${spec.slug} needs a source URL`);
    for (const key of NUMERIC_SPEC_FIELDS) {
      const value = spec[key];
      assert.ok(
        value === null || typeof value === "number",
        `${spec.slug}.${key} must be a number or null`,
      );
      assert.notEqual(value, 0, `${spec.slug}.${key} uses 0 where null belongs`);
    }
    for (const key of ["vramType", "bus", "notes"]) {
      const value = spec[key];
      assert.ok(value === null || typeof value === "string", `${spec.slug}.${key}`);
    }
  }

  const page = read("src/app/[locale]/gpus/[slug]/page.tsx");
  const explorer = read("src/components/gpu-explorer.tsx");
  assert.match(page, /— \/ /, "a missing spec renders an em dash");
  assert.match(page, /n === null \? missing/, "null must not fall through to a number");
  assert.doesNotMatch(page, /spec\.\w+\s*\?\?\s*0/, "the spec table must not coerce null to 0");
  assert.match(explorer, /vramGB === null \? labels\.missing/);
  assert.doesNotMatch(explorer, /vramGB \?\? 0|tdpW \?\? 0/);
  assert.doesNotMatch(JSON.stringify(GPU_SPECS), /\d+(?:\.\d+)?\s*%/);
});

test("every build points at real cards, with a price unit and a date", () => {
  assert.equal(BUILDS.length, 8);
  const slugs = new Set(DEVICES.map((d) => d.slug));
  const ids = new Set();
  for (const build of BUILDS) {
    assert.ok(!ids.has(build.slug), `duplicate build ${build.slug}`);
    ids.add(build.slug);
    assert.ok(build.gpuSlugs.length > 0, `${build.slug} has no card`);
    for (const slug of build.gpuSlugs) {
      assert.ok(slugs.has(slug), `${build.slug} names unknown card ${slug}`);
    }
    assert.ok(build.compatibility.length > 0, `${build.slug} has no compatibility notes`);
    assert.equal(build.priceRange.currency, "USD", `${build.slug} price has no unit`);
    assert.match(build.priceRange.asOf, /^\d{4}-\d{2}$/, `${build.slug} price has no estimate month`);
    assert.equal(build.priceRange.estimate, true);
    assert.ok(build.priceRange.low > 0 && build.priceRange.high >= build.priceRange.low);
    assert.ok(build.image === null || build.image.startsWith("/images/builds/"));
  }
});

test("the bench matcher accepts a real row and rejects an invented one", () => {
  const row = BENCH_RUNS.find((run) => run.cardSlug === "rtx-4090")?.rows.find(
    (r) => r.mode === "f16/f32",
  );
  assert.ok(row, "expected the published 4090 f16/f32 row");
  assert.equal(matchBench(row.cardSlug, row.mode, row.unlocked), true);
  assert.equal(matchBench(row.cardSlug, row.mode, row.stock), true);
  assert.equal(matchBench(row.cardSlug, row.mode, row.ratio), true);
  assert.equal(matchBench(row.cardSlug, row.mode, 12345), false);
  assert.equal(matchBench(row.cardSlug, "no-such-mode", row.unlocked), false);
  assert.equal(matchBench("rtx-3090", row.mode, row.unlocked), false);
});

test("percentages and gain numbers in builds.ts match a bench row", () => {
  const src = stripComments(read("src/data/builds.ts"));
  assert.doesNotMatch(src, /\b(?:gain|uplift|speedup)\b/i, "builds.ts must not invent a gain");
  assert.doesNotMatch(src, /\bFPS\b/, "builds.ts must not publish a frame rate");
  const claims = claimsIn(src);
  for (const claim of claims) {
    assert.ok(claim.card && claim.mode, `percent ${claim.value} has no card and mode`);
    assert.equal(
      matchBench(claim.card, claim.mode, claim.value),
      true,
      `${claim.card} ${claim.mode} ${claim.value} is not a BENCH_RUNS value`,
    );
  }
});

test("specs and builds message keys match en in every locale", () => {
  const en = JSON.parse(read("messages/en.json"));
  const specKeys = flatten(en.specs).sort();
  const buildKeys = flatten(en.builds).sort();
  assert.ok(specKeys.length > 0 && buildKeys.length > 0);
  for (const locale of LOCALES) {
    const messages = JSON.parse(read(`messages/${locale}.json`));
    assert.deepEqual(flatten(messages.specs).sort(), specKeys, `${locale} specs keys`);
    assert.deepEqual(flatten(messages.builds).sort(), buildKeys, `${locale} builds keys`);
  }
});

test("the image script reads the key from the environment only", () => {
  const src = read("scripts/generate-build-images.mjs");
  assert.match(src, /process\.env\.TTQQ_API_KEY/);
  assert.doesNotMatch(src, /Bearer\s+[A-Za-z0-9_-]{20,}/);
  assert.doesNotMatch(src, /TTQQ_API_KEY\s*=\s*["'][^"']+["']/);
  assert.doesNotMatch(src, /sk-[A-Za-z0-9]{10,}/);
  const pkg = read("package.json");
  assert.doesNotMatch(pkg, /generate-build-images/);
  const prompts = read("scripts/image-prompts.json");
  assert.doesNotMatch(prompts, /Bearer\s+[A-Za-z0-9_-]{20,}/);
  assert.doesNotMatch(prompts, /TTQQ_API_KEY/);
});

test("build routes are in the sitemap and name their source files", () => {
  const sitemap = read("src/app/sitemap.ts");
  assert.match(sitemap, /"\/builds"/);
  assert.match(sitemap, /\/builds\/\$\{b\.slug\}/);
  assert.match(sitemap, /src\/data\/builds\.ts/);
  assert.match(sitemap, /src\/data\/specs\.ts/);
  assert.match(sitemap, /src\/app\/\[locale\]\/builds\/page\.tsx/);
  assert.match(sitemap, /src\/app\/\[locale\]\/builds\/\[slug\]\/page\.tsx/);
  for (const build of BUILDS) {
    assert.equal(typeof build.slug, "string");
  }
});
