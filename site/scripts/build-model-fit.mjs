// Generates the standalone model-fit.html from public/data/model-fit.json.
//
// Why a generator: the same table is rendered three ways — the Next page at
// /[locale]/model-fit, this static HTML (which is what the other five sites in the fleet
// serve, since they have no Next build of their own), and the JSON for machines. The first
// draft of the HTML was written by hand from a partial OCR transcript; when the JSON was
// later corrected against project-maya/docs/MEMORY.md the HTML kept the stale numbers.
// Generating it from the JSON is the only way to guarantee they cannot drift again.
//
//   node scripts/build-model-fit.mjs
//
// Run this after editing the JSON: the HTML is a generated artifact, so editing it by
// hand (or forgetting to regenerate) is what let the first draft keep stale numbers.

import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA = join(SITE, "public/data/model-fit.json");
const OUT = join(SITE, "public/model-fit.html");

const esc = (v) =>
  String(v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");

const gb = (n) => (n === null || n === undefined ? "—" : `${esc(n)} GB`);

export function renderModelFit(data) {
  const rows = data.rows
    .map(
      (r) => `<tr>
<td>${esc(r.model)}</td>
<td>${esc(r.quant)}${r.footnote ? `<sup>${r.footnote}</sup>` : ""}${r.note ? ` <small>— ${esc(r.note)}</small>` : ""}</td>
<td>${gb(r.downloadGb)}</td>
<td>${gb(r.wholeModelGb)}</td>
<td>${gb(r.recommendedGb)}</td>
<td>${esc(r.runsOn)}</td>
</tr>`,
    )
    .join("\n");

  const examples = data.examples
    .map(
      (e) => `<tr>
<td>${esc(e.pc)}</td>
<td>${esc(e.totalGb)} GB</td>
<td>${esc(e.fitsFully)}</td>
<td>${esc(e.alsoRunsSlower)}</td>
</tr>`,
    )
    .join("\n");

  const list = (items) => items.map((i) => `<li>${esc(i)}</li>`).join("\n");

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(data.title)}</title>
<meta name="description" content="${esc(data.subtitle)}">
<style>
:root{color-scheme:light dark}
body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:1040px;margin:0 auto;padding:24px;line-height:1.5}
h1{font-size:1.7rem;margin:0 0 .2rem} h2{font-size:1.15rem;margin:1.8rem 0 .5rem}
.sub{color:#888;margin:0 0 1.2rem} figure{margin:1rem 0} figure img{max-width:100%;height:auto;border:1px solid #8886}
figcaption{color:#888;font-size:.85rem}
table{border-collapse:collapse;width:100%;margin:.4rem 0 1rem;font-size:.9rem}
th,td{border:1px solid #8886;padding:6px 9px;text-align:left;vertical-align:top}
th{background:#76b90022} small,sup{color:#888}
.note{background:#76b90012;border-left:3px solid #76b900;padding:10px 14px;margin:1rem 0}
a{color:#5a8f00} footer{margin-top:2rem;border-top:1px solid #8886;padding-top:1rem;color:#888;font-size:.85rem}
</style></head><body>
<h1>${esc(data.title)}</h1>
<p class="sub">${esc(data.subtitle)}</p>
<figure><img src="/${esc(data.sourceImage)}" alt="Original local LLM sizing chart"><figcaption>Original chart; the tables below are a transcription of it.</figcaption></figure>
<p class="note">${esc(data.source)}</p>
<p><strong>Runs on legend:</strong> ${esc(data.runsOnLegend)}</p>
<nav><a href="/data/model-fit.json">Machine-readable data (JSON)</a></nav>

<h2>Which model fits your PC</h2>
<table>
<thead><tr><th>Model</th><th>Variant / quant</th><th>Download</th><th>Whole model</th><th>VRAM + RAM</th><th>Runs on</th></tr></thead>
<tbody>
${rows}
</tbody></table>

<h2>Key takeaways</h2>
<ul>
${list(data.keyTakeaways)}
</ul>

<h2>Examples (VRAM + RAM)</h2>
<table>
<thead><tr><th>PC</th><th>Total</th><th>Fits fully in memory</th><th>Also runs, slower (SSD spill)</th></tr></thead>
<tbody>
${examples}
</tbody></table>

<h2>The floor</h2>
<ul>
${list(data.theFloor)}
</ul>

<h2>Footnotes</h2>
<ol>
${list(data.footnotes)}
</ol>

<footer>Published across the GPU Unlock site fleet · ${esc(data.title)}</footer>
</body></html>
`;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const data = JSON.parse(readFileSync(DATA, "utf8"));
  writeFileSync(OUT, renderModelFit(data));
  console.log(`model-fit.html: ${data.rows.length} rows, ${data.examples.length} examples`);
}
