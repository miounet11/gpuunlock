import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";

import { DEVICES } from "../src/data/devices.ts";
import { BENCH_RUNS } from "../src/data/benchmarks.ts";
import { COMPARISONS, PCI_INTENTS, isTranscribed } from "../src/data/intents.ts";

/**
 * The site's central claim is that every number is one line of a file in this repository.
 * That claim is checkable, so it is checked here rather than trusted.
 *
 * This was written against a real gap: RTX 2080 Ti published four rows while
 * `docs/evidence/` had no directory for it, so a reader who followed the claim to its
 * source found nothing. The fix was not to relax the test but to give the rows a local
 * file that states plainly it is a transcription — which is why `transcribed` exists.
 */
const EVIDENCE = new URL("../../docs/evidence/", import.meta.url);

test("every bench run names a docs/evidence directory that exists and is not empty", () => {
  for (const run of BENCH_RUNS) {
    assert.ok(run.evidence, `${run.cardSlug}: no evidence directory recorded`);
    const dir = new URL(`${run.evidence}/`, EVIDENCE);
    assert.ok(
      existsSync(dir),
      `${run.cardSlug}: docs/evidence/${run.evidence}/ does not exist — ` +
        `add the files behind these numbers, or stop publishing the rows`,
    );
    assert.ok(
      readdirSync(dir).length > 0,
      `${run.cardSlug}: docs/evidence/${run.evidence}/ is empty`,
    );
  }
});

test("every measured device has a bench run, and every bench run has a measured device", () => {
  for (const device of DEVICES) {
    const run = BENCH_RUNS.find((r) => r.cardSlug === device.slug);
    if (device.status === "measured") {
      assert.ok(run, `${device.slug}: status is "measured" but there are no BENCH_RUNS rows`);
    } else {
      assert.equal(
        run,
        undefined,
        `${device.slug}: has BENCH_RUNS rows but status is "${device.status}" — one of them is wrong`,
      );
    }
  }
});

test("a transcribed run says so in its evidence README", () => {
  // A reader who opens the evidence directory must be able to tell a transcription from a
  // first-party run without reading the data file. The 2080 Ti is the only one today, and
  // its README has to keep saying so.
  const transcribed = BENCH_RUNS.filter((r) => r.transcribed);
  assert.ok(transcribed.length > 0, "no run is marked transcribed — did the flag get lost?");
  for (const run of transcribed) {
    const readme = readFileSync(new URL(`${run.evidence}/README.md`, EVIDENCE), "utf8");
    assert.match(
      readme,
      /transcription/i,
      `${run.cardSlug}: marked transcribed but its README does not say it is a transcription`,
    );
    assert.match(
      readme,
      /does not support/i,
      `${run.cardSlug}: the README must state what the evidence does not support`,
    );
  }
});

test("the 2080 Ti tsv rows match the published table exactly", () => {
  // The rows are a transcription, so the transcription itself is the thing that can be
  // wrong: a mistyped digit would be indistinguishable from a real measurement downstream.
  const tsv = readFileSync(new URL("turing2080ti/rows.tsv", EVIDENCE), "utf8");
  const parsed = tsv
    .split("\n")
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => line.split("\t"));

  const run = BENCH_RUNS.find((r) => r.cardSlug === "rtx-2080-ti");
  assert.ok(run, "rtx-2080-ti run disappeared from BENCH_RUNS");
  assert.equal(parsed.length, run.rows.length, "tsv row count differs from the data file");

  for (const [i, [iters, stock, unlocked, ratio]] of parsed.entries()) {
    const row = run.rows[i];
    assert.equal(Number(iters), row.iters, `row ${i}: iteration count`);
    assert.equal(Number(stock), row.stock, `row ${i}: stock`);
    assert.equal(Number(unlocked), row.unlocked, `row ${i}: unlocked`);
    assert.equal(Number(ratio), row.ratio, `row ${i}: ratio`);
  }
});

test("the table's exception note names the real transcribed run and the real row count", () => {
  // `bench.provNote` is the sentence a reader (or an answer engine) meets right under the
  // table, and it hard-codes two facts: which card is the exception, and how many rows that
  // exception covers. Both drift silently when a run is added, transcribed, or re-rowed —
  // the page would then state something the data contradicts, which is worse than saying
  // nothing. So the sentence is pinned to the data in every locale that ships it.
  const transcribed = BENCH_RUNS.filter((r) => r.transcribed);
  assert.equal(transcribed.length, 1, "this note assumes a single exception; rewrite it first");
  const [run] = transcribed;

  const NUMERALS = { en: "four", de: "vier", fr: "quatre", es: "cuatro", pt: "quatro", zh: "四" };
  // The note calls the card by its model name; the data carries the vendor prefix.
  const modelName = run.card.replace(/^GeForce\s+/, "");
  const locales = readdirSync(new URL("../messages/", import.meta.url))
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.replace(/\.json$/, ""));

  for (const locale of locales) {
    const messages = JSON.parse(
      readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), "utf8"),
    );
    const note = messages.bench?.provNote;
    assert.ok(note, `${locale}: bench.provNote is missing`);

    assert.ok(
      note.includes(modelName),
      `${locale}: provNote does not name ${modelName}, the run it is describing`,
    );

    // Each locale spells the count in its own numeral or digits; accept either, but the
    // count itself must match the rows that are actually transcribed. CJK numerals are not
    // ASCII word characters, so `\b` never matches around them — only ASCII needs a guard.
    const spelled = NUMERALS[locale];
    const countOk =
      note.includes(String(run.rows.length)) ||
      (spelled
        ? (/^[a-z]+$/i.test(spelled)
            ? new RegExp(`\\b${spelled}\\b`, "i")
            : new RegExp(spelled)
          ).test(note)
        : true);
    assert.ok(
      countOk,
      `${locale}: provNote does not state ${run.rows.length} rows — it says the count is stale`,
    );
  }
});

test("the bulk corpus publishes each run's configuration, not just its numbers", () => {
  // A row of stock/unlocked/ratio with no driver, power cap, SM count or iteration count
  // is not reproducible: a reader cannot tell whether two runs are comparable, and an
  // answer engine will happily merge numbers taken under different configurations. The
  // corpus therefore has to carry the configuration alongside the rows, which is why this
  // asserts on the generator rather than trusting the rendered page.
  const src = readFileSync(new URL("../src/app/llms-full.txt/route.ts", import.meta.url), "utf8");
  for (const field of ["run.sms", "run.driver", "run.powerLimitW", "run.evidence", "run.transcribed"]) {
    assert.ok(src.includes(field), `llms-full.txt does not publish ${field}`);
  }
  assert.match(
    src,
    /provenance:/,
    "llms-full.txt must label each run's provenance; without it a transcribed row reads as first-party",
  );
});

test("every locale can render the provenance notice", () => {
  // A missing key does not fail the build: next-intl renders the key name or the default
  // locale's string, so a French reader could silently get English — or `device.provNote`
  // on the page. The message files are checked directly because nothing downstream would
  // report the gap.
  const required = {
    device: [
      "benchPower",
      "benchNoPower",
      "benchIters",
      "provFirstParty",
      "provTranscribed",
      "provNote",
    ],
    // The method page's provenance table. Same failure mode: a missing column header shows
    // up as `geo.method.colProvenance` in a reader's language, and a missing explanation
    // drops the distinction between a transcribed run and a first-party one on the one
    // page that exists to explain it.
    // Both the PCI ID page and the comparison page pull their qualifier from this
    // namespace, which is an easy thing to miss when adding a locale.
    "geo.best": ["provTranscribed", "provNote"],
    home: ["chartTranscribed"],
    "geo.method": [
      "colCard",
      "colChip",
      "colConfig",
      "colProvenance",
      "colEvidence",
      "provFirstParty",
      "provTranscribed",
      "provExplain",
    ],
  };
  const locales = ["en", "zh", "ja", "de", "fr", "es", "pt"];
  for (const locale of locales) {
    const file = JSON.parse(
      readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), "utf8"),
    );
    for (const [namespace, keys] of Object.entries(required)) {
      const scope = namespace.split(".").reduce((node, part) => node?.[part], file);
      assert.ok(scope, `${locale}.json has no ${namespace} namespace`);
      const missing = keys.filter((key) => !(key in scope));
      assert.deepEqual(
        missing,
        [],
        `${locale}.json is missing ${namespace} keys: ${missing.join(", ")}`,
      );
    }
  }
});

test("a measured card's upstream source points at the rows, not at a repo root", () => {
  // `https://github.com/nlzy/turing-unlock` is a valid repository and a useless citation:
  // a reader who follows it lands on a README with several sections and no indication of
  // which one holds the numbers. The two Ada cards already cited a specific file. The
  // untouched cards are `untested`, where a repo root is the right granularity because
  // there is no row to point at.
  for (const device of DEVICES.filter((d) => d.status === "measured")) {
    for (const source of device.sources) {
      assert.match(
        source,
        /(blob\/[^/]+\/|\/issues\/|\/pull\/|#)/,
        `${device.slug}: "${source}" is a repository root — cite the file or section with the rows`,
      );
    }
  }
});

test("a card page cites one upstream location, not two at different granularity", () => {
  // The card page renders `run.source` in the provenance notice and `d.sources` in the
  // Sources list. These were maintained separately: the notice pointed at a repository
  // tree, the list at a README, so one card page linked the same project twice at
  // different depths and a reader could not tell which one held the rows. They now have
  // to agree, which means changing one forces the other.
  for (const run of BENCH_RUNS) {
    const device = DEVICES.find((d) => d.slug === run.cardSlug);
    assert.ok(device, `${run.cardSlug}: bench run has no matching device`);
    assert.ok(
      device.sources.includes(run.source),
      `${run.cardSlug}: run.source "${run.source}" is not among the card's sources ` +
        `${JSON.stringify(device.sources)} — the page would cite two different links`,
    );
  }
});

test("the Dataset node does not apply the measurement protocol to transcribed rows", () => {
  // `measurementTechnique` is a protocol claim: two passes of the same binary on one card,
  // run by this project. Four of the published rows never went through it. A Dataset node
  // that describes them all that way is the same defect as the llms.txt one, in schema.org
  // form — and more damaging, because it is the machine-readable statement an answer engine
  // is most likely to quote.
  const src = readFileSync(new URL("../src/lib/jsonld.ts", import.meta.url), "utf8");
  assert.match(
    src,
    /transcribedRows/,
    "datasetLd must take the transcribed row count; without it the protocol covers every row",
  );
  assert.match(
    src,
    /first-party rows only/,
    "measurementTechnique must scope itself to the first-party rows",
  );

  const page = readFileSync(
    new URL("../src/app/[locale]/how-we-measure/page.tsx", import.meta.url),
    "utf8",
  );
  assert.match(
    page,
    /\btranscribedRows\b/,
    "the method page must pass the transcribed row count it derives from BENCH_RUNS",
  );
});

test("a reported gain is not labelled as a measured one", () => {
  // Six cards carry a gain that came from an upstream issue, not from a run here. Calling
  // all of them "published gain" made a forum report indistinguishable from a measurement,
  // and the corpus already warns that gains from other boards must not be merged with the
  // measured set. The label has to branch on status for that warning to mean anything.
  const src = readFileSync(
    new URL("../src/app/llms-full.txt/route.ts", import.meta.url),
    "utf8",
  );
  // Status alone is not sufficient: a card can be `measured` and still carry a transcribed
  // gain. The branch has to test provenance first, then fall back to status.
  assert.match(
    src,
    /isTranscribed\(d\.slug\)\s*\n?\s*\?\s*"gain reported upstream \(transcribed, not measured here\)"/,
    "the gain label must check provenance before status",
  );
  assert.match(
    src,
    /d\.status === "measured"\s*\n?\s*\?\s*"measured gain"/,
    "the gain label must still branch on status for first-party cards",
  );
  assert.match(
    src,
    /gain reported upstream \(not measured here\)/,
    "reported gains must say they were not measured here",
  );
  assert.ok(
    !/`- published gain: \+/.test(src),
    "the old non-branching 'published gain' label is back",
  );

  // And the statuses it branches on have to exist, or the branch is dead code.
  const reported = DEVICES.filter((d) => d.status === "reported" && d.gainMin !== null);
  assert.ok(
    reported.length > 0,
    "no reported card publishes a gain — the label branch now has nothing to protect",
  );
});

test("the ranking and comparison pages mark a transcribed row as transcribed", () => {
  // `/best/[useCase]` ranked the 2080 Ti among "measured" cards and `/compare/[pair]`
  // printed its ratio beside a chip that has no rows at all. In both, the only badge was
  // `device.status`, which is "measured" — true of the project's evidence, false about the
  // run. The badge is what a reader looks at, so the provenance has to reach it.
  for (const file of [
    "../src/app/[locale]/best/[useCase]/page.tsx",
    "../src/app/[locale]/compare/[pair]/page.tsx",
  ]) {
    const src = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.match(
      src,
      /(r\.transcribed|isTranscribed)/,
      `${file}: never checks whether the rows were transcribed`,
    );
    assert.match(
      src,
      /provTranscribed/,
      `${file}: renders a ratio without a transcribed badge`,
    );
  }

  // The comparison pages do contain the transcribed card, so this is not a hypothetical.
  const affected = COMPARISONS.filter(
    (c) => c.a.slug === "rtx-2080-ti" || c.b.slug === "rtx-2080-ti",
  );
  assert.ok(
    affected.length > 0,
    "no comparison involves the transcribed card — this assertion now proves nothing",
  );
});

test("no page title promises a measured gain when a transcribed row is in the table", () => {
  // `/compare/[pair]` kept the header "Peak measured gain" while one of its two cells was a
  // transcribed value, and `/best`'s note said it ranked "only on ... measurements" while
  // the ranked list contained that same card. A heading is read before a badge, so the
  // heading must not assert provenance the row does not have.
  const banned = {
    "geo.compare.colGain": {
      en: "Peak measured gain",
      zh: "最高实测增益",
      ja: "実測最大ゲイン",
      de: "Höchster gemessener Gewinn",
      fr: "Gain maximal mesuré",
      es: "Mayor ganancia medida",
      pt: "Maior ganho medido",
    },
  };
  for (const locale of ["en", "zh", "ja", "de", "fr", "es", "pt"]) {
    const file = JSON.parse(
      readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), "utf8"),
    );
    for (const [path, byLocale] of Object.entries(banned)) {
      const actual = path.split(".").reduce((node, part) => node?.[part], file);
      assert.ok(actual, `${locale}.json has no ${path}`);
      assert.notEqual(
        actual,
        byLocale[locale],
        `${locale}.json: ${path} claims a "measured" gain, but a transcribed row appears in that table`,
      );
    }
  }

  // The note that explains the ranking has to name the exception, or it is still wrong.
  const en = JSON.parse(readFileSync(new URL("../messages/en.json", import.meta.url), "utf8"));
  assert.match(
    en.geo.best.methodNote,
    /transcribed/i,
    "the ranking note must mention transcribed rows, since they are ranked alongside measured ones",
  );
});

test("the benchmark detail table marks transcribed rows", () => {
  // `measuredFor()` rebuilt each row field by field and silently dropped `run.transcribed`,
  // so the 2080 Ti's four copied rows appeared under a heading that says the numbers come
  // from two passes run here. The fix is only durable if the field is carried through.
  const src = readFileSync(
    new URL("../src/app/[locale]/benchmarks/[mode]/page.tsx", import.meta.url),
    "utf8",
  );
  assert.match(src, /transcribed:\s*run\.transcribed/, "the row mapping drops run.transcribed");
  assert.match(src, /r\.transcribed/, "the table never renders the transcribed state");
  assert.match(src, /provTranscribed/, "the table renders a ratio without a transcribed badge");

  // The key has to exist in the namespace this page actually uses, or next-intl prints
  // `bench.modes.provTranscribed` on the page instead of failing the build.
  for (const locale of ["en", "zh", "ja", "de", "fr", "es", "pt"]) {
    const file = JSON.parse(
      readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), "utf8"),
    );
    assert.ok(
      file.bench?.modes?.provTranscribed,
      `${locale}.json: bench.modes.provTranscribed is missing — the badge would render its key`,
    );
    assert.match(
      file.bench.modes.tableNote,
      /transcri|転記|转述|übernommen/i,
      `${locale}.json: bench.modes.tableNote does not explain transcribed rows`,
    );
    // The ceiling sentence used to say "measured" in every language, which contradicted
    // the badge on the same page for the transcribed card.
    assert.doesNotMatch(
      file.bench.modes.ceilingRow,
      /measured|実測|实测|gemessene|mesurés|medidos/i,
      `${locale}.json: ceilingRow still asserts the number was measured`,
    );
    assert.ok(
      file.bench.modes.transcribedSuffix,
      `${locale}.json: bench.modes.transcribedSuffix is missing`,
    );
  }
});

test("the benchmark index does not count a transcribed run as a measured card", () => {
  // The index printed "cards measured: 3" and a method note that described only the two
  // first-party harnesses. A reader could only conclude all three were run here. The count
  // is now labelled "cards with rows", and the exception is stated in the callout.
  const page = readFileSync(
    new URL("../src/app/[locale]/benchmarks/page.tsx", import.meta.url),
    "utf8",
  );
  assert.match(page, /run\.transcribed/, "the index never checks for a transcribed run");
  assert.match(page, /provNote/, "the index does not render the provenance note");

  for (const locale of ["en", "zh", "ja", "de", "fr", "es", "pt"]) {
    const file = JSON.parse(
      readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), "utf8"),
    );
    assert.ok(file.bench.provNote, `${locale}.json: bench.provNote is missing`);
    assert.doesNotMatch(
      file.bench.statCards,
      /measured|实测|実測|gemessen|mesur|medid/i,
      `${locale}.json: statCards claims the cards were measured, but one run is transcribed`,
    );
  }
});

test("the PCI ID page does not leave a transcribed card looking first-party", () => {
  // `/id/10de:1e07` badges the 2080 Ti as "measured" because `p.status` is measured — the
  // card does have evidence, but the rows were copied. No number is printed here, yet the
  // status is the page's summary claim, so it needs the same qualifier as every other
  // surface that repeats it.
  const src = readFileSync(
    new URL("../src/app/[locale]/id/[pciId]/page.tsx", import.meta.url),
    "utf8",
  );
  assert.match(src, /isTranscribed/, "the ID page never checks whether the rows are transcribed");
  assert.match(src, /provNote/, "the ID page shows the status badge without the qualifier");

  // A source-level regex would still pass if `isTranscribed` returned false forever, so the
  // behaviour is checked against the data too: the function must actually single out the
  // one transcribed card and clear every other one.
  const transcribed = DEVICES.filter((d) => isTranscribed(d.slug)).map((d) => d.slug);
  assert.deepEqual(
    transcribed,
    BENCH_RUNS.filter((r) => r.transcribed).map((r) => r.cardSlug),
    "isTranscribed disagrees with BENCH_RUNS about which cards are transcribed",
  );
  assert.ok(transcribed.length > 0, "no card is transcribed — the ID page qualifier is dead code");
  assert.ok(
    !isTranscribed("rtx-4090"),
    "isTranscribed returns true for a first-party card — the qualifier would be misapplied",
  );
});

test("the PCI ID index repeats the badge, so it repeats the qualifier", () => {
  // The grid renders `<span className="badge">{t(`status.${p.status}`)}</span>` for every ID,
  // so 10de:1e07 shows "measured" here just as it does on the detail page. Fixing the
  // detail page alone would leave the index as the one place saying it unqualified.
  const src = readFileSync(new URL("../src/app/[locale]/id/page.tsx", import.meta.url), "utf8");
  assert.match(src, /isTranscribed/, "the ID index never checks for a transcribed card");
  assert.match(src, /provNote/, "the ID index shows status badges without the qualifier");

  // The guard must be able to fire: at least one listed ID has to map to a transcribed card.
  assert.ok(
    PCI_INTENTS.some((p) => isTranscribed(p.deviceSlug ?? "")),
    "no listed ID maps to a transcribed card — the qualifier would never render",
  );
});

test("the homepage chart marks transcribed bars", () => {
  // `HEADLINE_GAINS` filters BENCH_RUNS by ratio alone, so the 2080 Ti bars were drawn to
  // the same length as first-party ones with nothing to tell them apart. A bar's length is
  // read as the strength of the number; the qualifier has to be on the bar.
  const page = readFileSync(new URL("../src/app/[locale]/page.tsx", import.meta.url), "utf8");
  assert.match(page, /transcribed:\s*run\.transcribed/, "the chart data drops run.transcribed");

  const chart = readFileSync(
    new URL("../src/components/gain-chart.tsx", import.meta.url),
    "utf8",
  );
  assert.match(chart, /d\.transcribed/, "the chart never renders the transcribed state");

  const en = JSON.parse(readFileSync(new URL("../messages/en.json", import.meta.url), "utf8"));
  assert.ok(en.home.chartTranscribed, "home.chartTranscribed is missing");
  assert.doesNotMatch(
    en.home.statMeasured,
    /measured/i,
    "home.statMeasured still claims the counted cards were measured",
  );
  assert.match(
    en.home.statMeasuredNote,
    /transcrib/i,
    "home.statMeasuredNote names the 2080 Ti without saying its rows are transcribed",
  );
});

test("the card index carries provenance through the client payload", () => {
  // `/gpus` renders the explorer from a hand-built payload that crosses to the client.
  // It listed `status` but not `transcribed`, so the 2080 Ti showed a plain "measured"
  // badge in the card table — the same defect as `/id`, on the page that lists every card.
  const page = readFileSync(new URL("../src/app/[locale]/gpus/page.tsx", import.meta.url), "utf8");
  assert.match(page, /transcribed:\s*isTranscribed\(d\.slug\)/, "the payload drops provenance");

  const explorer = readFileSync(
    new URL("../src/components/gpu-explorer.tsx", import.meta.url),
    "utf8",
  );
  assert.match(explorer, /d\.transcribed/, "the card table never renders the transcribed state");
  assert.match(explorer, /labels\.transcribed/, "the badge has no label to print");

  // Derived, not a second truth: the field must not be read off `d` as a stored property.
  assert.doesNotMatch(
    page,
    /transcribed:\s*d\.transcribed/,
    "provenance is being copied from a device field instead of derived from BENCH_RUNS",
  );
});

test("skill.md states the transcription where it states the count", () => {
  // skill.md is the file an agent is told to follow literally. Its "numbers you can quote
  // as-is" list said every `measured` card has a "published same-card measurement", which
  // for the 2080 Ti means quoting a copy as a reproduction.
  const src = readFileSync(new URL("../src/app/skill.md/route.ts", import.meta.url), "utf8");
  assert.match(src, /r\.transcribed/, "skill.md never checks run.transcribed");
  assert.match(
    src,
    /not measured here/,
    "skill.md must say the transcribed rows were not measured here",
  );
  assert.ok(
    !/published same-card measurement/.test(src),
    "skill.md still calls every measured card a published same-card measurement",
  );
});

test("llms-full.txt does not label a transcribed peak as a measured one", () => {
  // The `gain` label branched on status after the earlier fix, but the `peak ratio` line
  // right below it did not, so the card entry said "not measured here" and then
  // "peak measured ratio" for the same card. Both read from peakGainFor, which does not
  // know provenance.
  const src = readFileSync(
    new URL("../src/app/llms-full.txt/route.ts", import.meta.url),
    "utf8",
  );
  assert.match(src, /isTranscribed/, "llms-full.txt never checks provenance for the peak line");
  assert.match(
    src,
    /peakLabel/,
    "the peak line has no branch — it prints one label for every card",
  );
});

test("the homepage card list and the comparison index carry the qualifier too", () => {
  // Both render the same ratio the chart and the pair pages render. The chart got the
  // qualifier and these did not, so one page said "1.64× transcribed" and the list two
  // sections down said "1.64%" with nothing to distinguish it.
  const home = readFileSync(new URL("../src/app/[locale]/page.tsx", import.meta.url), "utf8");
  assert.match(home, /isTranscribed/, "the homepage card list never checks provenance");

  const compare = readFileSync(
    new URL("../src/app/[locale]/compare/page.tsx", import.meta.url),
    "utf8",
  );
  assert.match(compare, /isTranscribed/, "the comparison index never checks provenance");
  assert.match(compare, /provTranscribed/, "the comparison index prints ratios unqualified");
});

test("the benchmark explorer marks transcribed rows", () => {
  // `bench-explorer` is the sortable 14-row matrix on `/benchmarks`, and it is the widest
  // view of the measurement set on the site. It received rows rebuilt field by field, so
  // provenance was never in the payload and the four copied rows sorted in with the rest.
  const page = readFileSync(
    new URL("../src/app/[locale]/benchmarks/page.tsx", import.meta.url),
    "utf8",
  );
  assert.match(page, /transcribed:\s*run\.transcribed/, "the explorer payload drops provenance");

  const explorer = readFileSync(
    new URL("../src/components/bench-explorer.tsx", import.meta.url),
    "utf8",
  );
  assert.match(explorer, /r\.transcribed/, "the explorer never renders the transcribed state");
  assert.match(explorer, /labels\.transcribed/, "the explorer badge has no label");
});

test("no use-case page claims every ranked row was measured", () => {
  // `/best/llm-fp16-inference` ranks the 2080 Ti third. Its intro and both meta strings said
  // every listed board has a "published same-card measurement", which is a claim about who
  // ran the two passes — exactly what this card's rows cannot support.
  const banned = [
    /published same-card measurement/,
    /ranked by published same-card stock-versus-unlocked measurements/i,
  ];
  for (const file of [
    "../src/app/[locale]/best/[useCase]/page.tsx",
    "../src/data/intents.ts",
  ]) {
    const src = readFileSync(new URL(file, import.meta.url), "utf8");
    for (const pattern of banned) {
      assert.doesNotMatch(
        src,
        pattern,
        `${file}: still asserts a published same-card measurement (${pattern})`,
      );
    }
  }

  // The page that carries the transcribed card must say so somewhere a reader sees.
  const best = readFileSync(
    new URL("../src/app/[locale]/best/[useCase]/page.tsx", import.meta.url),
    "utf8",
  );
  assert.match(best, /transcri/i, "the FP16 use-case page never mentions transcription");
});

test("llms.txt does not claim a transcribed run is first-party", () => {
  // llms.txt is what an agent reads first, and its "Confirmed cards" section said only
  // "measured on the same card" — true of both kinds, so it reported the copied 2080 Ti
  // rows as if they had been reproduced here. The lead paragraph made the same mistake
  // by claiming every number comes from an upstream evidence folder; the Turing rows come
  // from a README table.
  const src = readFileSync(new URL("../src/app/llms.txt/route.ts", import.meta.url), "utf8");
  assert.match(
    src,
    /run\?\.transcribed/,
    "llms.txt must branch on run.transcribed when describing a measured card",
  );
  assert.match(
    src,
    /transcribed from the upstream project's published table/,
    "llms.txt must spell out what a transcribed card means",
  );
  assert.ok(
    !/Every number on this site comes from those repositories' evidence folders/.test(src),
    "llms.txt still claims every number comes from an upstream evidence folder",
  );
  assert.match(
    src,
    /docs\/evidence\//,
    "llms.txt must point at the local evidence directory, not only the upstream URL",
  );
});

test("provenance reaches the row table, not only the run header", () => {
  // The header is above the rows and easy to skip; a consumer that reads the table alone
  // would not know which cards are transcriptions. The `Prov.` column keeps that true
  // even for a parser that only takes the markdown table.
  const src = readFileSync(new URL("../src/app/llms-full.txt/route.ts", import.meta.url), "utf8");
  assert.match(src, /\|\s*Prov\.\s*\|/, "the measurement table has no provenance column");
  assert.match(
    src,
    /run\.transcribed\s*\?\s*"transcribed"\s*:\s*"first-party"/,
    "the provenance column must be derived from run.transcribed, not hard-coded",
  );
});
