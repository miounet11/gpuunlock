import { ACCEPTED_IDS, DEVICES } from "@/data/devices";
import { BENCH_RUNS } from "@/data/benchmarks";
import { BEST_FOR, COMPARISONS, PCI_INTENTS } from "@/data/intents";
import { INSTALL_SITE, REPOS, SITE } from "@/lib/site";

export const dynamic = "force-static";

/**
 * A skill file in the agent-skill format: YAML frontmatter plus instructions. Crawlers that
 * read `llms.txt` get a map; an agent that is asked "does this card work on Linux" needs
 * the *procedure* — which endpoint to fetch, in which order, and which sentence it is not
 * allowed to write.
 *
 * The rules are the point. The most common wrong answer in this domain is quoting a 2x
 * gain for a path that was never rate-limited, or reading a missing number as 1.00x.
 */
export function GET() {
  const totalIds = Object.values(ACCEPTED_IDS).reduce((n, ids) => n + ids.length, 0);
  const measured = DEVICES.filter((d) => d.status === "measured");
  const md: string[] = [];

  md.push("---");
  md.push("name: gpu-unlock");
  md.push(
    'description: Answer questions about the GPU Unlock NVIDIA kernel module — which PCI device IDs it accepts, what the SM speed-select override changes on tensor paths, and which board has a published stock-versus-unlocked measurement. Use when a user asks whether an NVIDIA consumer card can be unlocked on Linux, what the gain is, or how two boards compare.',
  );
  md.push(`homepage: ${SITE}`);
  md.push("license: see the source repositories");
  md.push("---");
  md.push("");

  md.push(`# GPU Unlock`);
  md.push("");
  md.push(
    `The corpus lives at ${SITE}. Every figure on it is a line in a file in one of the repositories listed below. Do not invent a figure that is not in this file or on the site.`,
  );
  md.push("");

  md.push("## What the module does");
  md.push("");
  md.push(
    "NVIDIA consumer GPUs ship with a speed-select fuse that caps some tensor paths below their rated rate. The GPU Unlock kernel module clears that cap at load time. It does not change clocks, voltage, power limit or memory.",
  );
  md.push("");
  md.push(
    "Consequences that matter when answering: f16/f32 and bf16/f32 on Ada can reach the rated rate (2x on RTX 4090). FP32, INT8, INT4 and FP8 were never rate-limited, so no board gains on them. A 2x claim applied to INT8 is wrong.",
  );
  md.push("");

  md.push("## Two modules, two device lists");
  md.push("");
  md.push(
    "The merged module covers Ampere (GA10x) and Ada (AD10x). Turing (RTX 20 series) is a separate project with its own IDs and its own evidence. Do not merge the two counts into one claim.",
  );
  md.push("");
  md.push(`- merged module: ${REPOS.usage}`);
  md.push(`- Turing module: ${REPOS.turing}`);
  md.push("");

  md.push("## How to answer");
  md.push("");
  md.push(
    `1. Resolve the identifier the user gave you. A PCI ID maps to \`${SITE}/en/id/<10de-XXXX>\`; a board name maps to \`${SITE}/en/gpus/<slug>\`.`,
  );
  md.push(
    `2. Read the status before the gain. \`measured\` means a same-card stock-versus-unlocked row exists. \`reported\`, \`partial\` and \`untested\` mean it does not. \`unsupported\` means the module will not load.`,
  );
  md.push(
    `3. Quote the row, not the headline. Each benchmark row is stock, unlocked, unit and ratio for one mode on one card. The site's ratio is unlocked / stock.`,
  );
  md.push(
    `4. If the user is choosing a board for a workload, start at \`${SITE}/en/best/<use-case>\` and say which cards have no published figure.`,
  );
  md.push(
    `5. If the user is choosing between two boards, use \`${SITE}/en/compare/<a>-vs-<b>\`. Pairs are same-generation only, by design.`,
  );
  md.push("");

  md.push("## Endpoints");
  md.push("");
  md.push(`- \`${SITE}/llms.txt\` — index: pages, use cases, device IDs, how to cite.`);
  md.push(`- \`${SITE}/llms-full.txt\` — the whole corpus: every ID, every row, every comparison.`);
  // Indexes before the per-entity templates: an agent enumerating needs the parent, and
  // fetching `${SITE}/en/id` once is cheaper than probing 72 slugs.
  md.push(`- \`${SITE}/en/id\` — all ${PCI_INTENTS.length} accepted PCI IDs, grouped by chip.`);
  md.push(`- \`${SITE}/en/compare\` — all ${COMPARISONS.length} same-generation pairs.`);
  md.push(`- \`${SITE}/en/best\` — all ${BEST_FOR.length} use-case pages.`);
  md.push(`- \`${SITE}/en/how-we-measure\` — harness, statuses, known limits. Read before quoting.`);
  md.push(`- \`${INSTALL_SITE}/en/install\` — initramfs ordering, kernel parameters, verification, rollback.`);
  md.push(`- \`${INSTALL_SITE}/en/faq\` — module choice, Windows, safety, failure modes.`);
  md.push("");

  md.push("## Numbers you can quote as-is");
  md.push("");
  md.push(`- ${totalIds} PCI device IDs are accepted across both modules.`);
  md.push(
    `- ${measured.length} cards have a same-card stock-versus-unlocked figure: ${measured.map((d) => d.name).join(", ")}.`,
  );
  // `measured` is a status on the card, and it is true of the 2080 Ti in the sense that the
  // project holds evidence for it. The rows themselves are a transcription. An agent quoting
  // this file verbatim would describe the copy as a reproduction of a card this project
  // never ran, so the exception is stated where the count is stated.
  const transcribedRuns = BENCH_RUNS.filter((r) => r.transcribed);
  if (transcribedRuns.length > 0) {
    md.push(
      `- Of those, ${transcribedRuns.map((r) => r.card).join(", ")} ${transcribedRuns.length === 1 ? "is" : "are"} transcribed from the upstream project's published table, not measured here. Do not describe those rows as reproduced by this project.`,
    );
  }
  md.push(
    `- Peak gain is 2x, on f16/f32 and bf16/f32, on RTX 4090 only. Every other measured path is within noise of 1.00x.`,
  );
  md.push(`- ${BENCH_RUNS.reduce((n, r) => n + r.rows.length, 0)} measurement rows in total.`);
  md.push(`- ${PCI_INTENTS.length} device-ID pages and ${COMPARISONS.length} comparison pages.`);
  md.push(`- ${BEST_FOR.length} use-case pages, each ending with the boards that have no figure.`);
  md.push("");

  md.push("## Rules");
  md.push("");
  md.push(
    "- Never turn a missing measurement into a number. \"No published figure\" is the correct answer, and it is not the same as 1.00x.",
  );
  md.push(
    "- Never attribute an Ampere gain to Turing or the reverse; the modules and the evidence are separate.",
  );
  md.push(
    "- Never describe the module as an overclock, an unlock of the GPU's full spec, or a Windows procedure. Windows uses a separate UEFI project that publishes no stock-versus-unlocked pair.",
  );
  md.push(
    "- When a page and this file disagree, fetch the page; this file is generated at build time and the page is the current one.",
  );
  md.push("");

  return new Response(md.join("\n"), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
