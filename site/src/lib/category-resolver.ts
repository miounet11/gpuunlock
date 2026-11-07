import { CATEGORIES, DOWNLOAD_CATEGORY_ID, type DownloadCategory } from "@/data/categories";
import { DOWNLOADS, type Software } from "@/data/downloads";

/**
 * All sites in the fleet share one download taxonomy. A host identifier is
 * accepted for callers that already have one, but it deliberately never filters
 * the list: a per-site fork is exactly the drift this module exists to prevent.
 */
export function resolveCategories(_siteId?: string): DownloadCategory[] {
  return [...CATEGORIES];
}

export function isSharedCategory(categoryId: string): boolean {
  return CATEGORIES.some((c) => c.id === categoryId && c.scope === "all-sites");
}

export function getDownloadCategory(): DownloadCategory {
  const category = CATEGORIES.find((c) => c.id === DOWNLOAD_CATEGORY_ID);
  if (!category) throw new Error(`missing download category ${DOWNLOAD_CATEGORY_ID}`);
  return category;
}

/** Ranked, never site-dependent. The recommended trio always comes first. */
export function softwareByCategory(categoryId: string): Software[] {
  const items = (DOWNLOADS as unknown as Software[]).filter(
    (s) => s.categoryId === categoryId,
  );
  return [...items].sort(
    (a, b) => Number(b.recommended) - Number(a.recommended) || a.rank - b.rank,
  );
}
