import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { BUILDS } from "@/data/builds";
import { getDevice } from "@/data/devices";
import { breadcrumbLd, itemListLd, jsonLdGraph, pageLd } from "@/lib/jsonld";
import { MediaQuad, mediaQuadUrls } from "@/components/media-quad";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "builds" });
  return pageMeta({
    locale,
    path: "/builds",
    title: t("title"),
    description: t("intro"),
    keywords: t("metaKeywords").split("|").map((s) => s.trim()),
    images: mediaQuadUrls("builds"),
  });
}

function money(n: number): string {
  return `$${n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
}

const IMAGE_ALT: Record<string, string> = {
  "/images/clavue/clavue-imux.webp": "imageAltWorkstation",
  "/images/clavue/clavue-budget.webp": "imageAltBudget",
  "/images/clavue/clavue-imux-secondary.webp": "imageAltLlm",
  "/images/clavue/clavue-cooling.webp": "imageAltCooling",
};

export default async function BuildsIndex({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("builds");
  const url = `${SITE}/${locale}/builds`;
  const quadImages = mediaQuadUrls("builds");

  return (
    <div className="container page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            jsonLdGraph([
              {
                ...pageLd(locale, "/builds", t("title"), {
                  description: t("intro"),
                  type: "CollectionPage",
                }),
                image: quadImages,
              },
              breadcrumbLd(locale, [
                { name: "GPU Unlock", path: "" },
                { name: t("title"), path: "/builds" },
              ]),
              itemListLd({
                url,
                name: t("title"),
                items: BUILDS.map((b) => ({
                  name: t(`items.${b.slug}.title`),
                  url: `${url}/${b.slug}`,
                })),
              }),
            ]),
          ),
        }}
      />

      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">GPU Unlock</Link>
        <span className="sep">/</span>
        <span aria-current="page">{t("title")}</span>
      </nav>

      <header className="page-head">
        <h1>{t("title")}</h1>
        <p className="page-intro">{t("intro")}</p>
      </header>

      <MediaQuad topic="builds" locale={locale} />

      <ul className="usecase-list">
        {BUILDS.map((b) => {
          const altKey = b.image ? IMAGE_ALT[b.image] : undefined;
          return (
            <li key={b.slug}>
              <Link href={`/builds/${b.slug}`}>{t(`items.${b.slug}.title`)}</Link>
              <span className="badge">{t(`useCases.${b.useCase}`)}</span>
              <span className="meta">
                {t(`tiers.${b.tier}`)}
                {" · "}
                {money(b.priceRange.low)}–{money(b.priceRange.high)} {b.priceRange.currency}
              </span>
              <p>{t(`items.${b.slug}.summary`)}</p>
              <p className="meta">
                {b.gpuSlugs.map((slug, i) => {
                  const card = getDevice(slug);
                  return (
                    <span key={slug}>
                      {i > 0 ? " · " : null}
                      <Link href={`/gpus/${slug}`}>{card?.name ?? slug}</Link>
                    </span>
                  );
                })}
              </p>
              {b.image && altKey ? (
                <figure>
                  <img
                    src={b.image}
                    alt={t(altKey)}
                    loading="lazy"
                    width={1280}
                    height={720}
                  />
                  <figcaption className="meta">{t("imageCaption")}</figcaption>
                </figure>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
