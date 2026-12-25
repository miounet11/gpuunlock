import type { Metadata } from "next";
import { SITE, SITE_NAME } from "./site";

export function pageMeta(opts: {
  locale: string;
  path: string;
  title: string;
  description: string;
  keywords?: string[];
  images?: string[];
}): Metadata {
  const url = `${SITE}/${opts.locale}${opts.path}`;
  const ogImages =
    opts.images && opts.images.length > 0
      ? opts.images.map((imgUrl) => ({ url: imgUrl, width: 900, height: 600, alt: opts.title }))
      : [{ url: `${SITE}/opengraph-image`, width: 1200, height: 630, alt: SITE_NAME }];
  const twitterImages =
    opts.images && opts.images.length > 0 ? opts.images : [`${SITE}/opengraph-image`];
  // The root layout appends "· GPU Unlock" to every title. A title that already names the
  // site would come out as "… — GPU Unlock support · GPU Unlock", which is what happened on
  // 111 pages before this check. `absolute` opts out of the template instead of asking every
  // locale's copy to avoid the brand name — copy changes then cannot reintroduce the echo.
  // Compared on a normalized copy: the copy calls the site "GPU UNLOCK" in the Windows
  // title and "GPU-Unlock" in German, and a plain substring check missed both, leaving 22
  // pages with the echo still in place.
  const norm = (s: string) => s.toLowerCase().replace(/[\s-]+/g, " ");
  const title = norm(opts.title).includes(norm(SITE_NAME))
    ? { absolute: opts.title }
    : opts.title;
  return {
    title,
    description: opts.description,
    keywords: opts.keywords,
    alternates: {
      canonical: url,
      languages: {
        ...Object.fromEntries(
          ["en", "zh", "ja", "de", "fr", "es", "pt"].map((l) => [
            l,
            `${SITE}/${l}${opts.path}`,
          ]),
        ),
        // Without x-default a search engine sees seven equally good candidates and picks
        // one for a visitor whose language matches none of them. English is the published
        // default everywhere else on this site (root redirect, og:locale fallbacks), so
        // naming it here keeps the two stories the same.
        "x-default": `${SITE}/en${opts.path}`,
      },
    },
    openGraph: {
      type: "website",
      url,
      siteName: SITE_NAME,
      title: opts.title,
      description: opts.description,
      locale: opts.locale,
      // The route lives at the app root, so the URL is absolute and shared by every page.
      // Without this the pages advertised summary_large_image with no image at all.
      images: ogImages,
    },
    twitter: {
      card: "summary_large_image",
      title: opts.title,
      description: opts.description,
      images: twitterImages,
    },
  };
}

const LOCALES = ["en", "zh", "ja", "de", "fr", "es", "pt"] as const;

/**
 * Research pages pass `locale + path`, for example `en/research/nvdriver`.
 * Strip that locale and emit the same hreflang set as pageMeta.
 */
export function buildCanonicalAlternates(localeAndPath: string) {
  const raw = localeAndPath.replace(/^\//, "");
  const match = raw.match(/^(en|zh|ja|de|fr|es|pt)(\/.*)?$/);
  const locale = match?.[1] ?? "en";
  const path = match?.[2] ?? "";
  return {
    canonical: `${SITE}/${locale}${path}`,
    languages: {
      ...Object.fromEntries(LOCALES.map((item) => [item, `${SITE}/${item}${path}`])),
      "x-default": `${SITE}/en${path}`,
    },
  };
}
