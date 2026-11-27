/**
 * Pure helpers behind /tools. No fetch, no clock, no randomness: every function is
 * deterministic so the same URL always yields the same table and the same export.
 * Missing data is represented by `null` and rendered by the UI as "not published" —
 * never coerced to zero, never predicted.
 */
import { DEVICES } from "../../data/devices.ts";
import { GPU_SPECS } from "../../data/specs.ts";
import { BENCH_RUNS } from "../../data/benchmarks.ts";
import { BUILDS } from "../../data/builds.ts";
import { DOWNLOADS } from "../../data/downloads.ts";
import { moduleOf } from "../../data/intents.ts";
import { TOOL_SET, type ToolId, type ToolState } from "./definitions.ts";

export const UNPUBLISHED = null;

export function validSlugs(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  const known = new Set(DEVICES.map((d) => d.slug));
  return ids.filter((s): s is string => typeof s === "string" && known.has(s)).slice(0, 8);
}

export function validBuildSlugs(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  const known = new Set(BUILDS.map((b) => b.slug));
  return ids.filter((s): s is string => typeof s === "string" && known.has(s)).slice(0, 8);
}

export function pciLookup(query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return DEVICES.filter(
    (d) =>
      d.name.toLowerCase().includes(q) ||
      d.chip.toLowerCase().includes(q) ||
      d.pciId.toLowerCase().includes(q) ||
      d.pciId.replace(":", "-").toLowerCase().includes(q),
  ).slice(0, 30);
}

export function moduleGuide(module: unknown) {
  const value = module === "turing" ? "turing" : "merged";
  return DEVICES.filter((d) => moduleOf(d.chip) === value);
}

export function specColumns(slugs: string[]) {
  const chosen = validSlugs(slugs);
  return chosen.map((slug) => ({
    device: DEVICES.find((d) => d.slug === slug)!,
    spec: GPU_SPECS.find((s) => s.slug === slug) ?? null,
  }));
}

/** Same-card rows only, grouped by harness. A row without a harness value is mma-loop. */
export function benchColumns(slugs: string[], harness: unknown) {
  const chosen = validSlugs(slugs);
  const wanted = harness === "cutlass" || harness === "mma-loop" ? harness : "all";
  const rows = BENCH_RUNS.flatMap((run) =>
    run.rows
      .filter((r) => chosen.includes(r.cardSlug))
      .filter((r) => wanted === "all" || (r.harness ?? "mma-loop") === wanted)
      .map((r) => ({ ...r, harness: r.harness ?? "mma-loop", source: run.source, transcribed: run.transcribed })),
  );
  return { rows, harness: wanted };
}

export function filterBuilds(opts: { useCase?: string; tier?: string; maxPrice?: unknown; cards?: unknown }) {
  const cards = validSlugs(opts.cards);
  return BUILDS.filter((b) => {
    if (opts.useCase && opts.useCase !== "all" && b.useCase !== opts.useCase) return false;
    if (opts.tier && opts.tier !== "all" && b.tier !== opts.tier) return false;
    const max = Number(opts.maxPrice);
    if (Number.isFinite(max) && max > 0 && b.priceRange.low > max) return false;
    return cards.length === 0 || cards.some((s) => b.gpuSlugs.includes(s));
  });
}

export function compareBuilds(slugs: unknown) {
  const chosen = validBuildSlugs(slugs);
  return chosen.map((slug) => BUILDS.find((b) => b.slug === slug)!);
}

/**
 * Published-headroom estimate. headroom = PSU − (GPU TDP + otherWatts).
 * This is arithmetic on published board power, not a measurement and not a
 * compatibility verdict; the UI repeats that distinction next to the result.
 */
export function powerBudget(gpuSlug: string, otherWatts: unknown, psuWatts: unknown) {
  const spec = GPU_SPECS.find((s) => s.slug === gpuSlug) ?? null;
  const other = Number(otherWatts);
  const psu = Number(psuWatts);
  const valid = spec?.tdpW != null && Number.isFinite(other) && Number.isFinite(psu) && other >= 0 && psu > 0;
  const total = valid ? spec!.tdpW! + other : null;
  return {
    spec,
    gpuTdpW: spec?.tdpW ?? null,
    otherW: valid ? other : null,
    psuW: valid ? psu : null,
    totalW: total,
    headroomW: total === null ? null : psu - total,
    estimate: true,
  };
}

export function downloadSources(softwareId: string, kind: unknown) {
  const sw = DOWNLOADS.find((d) => d.id === softwareId) ?? null;
  const kinds = ["official", "mirror", "github", "alternative"];
  const wanted = kinds.includes(String(kind)) ? String(kind) : "all";
  return {
    software: sw,
    kind: wanted,
    links: sw ? sw.links.filter((l) => wanted === "all" || l.kind === wanted) : [],
  };
}

/** Strict URL-state reader: unknown keys are dropped, unknown tool IDs return null. */
/** Accepts both URLSearchParams and Next's readonly search-params type. */
export function readState(params: { get(key: string): string | null }, tool: string): ToolState | null {
  if (!TOOL_SET.has(tool)) return null;
  const state: ToolState = {};
  const str = (key: string) => params.get(key) ?? undefined;
  const list = (key: string) => {
    const raw = params.get(key);
    return raw ? raw.split(",").filter(Boolean) : undefined;
  };
  const num = (key: string) => {
    const raw = params.get(key);
    if (raw === null || raw === "") return undefined;
    const n = Number(raw);
    return Number.isFinite(n) ? n : undefined;
  };
  state.q = str("q");
  state.cards = validSlugs(list("cards") ?? []);
  state.builds = validBuildSlugs(list("builds") ?? []);
  state.module = str("module") === "turing" ? "turing" : str("module") === "merged" ? "merged" : undefined;
  state.vram = num("vram");
  state.psu = num("psu");
  state.otherW = num("otherW");
  const kind = str("kind");
  if (kind && ["official", "mirror", "github", "alternative", "all"].includes(kind)) state.kind = kind as ToolState["kind"];
  const harness = str("harness");
  if (harness && ["mma-loop", "cutlass", "all"].includes(harness)) state.harness = harness as ToolState["harness"];
  state.useCase = str("useCase");
  state.tier = str("tier");
  state.maxPrice = num("maxPrice");
  state.software = str("software");
  state.gpu = str("gpu");
  return state;
}

/** Serialise back to a shareable query string, dropping empty values. */
export function writeState(state: ToolState): string {
  const p = new URLSearchParams();
  for (const [key, value] of Object.entries(state)) {
    if (value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) continue;
    p.set(key, Array.isArray(value) ? value.join(",") : String(value));
  }
  return p.toString();
}

/** Plain-text summary for the export tool. Facts only; estimates are labelled. */
export function exportSummary(state: ToolState): string {
  const lines: string[] = ["GPU Unlock — tool summary", ""];
  const cards = specColumns(state.cards ?? []);
  if (cards.length) {
    lines.push("Selected cards:");
    for (const { device, spec } of cards) {
      lines.push(
        `- ${device.name} (${device.pciId}, ${device.chip}): VRAM ${
          spec?.vramGB ?? "not published"
        }, TDP ${spec?.tdpW ?? "not published"} W, source ${spec?.source ?? "not published"}`,
      );
    }
    lines.push("");
  }
  const benches = benchColumns(state.cards ?? [], state.harness);
  if (benches.rows.length) {
    lines.push("Published same-card measurements (published data only):");
    for (const r of benches.rows) {
      lines.push(
        `- ${r.card} ${r.mode} [${r.harness}]: ${r.stock} → ${r.unlocked} ${r.unit} (${r.ratio}×)${
          r.transcribed ? " [transcribed]" : ""
        } — ${r.source}`,
      );
    }
    lines.push("");
  }
  const builds = compareBuilds(state.builds ?? []);
  if (builds.length) {
    lines.push("Selected PC builds (parts lists, not system benchmarks):");
    for (const b of builds) {
      lines.push(`- ${b.slug}: ${b.parts.map((p) => `${p.role}=${p.choice}`).join("; ")}`);
    }
    lines.push("");
  }
  if (state.gpu) {
    const p = powerBudget(state.gpu, state.otherW, state.psu);
    if (p.headroomW !== null) {
      lines.push(
        `Power headroom (estimate, not measured): ${p.psuW} W PSU − (${p.gpuTdpW} W GPU + ${p.otherW} W other) = ${p.headroomW} W.`,
      );
      lines.push("");
    }
  }
  const dl = downloadSources(state.software ?? "", state.kind);
  if (dl.software) {
    lines.push(`Download sources for ${dl.software.name} (links unchanged):`);
    for (const l of dl.links) lines.push(`- [${l.kind}] ${l.label}: ${l.url}`);
  }
  if (lines.length === 2) lines.push("No valid selection was supplied. Nothing was inferred.");
  return lines.join("\n").trim() + "\n";
}

export function toolHref(tool: ToolId, state: ToolState = {}): string {
  const query = writeState(state);
  return `/tools/${tool}${query ? `?${query}` : ""}`;
}
