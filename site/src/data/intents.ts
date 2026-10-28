// Programmatic long-tail pages, derived from the same registries the rest of the site
// renders from. Nothing here is a hand-kept URL list: every page below is a function of
// ACCEPTED_IDS, DEVICES and BENCH_RUNS, so a new card or a corrected measurement moves the
// pages without a second edit.
//
// Why long tail at all: the questions people actually type are narrow — "10de 2684 linux",
// "RTX 3090 vs 3080 unlock", "which card for FP8 on Linux". A single /gpus table answers
// none of them directly, and an answer engine quoting that table cannot say which board a
// number belongs to. One page per question, each with its own facts and its own canonical
// URL, is what makes the site quotable at that granularity.
//
// Every page must stand on published data. Where a number does not exist the page says so
// in the same sentence as the thing it is missing, rather than omitting the row.

import { ACCEPTED_IDS, DEVICES, type Device, type DeviceStatus } from "./devices.ts";
import { familyOf, type Family } from "./families.ts";
import { BENCH_RUNS } from "./benchmarks.ts";
import { MODE_GROUPS, groupForRow, type ModeGroupId } from "./modes.ts";

export const LOCALES = ["en", "zh", "ja", "de", "fr", "es", "pt"] as const;
export type Locale = (typeof LOCALES)[number];

export type Module = "merged" | "turing";

export function moduleOf(chip: string): Module {
  return chip.startsWith("TU") ? "turing" : "merged";
}

/** `10de:2684` -> `10de-2684`. A colon survives in a URL but some clients mangle it. */
export function pciSlug(pciId: string): string {
  return pciId.replace(":", "-").toLowerCase();
}

export function parsePciSlug(slug: string): string | null {
  const m = /^(10de)-([0-9a-f]{4})$/i.exec(slug);
  return m ? `${m[1].toLowerCase()}:${m[2].toLowerCase()}` : null;
}

/* ------------------------------------------------------------------ device ID pages */

export interface PciIntent {
  slug: string;
  pciId: string;
  chip: string;
  family: Family;
  module: Module;
  /** The accepted list is the authority on whether the module matches; a device page is
   *  the authority on whether anyone wrote the board up. They are not the same thing. */
  status: DeviceStatus;
  deviceSlug: string | null;
}

const DEVICE_BY_PCI = new Map<string, Device>();
for (const d of DEVICES) {
  // rtx-3080-20gb and one other board share 10de:2206. Keep the first; the page for the
  // second is still reachable from the card index.
  if (!DEVICE_BY_PCI.has(d.pciId)) DEVICE_BY_PCI.set(d.pciId, d);
}

export const PCI_INTENTS: PciIntent[] = Object.entries(ACCEPTED_IDS).flatMap(([chip, ids]) => {
  const family = familyOf(chip);
  if (!family) return [];
  return ids.map((raw) => {
    const pciId = String(raw).toLowerCase().replace(/^0x/, "10de:");
    const device = DEVICE_BY_PCI.get(pciId);
    const sameChip = device && device.chip === chip ? device : null;
    return {
      slug: pciSlug(pciId),
      pciId,
      chip,
      family,
      module: moduleOf(chip),
      // No card page means nobody has published a compatibility report for this exact ID,
      // so "accepted but untested" is the only honest label.
      status: sameChip ? sameChip.status : "untested",
      deviceSlug: sameChip?.slug ?? null,
    };
  });
});

export function getPciIntent(slug: string): PciIntent | undefined {
  return PCI_INTENTS.find((p) => p.slug === slug.toLowerCase());
}

export function pciIdsOnChip(chip: string, exceptSlug: string): PciIntent[] {
  return PCI_INTENTS.filter((p) => p.chip === chip && p.slug !== exceptSlug);
}

/* ------------------------------------------------------------------ comparison pages */

export interface Comparison {
  slug: string;
  a: Device;
  b: Device;
  family: Family;
  aModule: Module;
  bModule: Module;
}

function compareSlug(a: string, b: string): string {
  // Ordered by slug so a pair has exactly one URL, whichever side a reader arrives from.
  return [a, b].sort().join("-vs-");
}

/**
 * Pairs are drawn from one generation only. Comparing an Ada board against a Turing board
 * would produce a page whose two halves were measured on different harnesses, and any
 * ranking on it would be an artifact of the comparison rather than a property of the cards.
 */
export const COMPARISONS: Comparison[] = (() => {
  const out: Comparison[] = [];
  for (const family of ["Ada", "Ampere", "Turing"] as const) {
    const members = DEVICES.filter((d) => familyOf(d.chip) === family).sort((x, y) =>
      x.slug < y.slug ? -1 : 1,
    );
    for (let i = 0; i < members.length; i++) {
      for (let j = i + 1; j < members.length; j++) {
        out.push({
          slug: compareSlug(members[i].slug, members[j].slug),
          a: members[i],
          b: members[j],
          family,
          aModule: moduleOf(members[i].chip),
          bModule: moduleOf(members[j].chip),
        });
      }
    }
  }
  return out;
})();

export function getComparison(slug: string): Comparison | undefined {
  return COMPARISONS.find((c) => c.slug === slug);
}

export function comparisonsFor(slug: string, limit = 6): Comparison[] {
  return COMPARISONS.filter((c) => c.a.slug === slug || c.b.slug === slug).slice(0, limit);
}

/* ------------------------------------------------------------------ measured facts */

export interface MeasuredFact {
  cardSlug: string;
  chip: string;
  /** Peak stock-to-unlocked ratio across the given groups, 1 when nothing moved. */
  peak: number;
  groups: ModeGroupId[];
  /** Groups whose ratio rounded to at least 1.05 — the paths a reader would notice. */
  moved: ModeGroupId[];
}

function factsFor(cardSlug: string, groups: readonly ModeGroupId[]): MeasuredFact {
  const run = BENCH_RUNS.find((r) => r.cardSlug === cardSlug);
  const hit: ModeGroupId[] = [];
  let peak = 1;
  for (const row of run?.rows ?? []) {
    const group = groupForRow(row.cardSlug, row.mode, row.iters);
    if (!group || !groups.includes(group)) continue;
    if (!hit.includes(group)) hit.push(group);
    if (row.ratio > peak) peak = row.ratio;
  }
  return {
    cardSlug,
    chip: run?.chip ?? "",
    peak,
    groups: hit,
    moved: hit.filter((g) => {
      const rows = (run?.rows ?? []).filter(
        (r) => groupForRow(r.cardSlug, r.mode, r.iters) === g && r.ratio >= 1.05,
      );
      return rows.length > 0;
    }),
  };
}

export function measuredFacts(groups: readonly ModeGroupId[]): MeasuredFact[] {
  return BENCH_RUNS.filter((r) => r.rows.some((row) => {
    const g = groupForRow(row.cardSlug, row.mode, row.iters);
    return g !== undefined && groups.includes(g);
  }))
    .map((r) => factsFor(r.cardSlug, groups))
    .sort((x, y) => y.peak - x.peak);
}

const hasRun = (slug: string) => BENCH_RUNS.some((r) => r.cardSlug === slug);

/**
 * Whether the rows behind a card's numbers were copied from an upstream table rather than
 * measured here. Every surface that prints a ratio has to say which, because the status
 * badge alone does not: the 2080 Ti is `measured` in the sense that the project holds
 * evidence for it, but the four rows are a transcription.
 */
export const isTranscribed = (slug: string): boolean =>
  BENCH_RUNS.find((r) => r.cardSlug === slug)?.transcribed ?? false;

/**
 * Peak gain over every measured path, or null when the board has no published row.
 * Null and 1.00 are different answers: one says "nobody measured this", the other says
 * "measured, and unlocking did not move it". A comparison table that printed 1.00× for
 * an unmeasured board would be inventing a result.
 */
export function peakGainFor(device: Device): number | null {
  const run = BENCH_RUNS.find((r) => r.cardSlug === device.slug);
  if (!run || run.rows.length === 0) return null;
  return run.rows.reduce((best, row) => (row.ratio > best ? row.ratio : best), 1);
}

/* ------------------------------------------------------------------ best-for pages */

export type BestKind = "measured" | "boards";

export interface BestFor {
  slug: string;
  kind: BestKind;
  /** Which mode groups the ranking is computed over. Empty for board-list pages. */
  groups: ModeGroupId[];
  /** Restricts a board-list page to one generation. */
  family?: Family;
  /** English copy. A locale that has not translated the use case falls back to this. */
  en: { title: string; intro: string; description: string };
}

const gated = MODE_GROUPS.filter((g) => g.gated).map((g) => g.id);
const free = MODE_GROUPS.filter((g) => !g.gated).map((g) => g.id);

export const BEST_FOR: BestFor[] = [
  {
    slug: "llm-fp16-inference",
    kind: "measured",
    groups: gated.filter((g) => g.startsWith("tensor-") || g === "gemm-f16-f32"),
    en: {
      title: "Best card for FP16 LLM inference on Linux",
      description:
        "What the unlock module changes on the rate-limited tensor paths, which cards have same-card numbers, which board's rows are transcribed from upstream, and which boards have none.",
      intro:
        "FP16 and BF16 with an FP32 accumulator are the paths the unlock module actually lifts. Ranked on same-card figures; a transcribed row is marked as such where it appears.",
    },
  },
  {
    slug: "fp8-inference",
    kind: "measured",
    groups: ["tensor-fp8"],
    en: {
      title: "Best card for FP8 inference on Linux",
      description:
        "FP8 is not behind the speed-select fuse, so the unlock module does not move it. What that means when you are choosing a board for FP8.",
      intro:
        "FP8 tensor throughput was never rate-limited, so no board gains from unlocking on this path. The ranking below is the honest one: every measured board sits at 1.00×.",
    },
  },
  {
    slug: "int8-quantized",
    kind: "measured",
    groups: ["tensor-int8", "tensor-int4", "dp4a"],
    en: {
      title: "Best card for INT8 and INT4 inference on Linux",
      description:
        "Integer tensor throughput is not rate-limited by the speed-select fuse. Measured stock-versus-unlocked rows for INT8, INT4 and DP4A.",
      intro:
        "Integer paths were never behind the fuse. Unlocking does not raise them, and a page that claimed otherwise would be selling you a kernel that does nothing here.",
    },
  },
  {
    slug: "rtx-20-series",
    kind: "boards",
    family: "Turing",
    groups: [],
    en: {
      title: "RTX 20 series boards: which unlock module",
      description:
        "TU102, TU104 and TU106 are handled by a separate Turing module, not the merged Ampere/Ada one. Every accepted board and what is known about it.",
      intro:
        "The RTX 20 series does not use the merged Ampere/Ada module. It has its own project, its own device IDs and its own evidence base.",
    },
  },
  {
    slug: "ampere-boards",
    kind: "boards",
    family: "Ampere",
    groups: [],
    en: {
      title: "Ampere boards: what is actually measured",
      description:
        "Nine GA10x boards are listed, none with a same-card measurement. What the statuses mean before you read any gain figure into them.",
      intro:
        "Ampere is covered by compatibility reports, not by measurements made under this project's control. That distinction is the whole point of this page.",
    },
  },
  {
    slug: "ada-boards",
    kind: "boards",
    family: "Ada",
    groups: [],
    en: {
      title: "Ada boards: measured unlock gains",
      description:
        "AD102 and AD103 boards with published same-card stock-versus-unlocked rows, including the paths that did not move.",
      intro:
        "Ada is the only generation here with same-card measurements. Both boards are listed with their full row set, not just the headline number.",
    },
  },
];

export function getBestFor(slug: string): BestFor | undefined {
  return BEST_FOR.find((b) => b.slug === slug);
}

export interface BestRow {
  device: Device;
  peak: number;
  moved: ModeGroupId[];
  /**
   * The run's provenance for this row's numbers. `device.status` says "measured" for the
   * 2080 Ti, which is true of the project's evidence but not of the run: those four rows
   * were transcribed from an upstream table. A ranking that printed them under a
   * "measured" badge was ranking a copy as if it had been reproduced here.
   */
  transcribed: boolean;
}

/** Rows for a best-for page. Board-list pages carry no ranking and no gain column. */
export function bestRows(best: BestFor): BestRow[] {
  const pool = best.family ? DEVICES.filter((d) => familyOf(d.chip) === best.family) : DEVICES;
  if (best.kind === "boards") {
    return pool.map((device) => ({ device, peak: 1, moved: [], transcribed: false }));
  }
  const bySlug = new Map(pool.map((d) => [d.slug, d]));
  return measuredFacts(best.groups)
    .filter((f) => bySlug.has(f.cardSlug))
    .map((f) => ({
      device: bySlug.get(f.cardSlug)!,
      peak: f.peak,
      moved: f.moved,
      transcribed: BENCH_RUNS.find((r) => r.cardSlug === f.cardSlug)?.transcribed ?? false,
    }))
    // A board with no row in these groups is listed last rather than scored as zero.
    .sort((x, y) => y.peak - x.peak || x.device.slug.localeCompare(y.device.slug));
}

/** Boards in the generation that carry no same-card measurement at all. */
export function unmeasuredBoards(best: BestFor): Device[] {
  const pool = best.family ? DEVICES.filter((d) => familyOf(d.chip) === best.family) : DEVICES;
  return pool.filter((d) => !hasRun(d.slug));
}

/** Other use cases worth linking from this one, excluding itself. */
export function otherBest(slug: string, limit = 5): BestFor[] {
  const self = getBestFor(slug);
  return BEST_FOR.filter((b) => b.slug !== slug).sort((x, y) => {
    // Pages over the same mode groups are the nearest neighbours.
    const overlap = (b: BestFor) => b.groups.filter((g) => self?.groups.includes(g)).length;
    return overlap(y) - overlap(x) || x.slug.localeCompare(y.slug);
  }).slice(0, limit);
}

export { free as FREE_MODE_GROUPS, gated as GATED_MODE_GROUPS };
