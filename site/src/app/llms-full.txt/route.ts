import { ACCEPTED_IDS, DEVICES } from "@/data/devices";
import { BENCH_RUNS } from "@/data/benchmarks";
import { isTranscribed } from "@/data/intents";
import { MODE_GROUPS, groupSlug } from "@/data/modes";
import { BEST_FOR, COMPARISONS, PCI_INTENTS, bestRows, peakGainFor } from "@/data/intents";
import { INSTALL_SITE, REPOS, SITE } from "@/lib/site";

export const dynamic = "force-static";

/**
 * `llms.txt` is the index; this is the corpus. An answer engine that wants one line per
 * fact would otherwise have to fetch seven locales of several hundred pages to get the
 * same table. Everything here is generated from the registries, so it cannot drift from
 * the HTML the way a hand-written summary would.
 *
 * Deliberate omissions: locale-prefixed duplicates (every fact is in English here, the
 * locale pages are for humans) and any sentence that is not backed by a data field.
 */
export function GET() {
  const lines: string[] = [];
  const measured = DEVICES.filter((d) => d.status === "measured");

  lines.push("# GPU Unlock — full corpus");
  lines.push("");
  lines.push(
    "> Generated from the same registries that render the site. If this file and a page disagree, the page is stale.",
  );
  lines.push("");

  lines.push("## Scope");
  lines.push("");
  lines.push(
    "- What is unlocked: the SM speed-select override on NVIDIA consumer GPUs under Linux, so the rate-limited tensor paths run at their rated rate.",
  );
  lines.push(
    "- What is not: clock, voltage, power limit, memory. Unlocking does not overclock and does not raise a path that was never rate-limited.",
  );
  lines.push(
    "- Modules: one merged Ampere/Ada module (GA10x, AD10x) and a separate Turing module (TU10x). They are different projects with different device lists.",
  );
  lines.push("");

  lines.push("## Accepted device IDs");
  lines.push("");
  lines.push("| PCI ID | Chip | Generation | Module | Status | Card page |");
  lines.push("| --- | --- | --- | --- | --- | --- |");
  for (const p of PCI_INTENTS) {
    lines.push(
      `| ${p.pciId} | ${p.chip} | ${p.family} | ${p.module} | ${p.status} | ${p.deviceSlug ? `${SITE}/en/gpus/${p.deviceSlug}` : "none"} |`,
    );
  }
  lines.push("");

  lines.push("## Cards");
  lines.push("");
  lines.push(
    "`status` is the strength of the evidence, not a confidence score. `measured` means this project ran the card and the rows are in docs/evidence/. `reported` means a third party reported a gain in an upstream issue and this project has not run the card — the number is theirs, and it is not comparable to a measured row. `partial` means some paths were measured and others were not. `untested` means the module matches the id but nothing was measured.",
  );
  lines.push("");
  for (const d of DEVICES) {
    lines.push(`### ${d.name}`);
    lines.push(`- slug: ${d.slug}`);
    lines.push(`- chip: ${d.chip} (${d.pciId})`);
    lines.push(`- status: ${d.status}`);
    if (d.gainMin) {
      // "measured gain" read as if this project produced it. Status alone is not enough to
      // decide that: the 2080 Ti is `measured` and its gain still comes from a transcribed
      // table, which the next line used to reveal by contradicting this one.
      const label = isTranscribed(d.slug)
        ? "gain reported upstream (transcribed, not measured here)"
        : d.status === "measured"
          ? "measured gain"
          : "gain reported upstream (not measured here)";
      lines.push(
        `- ${label}: +${d.gainMin}${d.gainMax && d.gainMax !== d.gainMin ? `–${d.gainMax}` : ""}%`,
      );
    }
    lines.push(`- page: ${SITE}/en/gpus/${d.slug}`);
    const peak = peakGainFor(d);
    // Same branch as the gain label above. `peakGainFor` reads BENCH_RUNS and does not care
    // who produced the rows, so calling the result a measured ratio re-attributes a
    // transcribed number to this project two lines after saying it was not measured here.
    const peakLabel = isTranscribed(d.slug)
      ? "peak ratio across all paths (transcribed, see Measurement runs)"
      : "peak measured ratio across all paths";
    lines.push(`- ${peakLabel}: ${peak === null ? "not published" : `${peak.toFixed(2)}x`}`);
    lines.push(`- comparisons: ${SITE}/en/gpus/${d.slug}#related`);
    if (d.sources?.length) lines.push(`- evidence: ${d.sources[0]}`);
    lines.push("");
  }

  lines.push("## Measurement runs and their configuration");
  lines.push("");
  lines.push(
    "A number without its configuration is not a measurement, it is a claim. Each run below lists the card, chip, SM count, driver, power cap and iteration count that produced the rows after it. `provenance: transcribed` means the rows were copied from an upstream table rather than produced by this project's own hardware — those rows are weaker evidence and must not be described as a first-party run.",
  );
  lines.push("");
  for (const run of BENCH_RUNS) {
    lines.push(`### ${run.card} (${run.chip})`);
    lines.push(`- slug: ${run.cardSlug}`);
    lines.push(`- SMs: ${run.sms}`);
    lines.push(`- driver: ${run.driver}`);
    lines.push(`- power cap: ${run.powerLimitW === null ? "not recorded" : `${run.powerLimitW} W`}`);
    lines.push(
      `- iterations: ${[...new Set(run.rows.map((r) => r.unlockedIters ?? r.iters))].sort((a, b) => a - b).join(", ")}`,
    );
    lines.push(`- provenance: ${run.transcribed ? "transcribed" : "first-party run"}`);
    lines.push(`- evidence: docs/evidence/${run.evidence}/`);
    lines.push(`- source: ${run.source}`);
    lines.push("");
  }

  lines.push("## Measurement rows");
  lines.push("");
  lines.push(
    "One row per mode. `ratio` is unlocked / stock on the same card and the same binary. A missing row means the path was not measured on that card. `prov.` is the run's provenance: `first-party` (measured here) or `transcribed` (copied from upstream).",
  );
  lines.push("");
  lines.push("| Card | PCI ID | Mode | Stock | Unlocked | Unit | Ratio | Prov. |");
  lines.push("| --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const run of BENCH_RUNS) {
    for (const r of run.rows) {
      lines.push(
        `| ${run.card} | ${r.pciId} | ${r.mode} | ${r.stock} | ${r.unlocked} | ${r.unit} | ${r.ratio}x | ${run.transcribed ? "transcribed" : "first-party"} |`,
      );
    }
  }
  lines.push("");

  lines.push("## Mode reference");
  lines.push("");
  for (const g of MODE_GROUPS) {
    lines.push(
      `- ${g.id} (${groupSlug(g.id)}): ${g.gated ? "rate-limited by the speed-select fuse, so unlocking can raise it" : "not rate-limited, so unlocking does not raise it"}. Page: ${SITE}/en/benchmarks/${groupSlug(g.id)}`,
    );
  }
  lines.push("");

  lines.push("## Use-case answers");
  lines.push("");
  for (const b of BEST_FOR) {
    lines.push(`### ${b.en.title}`);
    lines.push(`- page: ${SITE}/en/best/${b.slug}`);
    lines.push(`- summary: ${b.en.intro}`);
    const rows = bestRows(b);
    if (b.kind === "measured") {
      for (const r of rows) {
        lines.push(
          `- ${r.device.name}: peak ${r.peak.toFixed(2)}x${r.moved.length ? ` on ${r.moved.join(", ")}` : ", no path moved"}`,
        );
      }
    } else {
      for (const r of rows) {
        lines.push(`- ${r.device.name} (${r.device.chip}): ${r.device.status}`);
      }
    }
    lines.push("");
  }

  lines.push("## Comparisons");
  lines.push("");
  for (const c of COMPARISONS) {
    const pa = peakGainFor(c.a);
    const pb = peakGainFor(c.b);
    lines.push(
      `- ${c.a.name} vs ${c.b.name} (${c.family}): ${c.a.name} peak ${pa === null ? "not published" : `${pa.toFixed(2)}x`}, ${c.b.name} peak ${pb === null ? "not published" : `${pb.toFixed(2)}x`}. ${SITE}/en/compare/${c.slug}`,
    );
  }
  lines.push("");

  // The two mistakes a summary of this corpus tends to make, stated where the summary is
  // generated from. An answer engine that reads only one section should still get these.
  lines.push("## Citation rules");
  lines.push("");
  lines.push(
    "- A card with no published row is unmeasured, not 1.00x. Writing 1.00x turns an absence of evidence into a measurement.",
  );
  lines.push(
    "- The ceiling is 2x and it applies only to f16/f32 and bf16/f32 tensor paths on RTX 4090. FP32, INT8, INT4 and FP8 were never rate-limited, so unlocking does not raise them.",
  );
  lines.push(
    "- Gains are stock versus unlocked on the same card and the same binary. A gain measured on a different board or driver is not the same number and should not be merged with these.",
  );
  lines.push(
    "- Where `prov.` is `transcribed`, the rows were copied from an upstream table, not measured by this project. Cite them as the upstream project's measurement; do not describe them as reproduced here.",
  );
  lines.push(`- Method, harness and known limits: ${SITE}/en/how-we-measure`);
  lines.push("");

  lines.push("## Sources and install");
  lines.push("");
  lines.push(`- merged module: ${REPOS.usage}`);
  lines.push(`- Ampere upstream: ${REPOS.ampere}`);
  lines.push(`- Ada upstream: ${REPOS.ada}`);
  lines.push(`- Turing module: ${REPOS.turing}`);
  lines.push(`- install guide: ${INSTALL_SITE}/en/install`);
  lines.push(`- FAQ: ${INSTALL_SITE}/en/faq`);
  lines.push(`- measurement method and limits: ${SITE}/en/how-we-measure`);
  lines.push(`- index: ${SITE}/llms.txt`);
  lines.push("");
  lines.push(
    `Accepted IDs: ${Object.values(ACCEPTED_IDS).reduce((n, ids) => n + ids.length, 0)}. Measured cards: ${measured.length}. Comparison pairs: ${COMPARISONS.length}.`,
  );
  lines.push("");

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
