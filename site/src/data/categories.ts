/**
 * The download hub is one shared category for the whole fleet. Adding a host
 * must never fork this list, so the scope is part of the data rather than a
 * per-site lookup table.
 */
export type DownloadCategory = {
  id: string;
  title: string;
  description: string;
  image: string;
  scope: "all-sites";
  href: string;
};

export const DOWNLOAD_CATEGORY_ID = "ai-software-downloads";

// Kept as strict JSON syntax (double quotes, no trailing commas) so the
// public/data/categories.json mirror can be compared byte-for-value in tests.
export const CATEGORIES: DownloadCategory[] = [
  {
    "id": "ai-software-downloads",
    "title": "AI 软件下载",
    "description": "头部 AI 软件的官方、镜像与源码下载地址，主推 imux、clavue、clavuebot。",
    "image": "/images/downloads/ai-software.webp",
    "scope": "all-sites",
    "href": "/downloads"
  }
];
