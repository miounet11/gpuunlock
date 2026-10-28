import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { COMPARISONS, isTranscribed, peakGainFor } from "@/data/intents";
import { breadcrumbLd, itemListLd, jsonLdGraph, pageLd } from "@/lib/jsonld";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "geo.compares" });
  return pageMeta({
    locale,
    path: "/compare",
    title: t("metaTitle", { count: COMPARISONS.length }),
    description: t("metaDescription", { count: COMPARISONS.length }),
    keywords: [
      "rtx 3090 vs 3080 unlock",
      "gpu unlock comparison",
      "nvidia unlock benchmark compare",
    ],
  });
}

/**
 * Hub for the pairwise pages. Pairs stay inside one generation, so the grouping is the
 * generation itself — that is also the reason the page can say "measured on the same
 * harness" without a footnote.
 */
export default async function CompareIndex({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("geo.compares");
  const tBest = await getTranslations("geo.best");

  const byFamily = new Map<string, typeof COMPARISONS>();
  for (const c of COMPARISONS) {
    const list = byFamily.get(c.family) ?? [];
    list.push(c);
    byFamily.set(c.family, list);
  }
  const families = [...byFamily.entries()];
  const url = `${SITE}/${locale}/compare`;

  return (
    <div className="container page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            jsonLdGraph([
              pageLd(locale, "/compare", t("title"), {
                description: t("metaDescription", { count: COMPARISONS.length }),
                type: "CollectionPage",
              }),
              breadcrumbLd(locale, [
                { name: "GPU Unlock", path: "" },
                { name: t("title"), path: "/compare" },
              ]),
              itemListLd({
                url,
                name: t("title"),
                items: families.map(([family, list]) => ({
                  name: `${family} (${list.length})`,
                  url: `${url}#${family.toLowerCase()}`,
                })),
              }),
            ]),
          ),
        }}
      />

      <nav aria-label="Breadcrumb" className="crumbs">
        <Link href="/">GPU Unlock</Link>
        <span className="sep">/</span>
        <span aria-current="page">{t("title")}</span>
      </nav>

      <header className="page-head">
        <h1>{t("title")}</h1>
        <p className="page-intro">{t("intro", { count: COMPARISONS.length })}</p>
      </header>

      {families.map(([family, list]) => (
        <section className="section" key={family} id={family.toLowerCase()}>
          <h2>
            {family} <span className="meta">{list.length}</span>
          </h2>
          <ul className="pair-list">
            {list.map((c) => {
              const ga = peakGainFor(c.a);
              const gb = peakGainFor(c.b);
              return (
                <li key={c.slug}>
                  <Link href={`/compare/${c.slug}`}>
                    {c.a.name} vs {c.b.name}
                  </Link>
                  <span className="meta">
                    {ga === null ? t("noGain") : `${ga.toFixed(2)}×`}
                    {isTranscribed(c.a.slug) && ` (${tBest("provTranscribed")})`}
                    {" / "}
                    {gb === null ? t("noGain") : `${gb.toFixed(2)}×`}
                    {isTranscribed(c.b.slug) && ` (${tBest("provTranscribed")})`}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <p className="meta">{t("methodNote")}</p>
    </div>
  );
}
