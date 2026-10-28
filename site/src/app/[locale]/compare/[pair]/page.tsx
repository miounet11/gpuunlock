import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import {
  COMPARISONS,
  getComparison,
  isTranscribed,
  peakGainFor,
  type Comparison,
} from "@/data/intents";
import { breadcrumbLd, jsonLdGraph, pageLd } from "@/lib/jsonld";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";

export function generateStaticParams() {
  return COMPARISONS.map((c) => ({ pair: c.slug }));
}

export const dynamicParams = false;

function verdictKey(c: Comparison, aMeasured: boolean, bMeasured: boolean) {
  if (aMeasured && bMeasured) return "verdictBoth" as const;
  if (aMeasured || bMeasured) return "verdictOne" as const;
  return "verdictNone" as const;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; pair: string }>;
}) {
  const { locale, pair } = await params;
  const c = getComparison(pair);
  if (!c) return {};
  const { a, b } = c;
  const t = await getTranslations({ locale, namespace: "geo.compare" });
  return pageMeta({
    locale,
    path: `/compare/${c.slug}`,
    title: t("metaTitle", { a: a.name, b: b.name }),
    description: t("metaDescription", { a: a.name, b: b.name }),
    keywords: [`${a.name} vs ${b.name}`, a.chip, b.chip, "gpu unlock", "tensor unlock comparison"],
  });
}

export default async function ComparePage({
  params,
}: {
  params: Promise<{ locale: string; pair: string }>;
}) {
  const { locale, pair } = await params;
  setRequestLocale(locale);
  const c = getComparison(pair);
  if (!c) notFound();
  const { a, b } = c;

  const t = await getTranslations("geo.compare");
  const tDevice = await getTranslations("device");
  const tStatus = await getTranslations("gpus");
  const tGeoId = await getTranslations("geo.id");
  const tBest = await getTranslations("geo.best");

  const aPeak = peakGainFor(a);
  const bPeak = peakGainFor(b);
  const sameModule = c.aModule === c.bModule;
  const verdict = verdictKey(c, aPeak !== null, bPeak !== null);
  const url = `${SITE}/${locale}/compare/${c.slug}`;

  const moduleName = (m: Comparison["aModule"]) =>
    tDevice(m === "turing" ? "moduleTuring" : "moduleBoth");

  const others = COMPARISONS.filter(
    (o) => o.slug !== c.slug && (o.a === c.a || o.b === c.a || o.a === c.b || o.b === c.b),
  ).slice(0, 6);

  return (
    <div className="container page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            jsonLdGraph([
              pageLd(locale, `/compare/${c.slug}`, t("title", { a: a.name, b: b.name }), {
                description: t("metaDescription", { a: a.name, b: b.name }),
                type: "Article",
              }),
              breadcrumbLd(locale, [
                { name: "GPU Unlock", path: "" },
                { name: tStatus("title"), path: "/gpus" },
                { name: t("title", { a: a.name, b: b.name }), path: `/compare/${c.slug}` },
              ]),
            ]),
          ),
        }}
      />

      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">GPU Unlock</Link>
        <span className="sep">/</span>
        <Link href="/gpus">{tStatus("title")}</Link>
        <span className="sep">/</span>
        <span>
          {a.name} vs {b.name}
        </span>
      </nav>

      <header className="page-head">
        <h1>{t("title", { a: a.name, b: b.name })}</h1>
        <p className="page-intro">
          {sameModule
            ? t("intro", { module: moduleName(c.aModule) })
            : t("differentModule", {
                aModule: moduleName(c.aModule),
                bModule: moduleName(c.bModule),
              })}
        </p>
        <p className="meta">
          {t(verdict, { name: aPeak !== null ? a.name : b.name })}
        </p>
      </header>

      <section className="section">
        <h2>{t("factsTitle")}</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t("colCard")}</th>
                <th>{t("colChip")}</th>
                <th>{t("colStatus")}</th>
                <th className="num">{t("colGain")}</th>
              </tr>
            </thead>
            <tbody>
              {[
                { d: a, peak: aPeak },
                { d: b, peak: bPeak },
              ].map(({ d, peak }) => (
                <tr key={d.slug}>
                  <td>
                    <Link href={`/gpus/${d.slug}`}>{d.name}</Link>
                  </td>
                  <td>{d.chip}</td>
                  <td>
                    <span className={`badge ${d.status}`}>{tStatus(`status.${d.status}`)}</span>
                    {isTranscribed(d.slug) && (
                      <>
                        {" "}
                        <span className="badge source">{tBest("provTranscribed")}</span>
                      </>
                    )}
                  </td>
                  <td className="num">
                    {peak === null ? (
                      <span className="meta">{t("noGain")}</span>
                    ) : (
                      `${peak.toFixed(2)}×`
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="meta">{t("methodNote")}</p>
      </section>

      <section className="section">
        <ul className="link-list">
          {[a, b].map((d) => (
            <li key={d.slug}>
              <Link href={`/id/${d.pciId.replace(":", "-")}`}>
                {tGeoId("title", { id: d.pciId })}
              </Link>
              <span className="meta"> · {d.chip}</span>
            </li>
          ))}
        </ul>
      </section>

      {others.length > 0 && (
        <section className="section">
          <h2>{t("relatedTitle")}</h2>
          <ul className="link-list">
            {others.map((o) => {
              const { a: oa, b: ob } = o;
              return (
                <li key={o.slug}>
                  <Link href={`/compare/${o.slug}`}>
                    {oa.name} vs {ob.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
