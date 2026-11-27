"use client";

import { useMemo, useState } from "react";
import { Link } from "@/i18n/navigation";
import { DEVICES } from "@/data/devices";
import { BUILDS } from "@/data/builds";
import { DOWNLOADS } from "@/data/downloads";
import { type ToolId, type ToolState, TOOL_SET } from "@/lib/tools/definitions";
import {
  benchColumns,
  compareBuilds,
  downloadSources,
  exportSummary,
  filterBuilds,
  moduleGuide,
  pciLookup,
  powerBudget,
  readState,
  specColumns,
  toolHref,
  writeState,
} from "@/lib/tools/calculators";

export interface WorkspaceLabels {
  unpublished: string;
  empty: string;
  loading: string;
  resultCount: string;
  selectCard: string;
  selectCards: string;
  search: string;
  searchPlaceholder: string;
  module: string;
  harness: string;
  all: string;
  useCase: string;
  tier: string;
  maxPrice: string;
  software: string;
  kind: string;
  psu: string;
  otherW: string;
  gpu: string;
  apply: string;
  reset: string;
  copy: string;
  copied: string;
  download: string;
  estimateNote: string;
  noPrediction: string;
  shareTitle: string;
  shareHint: string;
  exportTitle: string;
  exportHint: string;
  exportRun: string;
  colSpec: string;
  colValue: string;
  colCard: string;
  colMode: string;
  colHarness: string;
  colStock: string;
  colUnlocked: string;
  colGain: string;
  colSource: string;
  colBuild: string;
  colParts: string;
  colLink: string;
  headroom: string;
  total: string;
  vram: string;
  tdp: string;
}

const MAX_CARDS = 4;

export function ToolWorkspace({
  tool,
  initialState,
  labels,
}: {
  tool: string;
  initialState: Record<string, string | string[]>;
  labels: WorkspaceLabels;
}) {
  const params = useMemo(() => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(initialState)) {
      if (Array.isArray(v)) p.set(k, v.join(","));
      else p.set(k, v);
    }
    return p;
  }, [initialState]);
  const [state, setState] = useState<ToolState>(() => readState(params, tool) ?? {});
  const [copied, setCopied] = useState(false);

  if (!TOOL_SET.has(tool)) return null;

  const update = (patch: Partial<ToolState>) => {
    setState((s) => ({ ...s, ...patch }));
    setCopied(false);
  };
  const dash = (v: unknown) => (v === null || v === undefined || v === "" ? labels.unpublished : String(v));

  const cardOptions = DEVICES.map((d) => ({ value: d.slug, label: d.name }));
  const buildOptions = BUILDS.map((b) => ({ value: b.slug, label: b.slug }));
  const softwareOptions = DOWNLOADS.map((d) => ({ value: d.id, label: d.name }));

  const cardPicker = (key: "cards" | "builds" | "software", options: { value: string; label: string }[]) => (
    <div className="cluster">
      {options.map((o) => {
        const current = key === "software" ? state.software : key === "builds" ? state.builds?.[0] : state.cards?.[0];
        const active = current === o.value;
        return (
          <button
            type="button"
            key={o.value}
            className="chip"
            aria-pressed={active}
            onClick={() => {
              if (key === "software") update({ software: o.value });
              else update({ [key]: active ? [] : [o.value] });
            }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );

  const multiPicker = (options: { value: string; label: string }[]) => {
    const selected = state.cards ?? [];
    return (
      <div className="cluster">
        {options.map((o) => {
          const active = selected.includes(o.value);
          return (
            <button
              type="button"
              key={o.value}
              className="chip"
              aria-pressed={active}
              onClick={() => {
                const next = active ? selected.filter((s) => s !== o.value) : [...selected, o.value];
                if (next.length <= MAX_CARDS) update({ cards: next });
              }}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    );
  };

  const num = (key: "psu" | "otherW" | "vram" | "maxPrice", label: string) => (
    <label className="stack">
      <span>{label}</span>
      <input
        type="number"
        min={0}
        value={state[key] ?? ""}
        onChange={(e) => update({ [key]: e.target.value === "" ? undefined : Number(e.target.value) })}
      />
    </label>
  );

  const select = (
    key: "module" | "harness" | "kind" | "useCase" | "tier",
    label: string,
    options: { value: string; label: string }[],
  ) => (
    <label className="stack">
      <span>{label}</span>
      <select value={String(state[key] ?? "all")} onChange={(e) => update({ [key]: e.target.value })}>
        <option value="all">{labels.all}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );

  const linkBox = (href: string) => (
    <div className="cluster">
      <code>{href}</code>
      <button
        type="button"
        className="btn btn-sm"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(href);
            setCopied(true);
          } catch {
            setCopied(false);
          }
        }}
      >
        {copied ? labels.copied : labels.copy}
      </button>
    </div>
  );

  const table = (head: string[], body: string[][]) => (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr>
        </thead>
        <tbody>
          {body.length === 0 ? (
            <tr><td colSpan={head.length}>{labels.empty}</td></tr>
          ) : (
            body.map((row, i) => (
              <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );

  let content: React.ReactNode = null;

  switch (tool) {
    case "pci-lookup": {
      const results = pciLookup(state.q ?? "");
      content = (
        <>
          <label className="stack">
            <span>{labels.search}</span>
            <input
              type="search"
              value={state.q ?? ""}
              placeholder={labels.searchPlaceholder}
              onChange={(e) => update({ q: e.target.value })}
            />
          </label>
          <p className="meta">{labels.resultCount}: {results.length}</p>
          {table(
            [labels.colCard, "PCI ID", "Chip", "VRAM", "TDP"],
            results.map((d) => {
              const s = specColumns([d.slug])[0]?.spec;
              return [d.name, d.pciId, d.chip, dash(s?.vramGB), `${dash(s?.tdpW)} W`];
            }),
          )}
        </>
      );
      break;
    }
    case "module-guide": {
      const rows = moduleGuide(state.module);
      content = (
        <>
          {select("module", labels.module, [
            { value: "merged", label: "merged" },
            { value: "turing", label: "Turing" },
          ])}
          {table([labels.colCard, "Chip", "PCI ID"], rows.map((d) => [d.name, d.chip, d.pciId]))}
        </>
      );
      break;
    }
    case "spec-compare": {
      const cols = specColumns(state.cards ?? []);
      const rows: [string, (typeof cols)[number]["spec"] extends infer S ? (c: { spec: S }) => unknown : never][] = [];
      void rows;
      const fields: [string, (s: (typeof cols)[number]["spec"]) => unknown][] = [
        ["VRAM", (s) => s?.vramGB],
        ["TDP", (s) => s?.tdpW],
        ["CUDA", (s) => s?.cudaCores],
        ["SM", (s) => s?.smCount],
        ["Bus", (s) => s?.bus],
        ["Memory bus", (s) => s?.memoryBusBits],
        ["Year", (s) => s?.launchYear],
      ];
      content = (
        <>
          {multiPicker(cardOptions)}
          {table(
            [labels.colSpec, ...cols.map((c) => c.device.name)],
            fields.map(([name, get]) => [name, ...cols.map((c) => dash(get(c.spec)))]),
          )}
        </>
      );
      break;
    }
    case "bench-compare": {
      const chosen = state.cards ?? [];
      const { rows, harness } = benchColumns(chosen, state.harness);
      content = (
        <>
          {multiPicker(cardOptions)}
          {select("harness", labels.harness, [
            { value: "mma-loop", label: "mma-loop" },
            { value: "cutlass", label: "CUTLASS" },
          ])}
          <p className="meta">{labels.noPrediction} · {harness}</p>
          {table(
            [labels.colCard, labels.colMode, labels.colHarness, labels.colStock, labels.colUnlocked, labels.colGain, labels.colSource],
            rows.map((r) => [r.card, r.mode, r.harness, `${r.stock}`, `${r.unlocked}`, `${r.ratio}×`, r.transcribed ? `${labels.unpublished} (transcribed)` : labels.unpublished]),
          )}
          <p className="meta">{rows[0]?.source ?? ""}</p>
        </>
      );
      break;
    }
    case "build-filter": {
      const rows = filterBuilds({
        useCase: state.useCase,
        tier: state.tier,
        maxPrice: state.maxPrice,
        cards: state.cards,
      });
      content = (
        <>
          {select("useCase", labels.useCase, [
            { value: "llm", label: "LLM" },
            { value: "gaming", label: "Gaming" },
            { value: "rendering", label: "Rendering" },
            { value: "workstation", label: "Workstation" },
            { value: "budget", label: "Budget" },
          ])}
          {select("tier", labels.tier, [
            { value: "entry", label: "Entry" },
            { value: "mainstream", label: "Mainstream" },
            { value: "high", label: "High" },
            { value: "workstation", label: "Workstation" },
          ])}
          {num("maxPrice", labels.maxPrice)}
          {multiPicker(cardOptions)}
          {table(
            [labels.colBuild, labels.colParts, labels.colLink],
            rows.map((b) => [b.slug, b.parts.map((p) => p.choice).join(", "), toolHref("build-compare", { builds: [b.slug] })]),
          )}
        </>
      );
      break;
    }
    case "build-compare": {
      const rows = compareBuilds(state.builds ?? []);
      content = (
        <>
          {cardPicker("builds", buildOptions)}
          {table(
            [labels.colBuild, labels.colParts],
            rows.map((b) => [b.slug, b.parts.map((p) => `${p.role}: ${p.choice}`).join(" · ")]),
          )}
          <p className="meta">{labels.noPrediction}</p>
        </>
      );
      break;
    }
    case "power-budget": {
      const result = powerBudget(state.gpu ?? "", state.otherW, state.psu);
      content = (
        <>
          {cardPicker("software", cardOptions.map((o) => ({ value: o.value, label: o.label })))}
          {num("otherW", labels.otherW)}
          {num("psu", labels.psu)}
          <p className="callout">{labels.estimateNote}</p>
          {table(
            [labels.colSpec, labels.colValue],
            [
              [labels.gpu, dash(result.gpuTdpW && `${result.gpuTdpW} W`)],
              [labels.otherW, dash(result.otherW && `${result.otherW} W`)],
              [labels.total, dash(result.totalW && `${result.totalW} W`)],
              [labels.psu, dash(result.psuW && `${result.psuW} W`)],
              [labels.headroom, dash(result.headroomW !== null && `${result.headroomW} W`)],
            ],
          )}
        </>
      );
      break;
    }
    case "download-source": {
      const result = downloadSources(state.software ?? "", state.kind);
      content = (
        <>
          {cardPicker("software", softwareOptions)}
          {select("kind", labels.kind, [
            { value: "official", label: "official" },
            { value: "mirror", label: "mirror" },
            { value: "github", label: "GitHub" },
            { value: "alternative", label: "alternative" },
          ])}
          {table(
            [labels.colLink, labels.kind],
            result.links.map((l) => [`<a href="${l.url}" rel="noopener">${l.label}</a>`, l.kind]),
          )}
        </>
      );
      break;
    }
    case "share-link": {
      const href = toolHref((state.cards?.[0] ?? "pci-lookup") as ToolId, state);
      content = (
        <>
          <p>{labels.shareHint}</p>
          {multiPicker(cardOptions)}
          {linkBox(href)}
        </>
      );
      break;
    }
    case "export-summary": {
      const summary = exportSummary(state);
      content = (
        <>
          <p>{labels.exportHint}</p>
          {multiPicker(cardOptions)}
          {cardPicker("builds", buildOptions)}
          {cardPicker("software", softwareOptions)}
          <pre className="mono">{summary}</pre>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              const blob = new Blob([summary], { type: "text/plain;charset=utf-8" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "gpu-unlock-summary.txt";
              a.click();
              URL.revokeObjectURL(url);
            }}
          >
            {labels.download}
          </button>
        </>
      );
      break;
    }
  }

  return (
    <section className="section">
      <div className="cluster">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setState({})}>
          {labels.reset}
        </button>
        <Link className="btn btn-ghost btn-sm" href={toolHref(tool as ToolId, state)}>
          {labels.apply}
        </Link>
        <code>{writeState(state)}</code>
      </div>
      {content}
    </section>
  );
}
