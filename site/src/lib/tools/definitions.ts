/**
 * Tool registry for the ten static, client-side tools on /tools.
 * Every tool reads the same fact sources as the rest of the site; none predicts
 * performance or invents a specification. IDs are stable because they are used
 * as URL slugs, i18n keys and share-state keys.
 */
export const TOOL_IDS = [
  "pci-lookup",
  "module-guide",
  "spec-compare",
  "bench-compare",
  "build-filter",
  "build-compare",
  "power-budget",
  "download-source",
  "share-link",
  "export-summary",
] as const;

export type ToolId = (typeof TOOL_IDS)[number];
export const TOOL_SET: ReadonlySet<string> = new Set(TOOL_IDS);

/** Which sources a tool may read. Keeps the boundary explicit in code and tests. */
export type FactSource = "devices" | "specs" | "benchmarks" | "builds" | "downloads";

export interface ToolDefinition {
  id: ToolId;
  /** i18n key under `tools.items.<id>.` — the registry never holds display text. */
  labelKey: string;
  hintKey: string;
  sources: readonly FactSource[];
  /** Estimation tools must say so in the UI and in the exported summary. */
  estimate: boolean;
}

export const TOOLS: readonly ToolDefinition[] = [
  { id: "pci-lookup", labelKey: "tools.items.pci-lookup.label", hintKey: "tools.items.pci-lookup.hint", sources: ["devices", "specs"], estimate: false },
  { id: "module-guide", labelKey: "tools.items.module-guide.label", hintKey: "tools.items.module-guide.hint", sources: ["devices"], estimate: false },
  { id: "spec-compare", labelKey: "tools.items.spec-compare.label", hintKey: "tools.items.spec-compare.hint", sources: ["specs"], estimate: false },
  { id: "bench-compare", labelKey: "tools.items.bench-compare.label", hintKey: "tools.items.bench-compare.hint", sources: ["benchmarks", "devices"], estimate: false },
  { id: "build-filter", labelKey: "tools.items.build-filter.label", hintKey: "tools.items.build-filter.hint", sources: ["builds", "specs"], estimate: false },
  { id: "build-compare", labelKey: "tools.items.build-compare.label", hintKey: "tools.items.build-compare.hint", sources: ["builds"], estimate: false },
  { id: "power-budget", labelKey: "tools.items.power-budget.label", hintKey: "tools.items.power-budget.hint", sources: ["specs", "builds"], estimate: true },
  { id: "download-source", labelKey: "tools.items.download-source.label", hintKey: "tools.items.download-source.hint", sources: ["downloads"], estimate: false },
  { id: "share-link", labelKey: "tools.items.share-link.label", hintKey: "tools.items.share-link.hint", sources: ["devices", "builds"], estimate: false },
  { id: "export-summary", labelKey: "tools.items.export-summary.label", hintKey: "tools.items.export-summary.hint", sources: ["devices", "specs", "benchmarks", "builds", "downloads"], estimate: false },
];

export function getTool(id: string): ToolDefinition | undefined {
  return TOOLS.find((t) => t.id === id);
}

/** State kept in the URL for a tool. All fields are optional and validated on read. */
export interface ToolState {
  q?: string;
  cards?: string[];
  builds?: string[];
  module?: "merged" | "turing";
  vram?: number;
  psu?: number;
  otherW?: number;
  kind?: "official" | "mirror" | "github" | "alternative" | "all";
  harness?: "mma-loop" | "cutlass" | "all";
  useCase?: string;
  tier?: string;
  maxPrice?: number;
  software?: string;
  gpu?: string;
}
