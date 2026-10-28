import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

/**
 * Static audit of the GEO (generative engine optimization) assets.
 *
 * Why static: the checks are about source-level commitments a reviewer must be able to
 * re-verify without a build — which crawlers are allowed, which route sets exist, whether
 * every long-tail route is a closed set. A build-based audit would pass on a stale
 * `.next/` and tell nobody anything.
 */
const AI_AGENTS = [
  "GPTBot",
  "OAI-SearchBot",
  "ClaudeBot",
  "PerplexityBot",
  "Google-Extended",
  "CCBot",
];

function read(root, rel) {
  const p = join(root, rel);
  return existsSync(p) ? readFileSync(p, "utf8") : null;
}

/** Strip comments so a path named in prose cannot satisfy a check about rendered links.
 *  `(^|[^:])` keeps `https://…` inside a string literal intact. */
function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
}

/** Pull the `SHARDS = [...]` literal out of a source file. Reading the array beats
 *  matching quoted strings scattered through the file, which also picks up page paths. */
function shardList(source) {
  if (!source) return [];
  const m = source.match(/SHARDS\s*=\s*\[([^\]]*)\]/);
  if (!m) return [];
  return [...m[1].matchAll(/"([a-z]+)"/g)].map((x) => x[1]);
}

/** A route dir exists and carries the three static-generation signals we require.
 *  Long-tail routes are nested one dynamic segment deeper (`id/[pciId]/page.tsx`), so
 *  the page is looked up in the first child directory as well as the route root. */
function findPage(dir) {
  // The dynamic child wins. For `/id` the page under `[pciId]/` is the long-tail template
  // this check is about; a static hub at the route root (`id/page.tsx`) is a different
  // page and must neither satisfy nor fail the closed-set requirement.
  const dynamic = readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name.startsWith("["))
    .map((entry) => join(dir, entry.name, "page.tsx"))
    .find((p) => existsSync(p));
  if (dynamic) return dynamic;
  const direct = join(dir, "page.tsx");
  return existsSync(direct) ? direct : null;
}

export function auditSite(rootDir) {
  const findings = [];
  const fail = (msg) => findings.push(msg);

  // A. robots.txt must name the AI agents explicitly. A `*` allow is not enough: it is
  // one edit away from being narrowed, and some agents read their own group first.
  const robots = read(rootDir, "src/app/robots.ts");
  if (!robots) fail("robots: src/app/robots.ts is missing");
  else {
    for (const agent of AI_AGENTS) {
      if (!robots.includes(`"${agent}"`) && !robots.includes(`'${agent}'`)) {
        fail(`robots: ${agent} is not named`);
      }
    }
    if (!/sitemap/i.test(robots)) fail("robots: no sitemap directive");
  }

  // B. The sitemap must be sharded once the corpus outgrows one file, and the shard
  // names must match the route families that actually exist, or a shard silently ships
  // zero URLs.
  const sitemap = read(rootDir, "src/app/sitemap.ts");
  if (!sitemap) fail("sitemap: src/app/sitemap.ts is missing");
  else {
    if (!sitemap.includes("generateSitemaps")) fail("sitemap: not sharded (no generateSitemaps)");
    for (const seg of ["id", "compare", "best"]) {
      if (!sitemap.includes(`"${seg}s"`) && !sitemap.includes(`"${seg}"`)) {
        fail(`sitemap: no shard covers /${seg}`);
      }
    }

    // Sharding emits /sitemap/<id>.xml and nothing at /sitemap.xml, while robots and
    // every external reference point at the latter. Without an index route the advertised
    // URL is a 404 and the whole submission is dead — which is exactly what happened.
    const index = read(rootDir, "src/app/sitemap.xml/route.ts");
    if (!index) {
      fail("sitemap: src/app/sitemap.xml/route.ts is missing (sharded sitemap has no index)");
    } else {
      const listed = shardList(index);
      for (const shard of shardList(sitemap)) {
        if (!listed.includes(shard)) fail(`sitemap: index omits shard "${shard}"`);
      }
    }
  }

  // C. llms.txt is the entry point an agent fetches first; it must be a real document
  // with sections and links, not a redirect to the HTML.
  const llms = read(rootDir, "src/app/llms.txt/route.ts");
  if (!llms) fail("llms: src/app/llms.txt/route.ts is missing");
  else {
    const sections = (llms.match(/lines\.push\("## /g) ?? []).length;
    if (sections < 3) fail(`llms: only ${sections} section headings`);
    if (!llms.includes("](http") && !llms.includes("](${")) fail("llms: no markdown links");
  }

  // D. skill.md is the agent-facing instruction file; frontmatter is what makes it
  // loadable as a skill rather than prose an agent has to parse itself.
  const skill = read(rootDir, "src/app/skill.md/route.ts");
  if (!skill) fail("skill.md: src/app/skill.md/route.ts is missing");
  else {
    if (!skill.includes('"---"') && !skill.includes("'---'") && !skill.includes("`---")) {
      fail("skill.md: no frontmatter fence");
    }
    if (!/name:/.test(skill)) fail("skill.md: frontmatter has no name");
    if (!/description:/.test(skill)) fail("skill.md: frontmatter has no description");
  }

  // E. The long-tail routes must be closed sets. `dynamicParams = false` is the point:
  // an unknown id should 404, not render an empty shell that an agent would quote.
  for (const seg of ["id", "compare", "best"]) {
    const dir = join(rootDir, "src/app/[locale]", seg);
    if (!existsSync(dir)) {
      fail(`route: src/app/[locale]/${seg} is missing`);
      continue;
    }
    const pagePath = findPage(dir);
    if (!pagePath) {
      fail(`route: /${seg} has no page.tsx`);
      continue;
    }
    const page = readFileSync(pagePath, "utf8");
    if (!page.includes("generateStaticParams")) fail(`route: /${seg} has no generateStaticParams`);
    if (!page.includes("generateMetadata")) fail(`route: /${seg} has no generateMetadata`);
    if (!/dynamicParams\s*=\s*false/.test(page)) fail(`route: /${seg} does not set dynamicParams = false`);
  }

  // F. Structured data beyond Article: Dataset is what makes a quoted figure attributable.
  const jsonld = read(rootDir, "src/lib/jsonld.ts");
  if (!jsonld) fail("jsonld: src/lib/jsonld.ts is missing");
  else {
    for (const node of ["Dataset", "FAQPage", "ItemList"]) {
      if (!jsonld.includes(`"${node}"`)) fail(`jsonld: no ${node} node`);
    }
  }

  // G. llms-full.txt is the bulk dump an agent uses when it wants the corpus in one call.
  if (!existsSync(join(rootDir, "src/app/llms-full.txt/route.ts"))) {
    fail("llms-full: src/app/llms-full.txt/route.ts is missing");
  }

  // H. Every long-tail family needs a hub page that links to its children. This is the
  // defect the sitemap checks above cannot see: the pages existed and were listed in the
  // sitemap, but nothing on the site linked to them, so a crawler that follows links
  // reached them only by luck. A hub is a page at the route root that renders a Link to
  // the dynamic child; the presence of `generateStaticParams` is what makes it a hub for
  // the whole set rather than an example.
  for (const seg of ["id", "compare", "best"]) {
    const hub = join(rootDir, "src/app/[locale]", seg, "page.tsx");
    if (!existsSync(hub)) {
      fail(`links: /${seg} has no hub page (src/app/[locale]/${seg}/page.tsx)`);
      continue;
    }
    const body = stripComments(readFileSync(hub, "utf8"));
    // A rendered link, not a mention. Substring matching on `/${seg}/` passed as soon as
    // the path appeared in a comment or a metadata string, which is exactly the false
    // negative this check exists to prevent.
    const link = new RegExp(`href=\\{?\\s*[\`'"]\\/${seg}\\/`);
    if (!link.test(body)) {
      fail(`links: /${seg} hub renders no link into /${seg}/`);
    }
  }

  // I. The method page is the citation target for every figure on the site. If it is not
  // linked from the shared layout it is reachable only by the pages that mention it, which
  // is the same orphan problem the hub check above exists to prevent.
  const method = join(rootDir, "src/app/[locale]/how-we-measure/page.tsx");
  if (!existsSync(method)) {
    fail("method: src/app/[locale]/how-we-measure/page.tsx is missing");
  } else {
    const layout = stripComments(read(rootDir, "src/app/[locale]/layout.tsx") ?? "");
    if (!/href=["']\/how-we-measure["']/.test(layout)) {
      fail("method: the shared layout does not link /how-we-measure");
    }
  }

  // J. Provenance has to survive every surface that prints a ratio. The site publishes one
  // transcribed card alongside ten first-party rows; each of the files below is a place
  // where a reader (or an agent) reads a number, and each one had to be fixed by hand
  // because a field was dropped when rows were rebuilt for a component or a text feed.
  // Enumerating them here means a new surface that forgets the qualifier fails the audit
  // instead of quietly joining the set.
  const PROVENANCE_SURFACES = [
    "src/app/[locale]/page.tsx",
    "src/app/[locale]/gpus/page.tsx",
    "src/app/[locale]/gpus/[slug]/page.tsx",
    "src/app/[locale]/id/page.tsx",
    "src/app/[locale]/id/[pciId]/page.tsx",
    "src/app/[locale]/compare/page.tsx",
    "src/app/[locale]/compare/[pair]/page.tsx",
    "src/app/[locale]/best/[useCase]/page.tsx",
    "src/app/[locale]/benchmarks/page.tsx",
    "src/app/[locale]/benchmarks/[mode]/page.tsx",
    "src/app/[locale]/how-we-measure/page.tsx",
    "src/components/gpu-explorer.tsx",
    "src/components/bench-explorer.tsx",
    "src/components/gain-chart.tsx",
    "src/app/llms.txt/route.ts",
    "src/app/llms-full.txt/route.ts",
    "src/app/skill.md/route.ts",
    "src/lib/jsonld.ts",
  ];
  for (const rel of PROVENANCE_SURFACES) {
    const src = read(rootDir, rel);
    if (src === null) {
      fail(`provenance: ${rel} is missing`);
      continue;
    }
    // Comments are stripped: this very file's siblings explain the distinction in prose,
    // and a comment saying "transcribed" is not a rendered qualifier.
    const body = stripComments(src);
    if (!/transcri/i.test(body)) {
      fail(`provenance: ${rel} renders a figure with no transcribed qualifier`);
    }
  }

  return { ok: findings.length === 0, findings };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.argv[2] ?? process.cwd();
  const result = auditSite(root);
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.ok ? 0 : 1);
}
