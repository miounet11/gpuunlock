// Ten-tool boundary, pure helpers and route registration.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { TOOLS, TOOL_IDS, getTool } from "../src/lib/tools/definitions.ts";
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
  writeState,
} from "../src/lib/tools/calculators.ts";
import { DEVICES } from "../src/data/devices.ts";
import { BUILDS } from "../src/data/builds.ts";

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");
const LOCALES = ["en", "zh", "ja", "de", "fr", "es", "pt"];

function flatten(obj, prefix = "") {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? flatten(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

test("exactly ten tools with stable IDs and localized labels in every locale", () => {
  assert.equal(TOOL_IDS.length, 10);
  assert.equal(new Set(TOOL_IDS).size, 10);
  assert.equal(TOOLS.length, 10);
  for (const tool of TOOLS) {
    assert.equal(tool.id, tool.labelKey.split(".").slice(-2, -1)[0]);
    assert.ok(getTool(tool.id));
  }
  const base = flatten(JSON.parse(read("messages/en.json"))).sort();
  for (const loc of LOCALES) {
    const keys = flatten(JSON.parse(read(`messages/${loc}.json`))).sort();
    assert.deepEqual(keys, base, `${loc} message keys drifted`);
    const d = JSON.parse(read(`messages/${loc}.json`));
    for (const id of TOOL_IDS) {
      assert.ok(d.tools.items[id].label, `${loc}: ${id} label missing`);
      assert.ok(d.tools.items[id].hint, `${loc}: ${id} hint missing`);
      for (const key of Object.keys(d.tools.workspace)) {
        assert.ok(typeof d.tools.workspace[key] === "string", `${loc}: workspace.${key}`);
      }
    }
  }
});

test("lookup, module and spec tools only read published facts", () => {
  assert.deepEqual(pciLookup("10de:2684").map((d) => d.slug), ["rtx-4090"]);
  assert.ok(pciLookup("not-a-card").length === 0);
  assert.ok(pciLookup("").length === 0);
  const turing = moduleGuide("turing");
  assert.ok(turing.length > 0);
  assert.ok(turing.every((d) => d.chip.startsWith("TU")));
  const merged = moduleGuide("garbage"); // falls back to merged, never to all
  assert.ok(merged.every((d) => !d.chip.startsWith("TU")));
  const cols = specColumns(["rtx-4090", "unknown", "rtx-2080-ti"]);
  assert.equal(cols.length, 2);
  assert.equal(cols[0].spec.vramGB, 24);
  assert.equal(cols[0].spec.launchYear, 2022);
});

test("bench compare never crosses harnesses and keeps provenance", () => {
  const all = benchColumns(["rtx-4090"], "all");
  const mma = benchColumns(["rtx-4090"], "mma-loop");
  const cutlass = benchColumns(["rtx-4090"], "cutlass");
  assert.ok(mma.rows.length > 0);
  assert.ok(mma.rows.every((r) => r.harness === "mma-loop"));
  assert.ok(benchColumns(["rtx-4070-ti-super"], "cutlass").rows.length > 0);
  assert.ok(cutlass.rows.every((r) => r.harness === "cutlass"));
  assert.equal(all.rows.length, mma.rows.length + cutlass.rows.length);
  assert.ok(all.rows.every((r) => r.source.startsWith("https://")));
  assert.ok(benchColumns(["unknown"], "all").rows.length === 0);
});

test("build filter and comparison accept out-of-range selections safely", () => {
  assert.ok(filterBuilds({}).length === BUILDS.length);
  assert.ok(filterBuilds({ useCase: "llm", tier: "entry", maxPrice: 1 }).length === 0);
  assert.ok(filterBuilds({ cards: ["unknown", "rtx-3090"] }).every((b) => b.gpuSlugs.includes("rtx-3090")));
  assert.deepEqual(compareBuilds(["unknown"]), []);
  assert.equal(compareBuilds(["single-3090-llm", "single-3090-llm"]).length, 2);
});

test("power budget is arithmetic on published TDP and invalid inputs yield null", () => {
  const p = powerBudget("rtx-4090", 300, 850);
  assert.equal(p.gpuTdpW, 450);
  assert.equal(p.totalW, 750);
  assert.equal(p.headroomW, 100);
  assert.equal(p.estimate, true);
  assert.equal(powerBudget("rtx-4090", -5, 850).headroomW, null);
  assert.equal(powerBudget("unknown", 100, 850).headroomW, null);
  assert.equal(powerBudget("ga103-2414", 100, 850).headroomW, null); // no published TDP
});

test("URL state rejects unknown tools, invalid params and empty values", () => {
  const p = (s) => new URLSearchParams(s);
  assert.equal(readState(p("q=rtx"), "unknown-tool"), null);
  const s = readState(p("cards=rtx-4090,unknown&kind=hack&psu=abc&vram=-9&module=nope"), "pci-lookup");
  assert.deepEqual(s?.cards, ["rtx-4090"]);
  assert.equal(s?.kind, undefined);
  assert.equal(s?.psu, undefined);
  assert.equal(s?.vram, -9); // numeric input is validated by each tool's range
  assert.equal(s?.module, undefined);
  assert.ok(!writeState({ q: "" }).includes("q"));
  assert.equal(writeState({ cards: [] }), "");
});

test("download selector preserves URLs and source kinds", () => {
  const all = downloadSources("imux", "all");
  assert.ok(all.links.length > 0);
  assert.ok(all.links.every((l) => l.url.startsWith("https://")));
  const official = downloadSources("imux", "official");
  assert.ok(official.links.every((l) => l.kind === "official"));
  assert.equal(downloadSources("unknown", "all").links.length, 0);
});

test("summary export is text-only, labelled and never predicts", () => {
  const text = exportSummary({
    cards: ["rtx-4090", "unknown"],
    builds: ["single-3090-llm"],
    gpu: "rtx-4090",
    otherW: 300,
    psu: 850,
    software: "imux",
    kind: "official",
  });
  assert.match(text, /GeForce RTX 4090/);
  assert.match(text, /estimate, not measured/);
  assert.match(text, /https:\/\//);
  assert.doesNotMatch(text, /predict|FPS|预计|预测/);
  const empty = exportSummary({ cards: ["unknown"] });
  assert.match(empty, /No valid selection/);
});

test("tools are registered in navigation, sitemap and the shard index", () => {
  const layout = read("src/app/[locale]/layout.tsx");
  assert.match(layout, /href="\/tools"/);
  const sitemap = read("src/app/sitemap.ts");
  assert.match(sitemap, /case "tools"/);
  assert.match(sitemap, /TOOL_IDS\.map/);
  assert.match(sitemap, /src\/lib\/tools\/calculators\.ts/);
  const index = read("src/app/sitemap.xml/route.ts");
  for (const shard of ["core", "cards", "modes", "ids", "compare", "best", "builds", "tools"]) {
    assert.match(index, new RegExp(`"${shard}"`));
  }
  const route = read("src/app/[locale]/tools/[tool]/page.tsx");
  assert.match(route, /generateStaticParams/);
  assert.match(route, /getTool\(tool\)/);
});
