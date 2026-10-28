import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { auditSite } from "../scripts/geo-audit.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * The auditor is the thing that keeps the GEO assets honest, so it is tested against a
 * fixture rather than only against this repo: a check that can only ever say "ok" on the
 * tree it ships with is not a check.
 */
function fixture(files) {
  const dir = mkdtempSync(join(tmpdir(), "geo-audit-"));
  for (const [rel, body] of Object.entries(files)) {
    const p = join(dir, rel);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, body);
  }
  return dir;
}

const PAGE = `
export function generateStaticParams() { return []; }
export const dynamicParams = false;
export async function generateMetadata() { return {}; }
export default function P() { return <p>Transcribed from the upstream project.</p>; }
`;

const SITE = "https://example.test";

/** A hub renders at least one Link into its own dynamic child set. */
function HUB(seg) {
  return `export const dynamicParams = false;
export function generateStaticParams() { return []; }
export async function generateMetadata() { return {}; }
export default function Hub() { return <><p>Transcribed.</p><ul><li><Link href={\`/${seg}/\${slug}\`}>{slug}</Link></li></ul></>; }`;
}

function AI_LIST() {
  return ["GPTBot", "OAI-SearchBot", "ClaudeBot", "PerplexityBot", "Google-Extended", "CCBot"]
    .map((a) => `{ userAgent: "${a}", allow: "/" }`)
    .join(",\n") + `,\n// sitemap\n`;
}

const COMPLETE = {
  "src/app/robots.ts": AI_LIST(),
  "src/app/sitemap.ts": `export async function generateSitemaps(){}
const SHARDS=["core","cards","modes","ids","compare","best"];`,
  "src/app/llms.txt/route.ts": `
  lines.push("## One"); lines.push("## Two"); lines.push("## Three");
  lines.push("Transcribed from upstream."); lines.push("- [x](${SITE}/en/x)");`,
  "src/app/llms-full.txt/route.ts": `export function GET(){return "Transcribed.";}`,
  "src/app/sitemap.xml/route.ts": `const SHARDS = ["core","cards","modes","ids","compare","best"];`,
  "src/app/skill.md/route.ts": `lines.push("---"); lines.push("name: gpu-unlock"); lines.push("description: d"); lines.push("---"); lines.push("Transcribed.");`,
  "src/lib/jsonld.ts": `const a="@type":"Dataset";const b='"FAQPage"';const c='"ItemList"';const d="transcribed";`,
  "src/app/[locale]/id/[pciId]/page.tsx": PAGE,
  "src/app/[locale]/compare/[pair]/page.tsx": PAGE,
  "src/app/[locale]/best/[useCase]/page.tsx": PAGE,
  "src/app/[locale]/layout.tsx": `<Link href="/how-we-measure">Method</Link>`,
  "src/app/[locale]/how-we-measure/page.tsx": PAGE,
  "src/app/[locale]/page.tsx": PAGE,
  "src/app/[locale]/gpus/page.tsx": PAGE,
  "src/app/[locale]/gpus/[slug]/page.tsx": PAGE,
  "src/app/[locale]/benchmarks/page.tsx": PAGE,
  "src/app/[locale]/benchmarks/[mode]/page.tsx": PAGE,
  "src/components/gpu-explorer.tsx": `export function G(){return <p>Transcribed.</p>;}`,
  "src/components/bench-explorer.tsx": `export function B(){return <p>Transcribed.</p>;}`,
  "src/components/gain-chart.tsx": `export function C(){return <p>Transcribed.</p>;}`,
  "src/app/[locale]/id/page.tsx": HUB("id"),
  "src/app/[locale]/compare/page.tsx": HUB("compare"),
  "src/app/[locale]/best/page.tsx": HUB("best"),
};

test("a complete fixture audits clean", () => {
  const dir = fixture(COMPLETE);
  try {
    const r = auditSite(dir);
    assert.deepEqual(r, { ok: true, findings: [] });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a missing llms.txt is reported by name", () => {
  const files = { ...COMPLETE };
  delete files["src/app/llms.txt/route.ts"];
  const dir = fixture(files);
  try {
    const r = auditSite(dir);
    assert.equal(r.ok, false);
    assert.ok(r.findings.some((f) => f.includes("llms")), r.findings.join("; "));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a ratio surface that drops the provenance qualifier is reported", () => {
  const files = {
    ...COMPLETE,
    "src/components/gain-chart.tsx": `export function C(){return <p>+37%</p>;}`,
  };
  const dir = fixture(files);
  try {
    const r = auditSite(dir);
    assert.equal(r.ok, false);
    assert.ok(
      r.findings.some((f) => f.includes("gain-chart.tsx") && f.includes("transcribed")),
      r.findings.join("; "),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a qualifier that exists only in a comment does not count", () => {
  const files = {
    ...COMPLETE,
    "src/components/gain-chart.tsx": `// transcribed elsewhere\nexport function C(){return <p>+37%</p>;}`,
  };
  const dir = fixture(files);
  try {
    const r = auditSite(dir);
    assert.equal(r.ok, false);
    assert.ok(
      r.findings.some((f) => f.includes("gain-chart.tsx")),
      r.findings.join("; "),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("an unnamed AI agent is reported", () => {
  const files = { ...COMPLETE, "src/app/robots.ts": `{ userAgent: "GPTBot" },{ userAgent: "CCBot" }, sitemap` };
  const dir = fixture(files);
  try {
    const r = auditSite(dir);
    assert.equal(r.ok, false);
    assert.ok(r.findings.some((f) => f.includes("ClaudeBot")), r.findings.join("; "));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("an open-ended long-tail route is reported", () => {
  const files = {
    ...COMPLETE,
    "src/app/[locale]/id/[pciId]/page.tsx": "export function generateStaticParams(){}",
  };
  const dir = fixture(files);
  try {
    const r = auditSite(dir);
    assert.equal(r.ok, false);
    assert.ok(r.findings.some((f) => f.includes("/id") && f.includes("dynamicParams")), r.findings.join("; "));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// The regression this guards: 504 ID pages and 301 comparison pages shipped with no
// link into them from anywhere on the site. The sitemap listed them, so every other check
// passed; only a rule about inbound links catches it.
test("a long-tail family with no hub page is reported", () => {
  const files = { ...COMPLETE };
  delete files["src/app/[locale]/compare/page.tsx"];
  const dir = fixture(files);
  try {
    const r = auditSite(dir);
    assert.equal(r.ok, false);
    assert.ok(
      r.findings.some((f) => f.includes("links:") && f.includes("/compare")),
      r.findings.join("; "),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a hub that links to none of its children is reported", () => {
  const files = { ...COMPLETE, "src/app/[locale]/best/page.tsx": "export default function H(){return null}" };
  const dir = fixture(files);
  try {
    const r = auditSite(dir);
    assert.equal(r.ok, false);
    assert.ok(
      r.findings.some((f) => f.includes("links:") && f.includes("/best")),
      r.findings.join("; "),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// The shortcut version of this check was `body.includes("/best/")`, which passes on a
// comment or a metadata string alone. This test pins the stricter contract: only a
// rendered href counts.
test("a hub that only mentions /best/ in a comment or metadata is reported", () => {
  const decoy = `// see /best/ for the full list
const META = { path: "/best" };
const title = "Best by workload — /best/ pages";
export default function H() { return <h1>{title}</h1>; }`;
  const files = { ...COMPLETE, "src/app/[locale]/best/page.tsx": decoy };
  const dir = fixture(files);
  try {
    const r = auditSite(dir);
    assert.equal(r.ok, false);
    assert.ok(
      r.findings.some((f) => f.includes("links:") && f.includes("/best")),
      r.findings.join("; "),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// Sharding emitted /sitemap/<id>.xml and nothing at /sitemap.xml, while robots pointed
// crawlers at the latter. Every other check passed; the advertised index was a 404.
test("a sharded sitemap with no index route is reported", () => {
  const files = { ...COMPLETE };
  delete files["src/app/sitemap.xml/route.ts"];
  const dir = fixture(files);
  try {
    const r = auditSite(dir);
    assert.equal(r.ok, false);
    assert.ok(
      r.findings.some((f) => f.includes("sitemap") && f.includes("index")),
      r.findings.join("; "),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("an index that omits a shard is reported", () => {
  const files = {
    ...COMPLETE,
    "src/app/sitemap.xml/route.ts": `const SHARDS = ["core","cards","modes","ids","compare"];`,
  };
  const dir = fixture(files);
  try {
    const r = auditSite(dir);
    assert.equal(r.ok, false);
    assert.ok(r.findings.some((f) => f.includes('"best"')), r.findings.join("; "));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a method page not linked from the shared layout is reported", () => {
  const files = {
    ...COMPLETE,
    "src/app/[locale]/layout.tsx": `<Link href="/gpus">Cards</Link>`,
  };
  const dir = fixture(files);
  try {
    const r = auditSite(dir);
    assert.equal(r.ok, false);
    assert.ok(r.findings.some((f) => f.includes("how-we-measure")), r.findings.join("; "));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("this repository's own GEO assets audit clean", () => {
  const r = auditSite(root);
  assert.equal(r.ok, true, r.findings.join("\n"));
});
