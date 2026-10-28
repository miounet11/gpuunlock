import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import {
  BEST_FOR,
  bestRows,
  getBestFor,
  unmeasuredBoards,
  type BestFor,
} from "@/data/intents";
import { breadcrumbLd, jsonLdGraph, pageLd } from "@/lib/jsonld";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";

export function generateStaticParams() {
  return BEST_FOR.map((b) => ({ useCase: b.slug }));
}

export const dynamicParams = false;

/** Use-case pages carry the same intent as "best X for Y" queries. The intro is a literal
 *  per use case because the claim has to be checkable, not templated into vagueness. */
const BEST_META: Record<string, { intro: string; title: string; description: string }> = {
  "llm-fp16-inference": {
    title: "Best NVIDIA card for FP16 LLM inference with GPU Unlock",
    intro:
      "FP16 with an FP32 accumulator is the one path the unlock actually doubles. This is every board on the site that has a same-card figure, ranked by that figure. One of the three is a transcription of the upstream project's table rather than a run here, and the table says which.",
    description:
      "Which NVIDIA boards double FP16-with-FP32-accumulator tensor throughput under GPU Unlock, ranked by same-card stock-versus-unlocked figures, with transcribed rows marked.",
  },
  "fp8-inference": {
    title: "Best NVIDIA card for FP8 inference with GPU Unlock",
    intro:
      "FP8 on Ada is not rate-limited by the unlock, so the measured rows stay at 1.00×. The page says that plainly instead of ranking cards on a gain that does not exist.",
    description:
      "FP8 tensor throughput under GPU Unlock: which boards were measured, and why the unlock leaves the FP8 path where it was.",
  },
  "int8-quantized": {
    title: "Best NVIDIA card for INT8 quantized inference with GPU Unlock",
    intro:
      "INT8 and INT4 tensor paths were never rate-limited, so an unlock does not move them. This page exists to stop the FP16 result from being read across to INT8.",
    description:
      "INT8 and INT4 tensor throughput under GPU Unlock: measured rows, and why quantized paths do not gain from the unlock.",
  },
  "rtx-20-series": {
    title: "RTX 20 series and GPU Unlock: every Turing board listed",
    intro:
      "Turing is a separate module, not a build of the merged one. These are the boards it accepts, with the measurement status of each.",
    description:
      "The RTX 20 series (TU102, TU104, TU106) boards accepted by the Turing unlock module, with per-board measurement status.",
  },
  "ampere-boards": {
    title: "Ampere and GPU Unlock: every GA10x board listed",
    intro:
      "Every Ampere board this site describes, with the module that accepts it. None of them has a same-card measurement published here, and the page does not invent one.",
    description:
      "The Ampere boards (GA102, GA103, GA104, GA106) accepted by GPU Unlock, with per-board status and the absence of same-card measurements stated plainly.",
  },
  "ada-boards": {
    title: "Ada and GPU Unlock: every AD10x board listed",
    intro:
      "Both Ada boards on this site are measured on the same card, which makes this the one generation where the numbers are not inferred from a sibling.",
    description:
      "The Ada boards (AD102, AD103) accepted by GPU Unlock, both with published same-card stock-versus-unlocked measurements.",
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; useCase: string }>;
}) {
  const { locale, useCase } = await params;
  const b = getBestFor(useCase);
  const copy = BEST_META[useCase];
  if (!b || !copy) return {};
  const t = await getTranslations({ locale, namespace: "geo.best" });
  return pageMeta({
    locale,
    path: `/best/${b.slug}`,
    title: copy.title,
    description: copy.description,
    keywords: [copy.title, b.slug.replace(/-/g, " "), "gpu unlock", "nvidia tensor throughput"],
  });
}

export default async function BestForPage({
  params,
}: {
  params: Promise<{ locale: string; useCase: string }>;
}) {
  const { locale, useCase } = await params;
  setRequestLocale(locale);
  const b = getBestFor(useCase);
  const copy = BEST_META[useCase];
  if (!b || !copy) notFound();

  const t = await getTranslations("geo.best");
  const tStatus = await getTranslations("gpus");
  const tGeoCompare = await getTranslations("geo.compare");

  const rows = bestRows(b);
  const rest = unmeasuredBoards(b);
  const path = `/best/${b.slug}`;
  const url = `${SITE}/${locale}${path}`;

  return (
    <div className="container page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            jsonLdGraph([
              pageLd(locale, path, copy.title, { description: copy.description, type: "CollectionPage" }),
              {
                "@type": "ItemList",
                "@id": `${url}#ranking`,
                name: copy.title,
                numberOfItems: rows.length,
                itemListOrder: "https://schema.org/ItemListOrderDescending",
                itemListElement: rows.map((r, i) => ({
                  "@type": "ListItem",
                  position: i + 1,
                  name: r.device.name,
                  url: `${SITE}/${locale}/gpus/${r.device.slug}`,
                })),
              },
              breadcrumbLd(locale, [
                { name: "GPU Unlock", path: "" },
                { name: tStatus("title"), path: "/gpus" },
                { name: copy.title, path },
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
        <span>{copy.title}</span>
      </nav>

      <header className="page-head">
        <h1>{copy.title}</h1>
        <p className="page-intro">{copy.intro}</p>
      </header>

      <section className="section">
        <h2>{t("tableTitle")}</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t("colCard")}</th>
                <th>{t("colChip")}</th>
                <th className="num">{t("colGain")}</th>
                <th>{t("colModes")}</th>
                <th>{t("colStatus")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.device.slug}>
                  <td>
                    <Link href={`/gpus/${r.device.slug}`}>{r.device.name}</Link>
                  </td>
                  <td>{r.device.chip}</td>
                  <td className="num">{`${r.peak.toFixed(2)}×`}</td>
                  <td>
                    {r.moved.length > 0 ? r.moved.join(", ") : <span className="meta">—</span>}
                  </td>
                  <td>
                    <span className={`badge ${r.device.status}`}>
                      {tStatus(`status.${r.device.status}`)}
                    </span>
                    {r.transcribed && (
                      <>
                        {" "}
                        <span className="badge source">{t("provTranscribed")}</span>
                      </>
                    )}
                  </td>
                </tr>
              ))}
              {rest.map((d) => (
                <tr key={d.slug}>
                  <td>
                    <Link href={`/gpus/${d.slug}`}>{d.name}</Link>
                  </td>
                  <td>{d.chip}</td>
                  <td className="num">
                    <span className="meta">{t("notPublished")}</span>
                  </td>
                  <td>
                    <span className="meta">—</span>
                  </td>
                  <td>
                    <span className={`badge ${d.status}`}>{tStatus(`status.${d.status}`)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="meta">{t("methodNote")}</p>
        {rows.some((r) => r.transcribed) && (
          <p className="meta">{t("provNote")}</p>
        )}
      </section>

      <section className="section">
        <h2>{t("relatedTitle")}</h2>
        <ul className="link-list">
          {BEST_FOR.filter((o) => o.slug !== b.slug).map((o) => (
            <li key={o.slug}>
              <Link href={`/best/${o.slug}`}>{BEST_META[o.slug].title}</Link>
            </li>
          ))}
        </ul>
      </section>

      <p className="meta">
        {tGeoCompare("methodNote")} <Link href="/how-we-measure">{t("methodNote")}</Link>
      </p>
    </div>
  );
}
