import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getDevice } from "@/data/devices";
import { isTranscribed } from "@/data/intents";
import {
  PCI_INTENTS,
  getPciIntent,
  pciIdsOnChip,
  type PciIntent,
} from "@/data/intents";
import { breadcrumbLd, jsonLdGraph, pageLd, nodeId } from "@/lib/jsonld";
import { pageMeta } from "@/lib/seo";
import { SITE, installUrl } from "@/lib/site";

export function generateStaticParams() {
  return PCI_INTENTS.map((p) => ({ pciId: p.slug }));
}

/** Closed set, same reasoning as /gpus/[slug]: an unknown ID should 404 as a route miss,
 *  not render through the error boundary and come back as an empty shell. */
export const dynamicParams = false;

const moduleKey = (p: PciIntent) => (p.module === "turing" ? "moduleTuring" : "moduleBoth");

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; pciId: string }>;
}) {
  const { locale, pciId } = await params;
  const p = getPciIntent(pciId);
  if (!p) return {};
  const t = await getTranslations({ locale, namespace: "geo.id" });
  const card = p.deviceSlug ? getDevice(p.deviceSlug) : undefined;
  return pageMeta({
    locale,
    path: `/id/${p.slug}`,
    title: t("metaTitle", { id: p.pciId, chip: p.chip, module: p.module }),
    description: t("metaDescription", {
      id: p.pciId,
      chip: p.chip,
      status: t(`status.${p.status}`),
      cardLine: card ? t("cardKnown", { card: card.name }) : t("cardUnknown"),
    }),
    keywords: [p.pciId, p.pciId.replace(":", " "), p.chip, `${p.chip} unlock`, "gpu unlock linux"],
  });
}

export default async function PciIdPage({
  params,
}: {
  params: Promise<{ locale: string; pciId: string }>;
}) {
  const { locale, pciId } = await params;
  setRequestLocale(locale);
  const p = getPciIntent(pciId);
  if (!p) notFound();

  const t = await getTranslations("geo.id");
  const tDevice = await getTranslations("device");
  const tBest = await getTranslations("geo.best");
  const card = p.deviceSlug ? getDevice(p.deviceSlug) : undefined;
  const siblings = pciIdsOnChip(p.chip, p.slug);
  const url = `${SITE}/${locale}/id/${p.slug}`;
  const moduleName = tDevice(moduleKey(p));

  return (
    <div className="container page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            jsonLdGraph([
              pageLd(locale, `/id/${p.slug}`, t("title", { id: p.pciId }), {
                description: t("metaDescription", {
                  id: p.pciId,
                  chip: p.chip,
                  status: t(`status.${p.status}`),
                  cardLine: card ? t("cardKnown", { card: card.name }) : t("cardUnknown"),
                }),
                type: "TechArticle",
              }),
              {
                "@type": "DefinedTerm",
                "@id": nodeId(url, "term"),
                name: `PCI ID ${p.pciId}`,
                termCode: p.pciId,
                description: `${p.chip}, ${p.family} generation, ${moduleName}`,
                inDefinedTermSet: { "@id": `${SITE}/#pci-ids` },
              },
              breadcrumbLd(locale, [
                { name: "GPU Unlock", path: "" },
                { name: t("seeAll"), path: "/gpus" },
                { name: p.pciId, path: `/id/${p.slug}` },
              ]),
            ]),
          ),
        }}
      />

      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">GPU Unlock</Link>
        <span className="sep">/</span>
        <Link href="/gpus">{t("seeAll")}</Link>
        <span className="sep">/</span>
        <span>{p.pciId}</span>
      </nav>

      <header className="page-head">
        <h1>{t("title", { id: p.pciId })}</h1>
        <p className="page-intro">{t("intro", { chip: p.chip, family: p.family })}</p>
        <p className="meta">
          {t("moduleSentence", { module: moduleName })}{" "}
          <span className={`badge ${p.status}`}>{t(`status.${p.status}`)}</span>
        </p>
        <p className="meta">
          {card ? t("cardKnown", { card: card.name }) : t("cardUnknown")}
        </p>
        {/* The badge above reads `p.status`, which is "measured" for the 2080 Ti. That
            status is about the card having evidence, not about who ran the two passes; the
            rows themselves are a transcription. Without this line the ID page is the one
            place on the site that calls those numbers first-party. */}
        {card && isTranscribed(card.slug) && (
          <p className="meta">{tBest("provNote")}</p>
        )}
      </header>

      <section className="section">
        <h2>{t("factsTitle")}</h2>
        <table className="facts">
          <tbody>
              <tr>
                <th scope="row">{t("factChip")}</th>
                <td>{p.chip}</td>
              </tr>
              <tr>
                <th scope="row">{t("factVendor")}</th>
                <td>NVIDIA</td>
              </tr>
              <tr>
                <th scope="row">{t("factFamily")}</th>
                <td>{p.family}</td>
              </tr>
              <tr>
                <th scope="row">{t("factModule")}</th>
                <td>{moduleName}</td>
              </tr>
              <tr>
                <th scope="row">{t("factStatus")}</th>
                <td>
                  <span className={`badge ${p.status}`}>{t(`status.${p.status}`)}</span>
                </td>
              </tr>
              <tr>
                <th scope="row">{t("factCard")}</th>
                <td>
                  {card ? (
                    <Link href={`/gpus/${card.slug}`}>{card.name}</Link>
                  ) : (
                    <span className="meta">{t("metaNoCard")}</span>
                  )}
                </td>
              </tr>
            </tbody>
          </table>
      </section>

      {siblings.length > 0 && (
        <section className="section">
          <h2>{t("relatedTitle")}</h2>
          <ul className="link-list">
            {siblings.map((s) => (
              <li key={s.slug}>
                <Link href={`/id/${s.slug}`}>{s.pciId}</Link>
                <span className="meta"> · {t(`status.${s.status}`)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="section">
        <p className="meta">
          <Link href="/gpus">{t("seeAll")}</Link>
          {card && (
            <>
              {" · "}
              <Link href={`/gpus/${card.slug}`}>{t("seeCard")}</Link>
            </>
          )}
          {" · "}
          <a href={installUrl(locale, "/install")}>{tDevice("installLink")}</a>
        </p>
      </section>
    </div>
  );
}
