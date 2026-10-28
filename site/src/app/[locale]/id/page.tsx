import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PCI_INTENTS, isTranscribed } from "@/data/intents";
import { breadcrumbLd, itemListLd, jsonLdGraph, pageLd } from "@/lib/jsonld";
import { pageMeta } from "@/lib/seo";
import { SITE, installUrl } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "geo.ids" });
  return pageMeta({
    locale,
    path: "/id",
    title: t("metaTitle", { count: PCI_INTENTS.length }),
    description: t("metaDescription", { count: PCI_INTENTS.length }),
    keywords: [
      "nvidia pci id list",
      "10de device id unlock",
      "gpu unlock accepted ids",
      "RTX 4090 10de:2684",
      "RTX 3090 10de:2204",
    ],
  });
}

/**
 * The index exists because the 504 ID pages had no parent. A page reachable only from a
 * sitemap is discovered slowly and passes no internal signal; one hub that names every
 * child turns an orphan set into a section.
 *
 * Grouped by chip rather than alphabetically by ID: someone arriving from a `lspci` line
 * knows their chip far more often than they know a hex ID, and the chip is what decides
 * which module applies.
 */
export default async function IdIndex({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("geo.ids");
  const tBest = await getTranslations("geo.best");

  const byChip = new Map<string, typeof PCI_INTENTS>();
  for (const p of PCI_INTENTS) {
    const list = byChip.get(p.chip) ?? [];
    list.push(p);
    byChip.set(p.chip, list);
  }
  const chips = [...byChip.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const url = `${SITE}/${locale}/id`;

  return (
    <div className="container page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            jsonLdGraph([
              pageLd(locale, "/id", t("title"), { description: t("metaDescription", { count: PCI_INTENTS.length }) }),
              breadcrumbLd(locale, [
                { name: "GPU Unlock", path: "" },
                { name: t("title"), path: "/id" },
              ]),
              itemListLd({
                url,
                name: t("title"),
                items: chips.map(([chip, list]) => ({
                  name: `${chip} (${list.length})`,
                  url: `${url}#${chip.toLowerCase()}`,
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
        <p className="page-intro">{t("intro", { count: PCI_INTENTS.length })}</p>
        <div className="stat-row">
          <div className="stat">
            <span className="v">{PCI_INTENTS.length}</span>
            <span className="k">{t("statIds")}</span>
          </div>
          <div className="stat">
            <span className="v">{PCI_INTENTS.filter((p) => p.deviceSlug).length}</span>
            <span className="k">{t("statWithCard")}</span>
          </div>
          <div className="stat">
            <span className="v">{chips.length}</span>
            <span className="k">{t("statChips")}</span>
          </div>
        </div>
      </header>

      {chips.map(([chip, list]) => (
        <section className="section" key={chip} id={chip.toLowerCase()}>
          <h2>
            {chip} <span className="meta">{list.length}</span>
          </h2>
          <ul className="id-grid">
            {list.map((p) => (
              <li key={p.slug}>
                <Link href={`/id/${p.slug}`}>{p.pciId}</Link>
                <span className={`badge ${p.status}`}>{t(`status.${p.status}`)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {/* One ID below carries the "measured" badge while its rows are a transcription. The
          detail page says so; the index repeats the badge for every ID, so it has to say so
          too, or the grid is the last surface that presents those numbers as first-party. */}
      {PCI_INTENTS.some((p) => isTranscribed(p.deviceSlug ?? "")) && (
        <p className="meta">{tBest("provNote")}</p>
      )}

      <p className="meta">
        <a href={installUrl(locale, "/install")} rel="noopener noreferrer">
          {t("installLink")}
        </a>{" "}
        · <Link href="/gpus">{t("backLink")}</Link>
      </p>
    </div>
  );
}
