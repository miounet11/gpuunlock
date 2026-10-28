import { getTranslations, setRequestLocale } from "next-intl/server";
import { BENCH_RUNS } from "@/data/benchmarks";
import { DEVICES } from "@/data/devices";
import { MODE_GROUPS } from "@/data/modes";
import { breadcrumbLd, datasetLd, jsonLdGraph, pageLd } from "@/lib/jsonld";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";

/**
 * The trust page. An answer engine that quotes a number needs one URL that says where the
 * number came from, what it does not cover, and what this project refuses to publish.
 * Without it the gain figures float free of their harness, and the most quotable sentence
 * on the site ("2x on f16/f32") becomes the least defensible one.
 */
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "geo.method" });
  return pageMeta({
    locale,
    path: "/how-we-measure",
    title: t("title"),
    description: t("metaDescription"),
    keywords: [
      "gpu unlock benchmark method",
      "stock versus unlocked measurement",
      "gpu unlock evidence",
      "how gpu unlock is measured",
    ],
  });
}

export default async function HowWeMeasure({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("geo.method");
  const tGeo = await getTranslations("geo.id");
  const tGpus = await getTranslations("gpus");

  const measured = DEVICES.filter((d) => d.status === "measured");
  const reported = DEVICES.filter((d) => d.status === "reported" || d.status === "partial");
  const untested = DEVICES.filter((d) => d.status === "untested" || d.status === "unsupported");
  const rows = BENCH_RUNS.reduce((n, r) => n + r.rows.length, 0);
  // The Dataset node's measurementTechnique is a protocol claim. These two figures keep it
  // honest: rows that were transcribed never went through that protocol here.
  const transcribedRuns = BENCH_RUNS.filter((r) => r.transcribed);
  const transcribedRows = transcribedRuns.reduce((n, r) => n + r.rows.length, 0);

  return (
    <div className="container page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            jsonLdGraph([
              pageLd(locale, "/how-we-measure", t("title"), {
                description: t("metaDescription"),
                type: "TechArticle",
              }),
              breadcrumbLd(locale, [
                { name: "GPU Unlock", path: "" },
                { name: t("title"), path: "/how-we-measure" },
              ]),
              datasetLd({
                name: "GPU Unlock stock-versus-unlocked measurements",
                description: t("metaDescription"),
                url: `${SITE}/${locale}/how-we-measure`,
                rows,
                cards: measured.length,
                transcribedRows,
                transcribedCards: transcribedRuns.length,
              }),
            ]),
          ),
        }}
      />

      <header className="page-head">
        <h1>{t("title")}</h1>
        <p className="page-intro">{t("intro")}</p>
      </header>

      <div className="stat-row">
        <div className="stat">
          <span className="v">{measured.length}</span>
          <span className="k">{tGpus("status.measured")}</span>
        </div>
        <div className="stat">
          <span className="v">{reported.length}</span>
          <span className="k">{tGpus("status.reported")}</span>
        </div>
        <div className="stat">
          <span className="v">{untested.length}</span>
          <span className="k">{tGpus("status.untested")}</span>
        </div>
        <div className="stat">
          <span className="v">{rows}</span>
          <span className="k">rows</span>
        </div>
      </div>

      <section className="section">
        <h2>{t("sectionHarness")}</h2>
        <p>
          Every published ratio comes from two runs of the same binary on the same card: one
          with the module unloaded, one with it loaded. Nothing is compared across cards, and
          nothing is compared against a vendor figure. A row reads{" "}
          <code>stock → unlocked (ratio)</code>, where the ratio is unlocked divided by stock.
        </p>
        <p>
          Each run is published with the configuration that produced it — driver, power cap,
          SM count and iteration count — because a ratio with no configuration cannot be
          compared against any other ratio. The table below is derived from the same data
          file the rest of the site reads.
        </p>
        <table>
          <thead>
            <tr>
              <th>{t("colCard")}</th>
              <th>{t("colChip")}</th>
              <th>{t("colConfig")}</th>
              <th>{t("colProvenance")}</th>
              <th>{t("colEvidence")}</th>
            </tr>
          </thead>
          <tbody>
            {BENCH_RUNS.map((run) => (
              <tr key={run.cardSlug}>
                <td>{run.card}</td>
                <td>{run.chip}</td>
                <td>
                  {run.sms} SMs · {run.driver}
                  {run.powerLimitW === null ? "" : ` · ${run.powerLimitW} W`}
                </td>
                <td>
                  <span className={`badge ${run.transcribed ? "reported" : "measured"}`}>
                    {run.transcribed ? t("provTranscribed") : t("provFirstParty")}
                  </span>
                </td>
                <td>
                  <code>docs/evidence/{run.evidence}/</code>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="meta">{t("provExplain")}</p>
      </section>

      <section className="section">
        <h2>{t("sectionStatus")}</h2>
        <ul className="link-list">
          {(["measured", "reported", "partial", "untested", "unsupported"] as const).map((s) => (
            <li key={s}>
              <span className={`badge ${s}`}>{tGpus(`status.${s}`)}</span>
              <span className="meta"> — {tGpus(`statusExplain.${s}`)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="section">
        <h2>{t("sectionRefused")}</h2>
        <ul className="link-list">
          <li>
            A gain for a path that was never rate-limited. FP32, INT8, INT4 and FP8 come out
            at 1.00×, and publishing a rounded-up figure for them would be an invention.
          </li>
          <li>
            A board average. Two boards with one measured path each do not add up to a
            generation-wide number, and an average across harnesses hides that.
          </li>
          <li>
            A vendor spec as a measurement. Spec ceilings appear in the mode pages as context
            for how close a run came, never as the unlocked figure itself.
          </li>
          <li>
            A cross-generation comparison. Ampere and Turing were measured on different
            harnesses, so a ranking across them would be a property of the harness.
          </li>
        </ul>
      </section>

      <section className="section">
        <h2>{t("sectionLimits")}</h2>
        <ul className="link-list">
          <li>
            Power limit and thermal state are not controlled for. A stock run on a hot card
            can read low, and the ratio would then overstate the gain.
          </li>
          <li>
            One binary per generation. A driver change can move both halves of a pair, so a
            ratio is only comparable within the run it came from.
          </li>
          <li>
            {MODE_GROUPS.filter((g) => !g.gated).length} of {MODE_GROUPS.length} mode groups
            are not behind the speed-select fuse. Their rows exist to document that the
            module changes nothing there, not to rank boards.
          </li>
          <li>
            Device IDs come from the modules&apos; own accepted lists. Being on that list means
            the module matches the ID, not that anyone tested the board.
          </li>
        </ul>
      </section>

      <section className="section">
        <h2>{tGeo("seeAll")}</h2>
        <p className="meta">
          Machine-readable copies of everything on this page:{" "}
          <a href={`${SITE}/llms.txt`}>{SITE}/llms.txt</a> ·{" "}
          <a href={`${SITE}/llms-full.txt`}>{SITE}/llms-full.txt</a> ·{" "}
          <a href={`${SITE}/skill.md`}>{SITE}/skill.md</a>
        </p>
      </section>
    </div>
  );
}
