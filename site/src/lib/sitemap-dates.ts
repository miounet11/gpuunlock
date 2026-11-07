/**
 * `lastmod` inputs for the sitemap, kept free of Next and of `@/` aliases so a plain
 * `node --test` can exercise the behaviour rather than matching source text.
 *
 * The build runs on a host that has no `.git` (deploy.sh syncs with `--exclude '.git'`),
 * so the dates travel as `.git-dates.json`, exported by scripts/export-git-dates.mjs.
 */

export type DateManifest = Record<string, string>;

export const MESSAGES_BASE = "messages/en.json";

/**
 * next-intl prefers the locale's own catalog and falls back to en for keys it has not
 * translated. Registering only en meant a commit touching zh.json alone left every Chinese
 * page's lastmod where it was.
 */
export function messagesFor(locale: string): string[] {
  return locale === "en" ? [MESSAGES_BASE] : [`messages/${locale}.json`, MESSAGES_BASE];
}

/**
 * A page is as current as its most recently changed input. Returns null when the manifest
 * is absent or names none of these paths, so the caller can fall back to git.
 */
export function newestFromManifest(
  paths: string[],
  manifest: DateManifest | null,
): Date | null {
  if (!manifest) return null;
  let newest = 0;
  for (const path of paths) {
    const iso = manifest[path];
    if (!iso) continue;
    const at = Date.parse(iso);
    // A malformed date must not silently win by being NaN-comparable.
    if (Number.isFinite(at) && at > newest) newest = at;
  }
  return newest === 0 ? null : new Date(newest);
}
