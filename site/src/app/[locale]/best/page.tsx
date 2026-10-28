import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { BEST_FOR, bestRows, unmeasuredBoards, type BestFor, type BestKind } from "@/data/intents";
import { breadcrumbLd, itemListLd, jsonLdGraph, pageLd } from "@/lib/jsonld";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "geo.bests" });
  return pageMeta({
    locale,
    path: "/best",
    title: t("metaTitle"),
    description: t("metaDescription"),
    keywords: [
      "best nvidia card for llm inference",
      "gpu unlock best card",
      "which gpu for fp16 tensor",
    ],
  });
}

/** Hub for the use-case pages. Grouping is by `kind` because that is the real distinction:
 *  one group ranks boards on a measured number, the other enumerates boards by generation
 *  and mostly reports that nothing was measured. Merging them would imply every card here
 *  has a gain. */
export default async function BestIndex({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("geo.bests");
  const tBest = await getTranslations("geo.best");

  const groups: { kind: BestKind; label: string; items: BestFor[] }[] = (
    [
      { kind: "measured", label: t("groupMeasured"), items: BEST_FOR.filter((b) => b.kind === "measured") },
      { kind: "boards", label: t("groupBoards"), items: BEST_FOR.filter((b) => b.kind === "boards") },
    ] satisfies { kind: BestKind; label: string; items: BestFor[] }[]
  ).filter((g) => g.items.length > 0);

  const url = `${SITE}/${locale}/best`;

  return (
    <div className="container page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            jsonLdGraph([
              pageLd(locale, "/best", t("title"), {
                description: t("metaDescription"),
                type: "CollectionPage",
              }),
              breadcrumbLd(locale, [
                { name: "GPU Unlock", path: "" },
                { name: t("title"), path: "/best" },
              ]),
              itemListLd({
                url,
                name: t("title"),
                items: BEST_FOR.map((b) => ({
                  name: b.en.title,
                  url: `${url}/${b.slug}`,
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
        <p className="page-intro">{t("intro", { count: BEST_FOR.length })}</p>
      </header>

      {groups.map((g) => (
        <section className="section" key={g.kind} id={g.kind}>
          <h2>{g.label}</h2>
          <ul className="usecase-list">
            {g.items.map((b) => {
              const rated = bestRows(b);
              const unmeasured = unmeasuredBoards(b);
              return (
                <li key={b.slug}>
                  <Link href={`/best/${b.slug}`}>{b.en.title}</Link>
                  <span className="meta">
                    {rated.length > 0
                      ? t("ratedCount", { count: rated.length })
                      : t("noRated")}
                    {unmeasured.length > 0
                      ? ` · ${t("unmeasuredCount", { count: unmeasured.length })}`
                      : ""}
                  </span>
                  <p>{b.en.description}</p>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <p className="meta">{tBest("methodNote")}</p>
    </div>
  );
}
