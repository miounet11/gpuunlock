import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import type { MetadataRoute } from "next";
import { DEVICES } from "@/data/devices";
import { BENCH_RUNS } from "@/data/benchmarks";
import { measuredGroups } from "@/data/modes";
import { BEST_FOR, COMPARISONS, PCI_INTENTS } from "@/data/intents";
import { SITE } from "@/lib/site";

/**
 * `lastModified: new Date()` stamps every URL with the build time, so each deploy told
 * crawlers that every page had changed at once and the field stopped carrying any
 * signal. Ask git for the last commit that touched the files a page is built from, and
 * fall back to a fixed date when the build runs without history (shallow clone, tarball).
 */
const FALLBACK = new Date("2026-10-25T00:00:00Z");

/**
 * Committed alongside the source by `scripts/export-git-dates.mjs`, because deploy.sh syncs
 * with `--exclude '.git'` and builds on the host: `git log` fails there and every URL would
 * otherwise collapse onto FALLBACK, which is what the live sitemap did until now.
 */
let manifest: Record<string, string> | null | undefined;
function dateManifest(): Record<string, string> | null {
  if (manifest !== undefined) return manifest;
  try {
    manifest = JSON.parse(readFileSync(".git-dates.json", "utf8")) as Record<string, string>;
  } catch {
    manifest = null;
  }
  return manifest;
}

function lastCommitFor(paths: string[]): Date {
  // A page is as current as its most recently changed input.
  const dates = dateManifest();
  if (dates) {
    let newest = 0;
    for (const path of paths) {
      const iso = dates[path];
      if (!iso) continue;
      const at = Date.parse(iso);
      if (at > newest) newest = at;
    }
    if (newest) return new Date(newest);
  }

  try {
    const out = execFileSync(
      "git",
      ["log", "-1", "--format=%cI", "--", ...paths],
      { cwd: process.cwd(), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    ).trim();
    return out ? new Date(out) : FALLBACK;
  } catch {
    return FALLBACK;
  }
}

const LOCALES = ["en", "zh", "ja", "de", "fr", "es", "pt"] as const;

// Which files actually feed each route. A page whose data changes should move its own
// lastmod, not drag the whole sitemap forward.
const DATA = ["src/data/devices.ts", "src/data/benchmarks.ts"];
const INTENT_DATA = ["src/data/intents.ts", "src/data/families.ts"];
const MESSAGES_BASE = "messages/en.json";

/**
 * next-intl falls back to en for untranslated keys, so a page depends on its own locale file
 * first and on en for whatever is still missing. Registering only en meant a commit that
 * touched zh.json alone left every Chinese page's lastmod where it was.
 */
function messagesFor(locale: string): string[] {
  return locale === "en" ? [MESSAGES_BASE] : [`messages/${locale}.json`, MESSAGES_BASE];
}

const coreSources: Record<string, string[]> = {
  "": [...DATA, "src/app/[locale]/page.tsx"],
  "/gpus": [...DATA, "src/app/[locale]/gpus/page.tsx"],
  // The two hubs name every long-tail child, so a crawler that lands here reaches the
  // ID and comparison sets without waiting for a sitemap pass.
  "/id": [...INTENT_DATA, ...DATA, "src/app/[locale]/id/page.tsx"],
  "/compare": [...INTENT_DATA, ...DATA, "src/app/[locale]/compare/page.tsx"],
  "/best": [...INTENT_DATA, ...DATA, "src/app/[locale]/best/page.tsx"],
  "/benchmarks": [...DATA, "src/app/[locale]/benchmarks/page.tsx"],
  "/windows": ["src/data/windows-port.ts", "src/app/[locale]/windows/page.tsx"],
  // Shared across every locale: the hub's lastmod follows its data, not the
  // home page's device data.
  "/downloads": [
    "src/data/categories.ts",
    "src/data/downloads.ts",
    "src/app/[locale]/downloads/page.tsx",
  ],
  // The measurement method page is what an answer engine cites when it needs to know
  // whether a number is comparable. It changes with the harness, not with the data.
  "/how-we-measure": ["src/app/[locale]/how-we-measure/page.tsx"],
};
const cardSource = [...DATA, "src/app/[locale]/gpus/[slug]/page.tsx"];
const modeSource = [
  "src/data/modes.ts",
  ...DATA,
  "src/app/[locale]/benchmarks/[mode]/page.tsx",
];
const idSource = [...INTENT_DATA, ...DATA, "src/app/[locale]/id/[pciId]/page.tsx"];
const compareSource = [
  ...INTENT_DATA,
  ...DATA,
  "src/app/[locale]/compare/[pair]/page.tsx",
];
const bestSource = [...INTENT_DATA, ...DATA, "src/app/[locale]/best/[useCase]/page.tsx"];

/**
 * Six shards instead of one file. The old single sitemap was ~900 URLs and grew with
 * every accepted device ID; a 50k-entry file is the hard ceiling and a single
 * `lastModified` per submission. Sharding by page type keeps each file small, and lets
 * the long-tail shards be re-fetched without re-reading the card list.
 */
const SHARDS = ["core", "cards", "modes", "ids", "compare", "best"] as const;
export type ShardId = (typeof SHARDS)[number];

export async function generateSitemaps() {
  return SHARDS.map((id) => ({ id }));
}

function shardPaths(id: ShardId): string[] {
  switch (id) {
    case "core":
      return Object.keys(coreSources);
    case "cards":
      return DEVICES.map((d) => `/gpus/${d.slug}`);
    // Only modes that carry a measurement: a mode page exists solely where rows do, so
    // listing a group without rows would advertise a URL the build never emits.
    case "modes":
      return measuredGroups(BENCH_RUNS.flatMap((r) => r.rows)).map((g) => `/benchmarks/${g}`);
    case "ids":
      return PCI_INTENTS.map((p) => `/id/${p.slug}`);
    case "compare":
      return COMPARISONS.map((c) => `/compare/${c.slug}`);
    case "best":
      return BEST_FOR.map((b) => `/best/${b.slug}`);
  }
}

function shardSource(id: ShardId, path: string): string[] {
  switch (id) {
    case "core":
      return coreSources[path] ?? [];
    case "cards":
      return cardSource;
    case "modes":
      return modeSource;
    case "ids":
      return idSource;
    case "compare":
      return compareSource;
    case "best":
      return bestSource;
  }
}

/** Intent pages are the ones an answer engine quotes; the card table is a hub. */
function priorityFor(id: ShardId, path: string): number {
  if (id === "core") return path === "" ? 1 : 0.8;
  if (id === "best") return 0.7;
  if (id === "ids" || id === "compare") return 0.5;
  return 0.6;
}

export default async function sitemap({
  id,
}: {
  id: ShardId;
}): Promise<MetadataRoute.Sitemap> {
  const paths = shardPaths(id);
  // One lookup per distinct source set, not per URL: 7 locales x N paths collapse to a
  // handful of keys because the message files are part of the key.
  const stamp = new Map<string, Date>();
  const modifiedFor = (locale: string, path: string): Date => {
    const sources = [...shardSource(id, path), ...messagesFor(locale)];
    const key = sources.join("|");
    if (!stamp.has(key)) stamp.set(key, lastCommitFor(sources));
    return stamp.get(key)!;
  };

  return LOCALES.flatMap((locale) =>
    paths.map((path) => ({
      url: `${SITE}/${locale}${path}`,
      lastModified: modifiedFor(locale, path),
      changeFrequency: path === "" ? ("weekly" as const) : ("monthly" as const),
      priority: priorityFor(id, path),
      alternates: {
        languages: Object.fromEntries(
          LOCALES.map((l) => [l, `${SITE}/${l}${path}`]),
        ),
      },
    })),
  );
}
