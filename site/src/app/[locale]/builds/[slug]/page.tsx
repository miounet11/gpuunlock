import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { BUILDS, getBuild, type BuildPartRole } from "@/data/builds";
import { BENCH_RUNS, splitByHarness, type BenchRow, type Harness } from "@/data/benchmarks";
import { getDevice } from "@/data/devices";
import { breadcrumbLd, jsonLdGraph, pageLd } from "@/lib/jsonld";
import { pageMeta } from "@/lib/seo";

export function generateStaticParams() {
  return BUILDS.map((b) => ({ slug: b.slug }));
}

export const dynamicParams = false;

const ROLES: BuildPartRole[] = [
  "cpu",
  "motherboard",
  "memory",
  "gpu",
  "storage",
  "psu",
  "cooler",
  "case",
];

const IMAGE_ALT: Record<string, string> = {
  "/images/builds/build-workstation.webp": "imageAltWorkstation",
  "/images/builds/build-budget.webp": "imageAltBudget",
  "/images/builds/build-llm-rig.webp": "imageAltLlm",
  "/images/builds/build-cooling.webp": "imageAltCooling",
};

function money(n: number): string {
  return `$${n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const build = getBuild(slug);
  if (!build) return {};
  const t = await getTranslations({ locale, namespace: "builds" });
  const title = t(`items.${build.slug}.title`);
  return pageMeta({
    locale,
    path: `/builds/${build.slug}`,
    title,
    description: t(`items.${build.slug}.summary`),
    keywords: t("metaKeywords").split("|").map((s) => s.trim()),
  });
}

function HarnessTable({
  rows,
  harness,
  labels,
}: {
  rows: BenchRow[];
  harness: Harness;
  labels: { mode: string; iters: string; stock: string; unlocked: string; unit: string; ratio: string };
}) {
  if (rows.length === 0) return null;
  return (
    <div className="table-wrap">
      <table>
        <caption className="meta">{harness}</caption>
        <thead>
          <tr>
            <th scope="col">{labels.mode}</th>
            <th scope="col" className="num">{labels.iters}</th>
            <th scope="col" className="num">{labels.stock}</th>
            <th scope="col" className="num">{labels.unlocked}</th>
            <th scope="col">{labels.unit}</th>
            <th scope="col" className="num">{labels.ratio}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.mode}-${r.iters}-${r.unit}`}>
              <td><code>{r.mode}</code></td>
              <td className="num">
                {r.unlockedIters && r.unlockedIters !== r.iters
                  ? `${r.iters} → ${r.unlockedIters}`
                  : r.iters}
              </td>
              <td className="num">{r.stock}</td>
              <td className="num">{r.unlocked}</td>
              <td>{r.unit}</td>
              <td className="num">{r.ratio.toFixed(3)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function BuildPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const build = getBuild(slug);
  if (!build) notFound();
  const t = await getTranslations("builds");
  const title = t(`items.${build.slug}.title`);
  const altKey = build.image ? IMAGE_ALT[build.image] : undefined;
  const cards = [...new Set(build.gpuSlugs)].map((cardSlug) => ({
    slug: cardSlug,
    device: getDevice(cardSlug),
    run: BENCH_RUNS.find((r) => r.cardSlug === cardSlug),
  }));

  return (
    <div className="container page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            jsonLdGraph([
              pageLd(locale, `/builds/${build.slug}`, title, {
                description: t(`items.${build.slug}.summary`),
              }),
              breadcrumbLd(locale, [
                { name: "GPU Unlock", path: "" },
                { name: t("title"), path: "/builds" },
                { name: title, path: `/builds/${build.slug}` },
              ]),
            ]),
          ),
        }}
      />

      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">GPU Unlock</Link>
        <span className="sep">/</span>
        <Link href="/builds">{t("title")}</Link>
        <span className="sep">/</span>
        <span aria-current="page">{title}</span>
      </nav>

      <header className="page-head">
        <h1>{title}</h1>
        <p className="page-intro">{t(`items.${build.slug}.summary`)}</p>
        <p className="meta">
          <span className="badge">{t(`useCases.${build.useCase}`)}</span>
          {" · "}
          {t("tierLabel")}: {t(`tiers.${build.tier}`)}
        </p>
      </header>

      {build.useCase === "gaming" ? (
        <div className="callout">
          <p>{t("unlockNoGame")}</p>
        </div>
      ) : null}

      {build.image && altKey ? (
        <figure>
          <img
            src={build.image}
            alt={t(altKey)}
            loading="lazy"
            width={1280}
            height={720}
          />
          <figcaption className="meta">{t("imageCaption")}</figcaption>
        </figure>
      ) : null}

      <section className="section">
        <h2>{t("partsTitle")}</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">{t("colPart")}</th>
                <th scope="col">{t("colChoice")}</th>
                <th scope="col">{t("colNote")}</th>
              </tr>
            </thead>
            <tbody>
              {ROLES.map((role) => {
                const part = build.parts.find((p) => p.role === role);
                if (!part) return null;
                return (
                  <tr key={role}>
                    <th scope="row">{t(role)}</th>
                    <td>{part.choice}</td>
                    <td>{part.note ?? "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="section">
        <h2>{t("priceTitle")}</h2>
        <p>
          {money(build.priceRange.low)}–{money(build.priceRange.high)} {build.priceRange.currency}
        </p>
        <p className="meta">{t("priceNote", { asOf: build.priceRange.asOf })}</p>
      </section>

      <section className="section">
        <h2>{t("compatibilityTitle")}</h2>
        <ul>
          {(["c1", "c2", "c3"] as const).map((key) => (
            <li key={key}>{t(`items.${build.slug}.${key}`)}</li>
          ))}
        </ul>
      </section>

      <section className="section">
        <h2>{t("performanceTitle")}</h2>
        <p>{t("performanceNote")}</p>
        <p className="meta">{t("perCardNote")}</p>
        <p className="meta">{t("splitHarnessNote")}</p>
        {cards.map(({ slug: cardSlug, device, run }) => {
          const split = run ? splitByHarness(run.rows) : { mma: [], cutlass: [] };
          const hasRows = split.mma.length + split.cutlass.length > 0;
          return (
            <div key={cardSlug}>
              <h3>
                <Link href={`/gpus/${cardSlug}`}>{device?.name ?? cardSlug}</Link>
              </h3>
              {!run || !hasRows ? (
                <p>{t("noPublishedFigure")}</p>
              ) : (
                <>
                  <p className="meta">
                    {run.transcribed ? t("transcribed") : t("measured")}
                    {" · "}
                    {t("sourceLabel")}:{" "}
                    <a href={run.source} rel="noopener noreferrer">{run.source}</a>
                  </p>
                  <HarnessTable
                    rows={split.mma}
                    harness="mma-loop"
                    labels={{
                      mode: t("colMode"),
                      iters: t("colIters"),
                      stock: t("colStock"),
                      unlocked: t("colUnlocked"),
                      unit: t("colUnit"),
                      ratio: t("colRatio"),
                    }}
                  />
                  <HarnessTable
                    rows={split.cutlass}
                    harness="cutlass"
                    labels={{
                      mode: t("colMode"),
                      iters: t("colIters"),
                      stock: t("colStock"),
                      unlocked: t("colUnlocked"),
                      unit: t("colUnit"),
                      ratio: t("colRatio"),
                    }}
                  />
                </>
              )}
              <p className="meta">
                <Link href={`/gpus/${cardSlug}`}>{t("seeGpu")}</Link>
              </p>
            </div>
          );
        })}
      </section>

      <p className="meta">
        <Link href="/builds">{t("backToList")}</Link>
      </p>
    </div>
  );
}
