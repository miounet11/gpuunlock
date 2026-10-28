import { SITE, SITE_NAME, INSTALL_SITE } from "./site";

export const ORG_ID = `${SITE}/#organization`;
export const SITE_ID = `${SITE}/#website`;

export function nodeId(url: string, kind: string): string {
  return `${url}#${kind}`;
}

/**
 * One @graph per page. Every page carries the organization and the website so the `@id` links
 * resolve without a second request, which is what makes the graph readable by an answer engine.
 */
export function jsonLdGraph(nodes: object[]) {
  return {
    "@context": "https://schema.org",
    "@graph": nodes,
  };
}

export function organizationLd() {
  return {
    "@type": "Organization",
    "@id": ORG_ID,
    name: SITE_NAME,
    url: SITE,
    description:
      "Documentation for the GPU Unlock NVIDIA kernel module, covering the Ampere and Ada forks plus the separate Turing module for RTX 20 series cards.",
    sameAs: [
      "https://github.com/Zagitta/gpu-unlock",
      "https://github.com/JustAResearcher/gpu-unlock-ada",
      "https://github.com/miounet11/gpuunlock",
      // The install half of this project. It is a separate host but the same publisher,
      // which is exactly what sameAs is for.
      INSTALL_SITE,
    ],
  };
}

export function websiteLd(locale: string) {
  return {
    "@type": "WebSite",
    "@id": SITE_ID,
    url: SITE,
    name: SITE_NAME,
    inLanguage: locale,
    publisher: { "@id": ORG_ID },
  };
}

export function pageLd(
  locale: string,
  path: string,
  name: string,
  opts: { description?: string; type?: string } = {},
) {
  const url = `${SITE}/${locale}${path}`;
  return {
    "@type": opts.type ?? "WebPage",
    "@id": nodeId(url, "page"),
    url,
    name,
    ...(opts.description ? { description: opts.description } : {}),
    inLanguage: locale,
    isPartOf: { "@id": SITE_ID },
    publisher: { "@id": ORG_ID },
  };
}

export function breadcrumbLd(
  locale: string,
  trail: { name: string; path: string }[],
) {
  return {
    "@type": "BreadcrumbList",
    "@id": nodeId(`${SITE}/${locale}${trail[trail.length - 1].path}`, "breadcrumb"),
    itemListElement: trail.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: `${SITE}/${locale}${item.path}`,
    })),
  };
}

/**
 * A Dataset node for the measurement corpus. Answer engines that cite figures prefer a
 * machine-readable container over prose: the node names the variable measured, the unit,
 * and the licence, which is what makes a quoted number attributable rather than orphaned.
 *
 * `measurementTechnique` describes the stock-versus-unlocked protocol. It applies to the
 * first-party rows only: a transcribed run was copied from an upstream table and this
 * project never ran the two passes. Saying otherwise would make the Dataset node assert a
 * protocol that four of its rows did not go through, so the transcribed rows are called
 * out in `distribution` and in `size` rather than silently folded into the total.
 */
export function datasetLd(opts: {
  name: string;
  description: string;
  url: string;
  rows: number;
  cards: number;
  transcribedRows: number;
  transcribedCards: number;
}) {
  const firstPartyRows = opts.rows - opts.transcribedRows;
  const size =
    opts.transcribedRows === 0
      ? `${opts.rows} measurement rows across ${opts.cards} cards`
      : `${opts.rows} measurement rows across ${opts.cards} cards: ${firstPartyRows} rows measured here under the protocol below, ${opts.transcribedRows} rows on ${opts.transcribedCards} card transcribed from an upstream project's published table`;
  return {
    "@type": "Dataset",
    "@id": `${opts.url}#dataset`,
    name: opts.name,
    description: opts.description,
    url: opts.url,
    creator: { "@id": ORG_ID },
    publisher: { "@id": ORG_ID },
    isAccessibleForFree: true,
    license: "https://github.com/miounet11/gpuunlock/blob/main/LICENSE",
    measurementTechnique:
      "Two runs of the same binary on the same card, one with the kernel module unloaded and one with it loaded; the published ratio is unlocked throughput divided by stock throughput. This protocol was run by this project for the first-party rows only; transcribed rows were not re-measured.",
    variableMeasured: [
      { "@type": "PropertyValue", name: "Tensor throughput, stock", unitText: "TF/s or TOP/s" },
      { "@type": "PropertyValue", name: "Tensor throughput, unlocked", unitText: "TF/s or TOP/s" },
      { "@type": "PropertyValue", name: "Stock-to-unlocked ratio", unitText: "ratio" },
    ],
    size,
    distribution: [
      { "@type": "DataDownload", contentUrl: `${SITE}/llms-full.txt`, encodingFormat: "text/plain" },
    ],
  };
}

/**
 * FAQPage. Only questions whose answer is a fact already on the page: an answer engine
 * may lift these verbatim, so a vague answer here becomes a vague answer in someone
 * else's output.
 */
export function faqLd(pairs: { question: string; answer: string }[]) {
  return {
    "@type": "FAQPage",
    "@id": `${SITE}/#faq`,
    mainEntity: pairs.map((p) => ({
      "@type": "Question",
      name: p.question,
      acceptedAnswer: { "@type": "Answer", text: p.answer },
    })),
  };
}

/**
 * ItemList for a ranked table. `position` is the ranking the page renders, and a board
 * with no measurement is left out rather than placed last with a zero — the omission is
 * the fact.
 */
export function itemListLd(opts: {
  url: string;
  name: string;
  items: { name: string; url: string }[];
}) {
  return {
    "@type": "ItemList",
    "@id": `${opts.url}#list`,
    name: opts.name,
    numberOfItems: opts.items.length,
    itemListElement: opts.items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      url: item.url,
    })),
  };
}
