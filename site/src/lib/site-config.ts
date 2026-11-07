import { DOWNLOAD_CATEGORY_ID } from "@/data/categories";
import { DOWNLOADS } from "@/data/downloads";

/**
 * Fleet-wide download entry. `enabledForAllSites` is a single switch, not a
 * per-host map, so a new host cannot accidentally be omitted from the hub.
 */
export const downloadEntry = {
  id: DOWNLOAD_CATEGORY_ID,
  href: "/downloads",
  enabledForAllSites: true,
} as const;

/** The three products the hub pushes first, in display order. */
export const featuredSoftwareIds = (DOWNLOADS as readonly { id: string; recommended: boolean; rank: number }[])
  .filter((s) => s.recommended)
  .sort((a, b) => a.rank - b.rank)
  .map((s) => s.id);

export function downloadEntryForSite(_siteId?: string) {
  return downloadEntry;
}
