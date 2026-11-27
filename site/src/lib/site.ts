export const SITE = "https://gpuunlock.com";
export const SITE_NAME = "GPU Unlock";

/**
 * The companion install site. It owns the build, the boot order and the verification
 * steps; this site owns the accepted device IDs and the same-card measurements. Keeping
 * each half on one host is what stops the two pages from reading as the same article.
 */
export const INSTALL_SITE = "https://gpu-unlock.com";

/**
 * Friend links rendered in the shared footer. These are display-only outbound links, not
 * routes: each href is the final canonical URL (including the trailing slash the two
 * partner sites require), so they are kept as literals instead of going through absUrl or
 * localeUrl, and they never enter the sitemap or robots. SITE and INSTALL_SITE appear once
 * each — the list is deduplicated and its order is fixed for the footer test to pin.
 */
export interface FriendLink {
  label: string;
  href: string;
  group: "partner" | "own";
}

export const FRIEND_LINKS: readonly FriendLink[] = [
  { label: "xntou.cn", href: "https://www.xntou.cn/", group: "partner" },
  { label: "lawshen.cn", href: "https://www.lawshen.cn/", group: "partner" },
  { label: "gpuunlock.com", href: SITE, group: "own" },
  { label: "gpu-unlock.com", href: INSTALL_SITE, group: "own" },
  { label: "stratat.com", href: "https://www.stratat.com", group: "own" },
  { label: "cleanyourtv.cc", href: "https://www.cleanyourtv.cc", group: "own" },
  { label: "jevcode.ai", href: "https://www.jevcode.ai", group: "own" },
  { label: "androidadcleaner.com", href: "https://www.androidadcleaner.com", group: "own" },
] as const;

export const REPOS = {
  ampere: "https://github.com/Zagitta/gpu-unlock",
  ada: "https://github.com/JustAResearcher/gpu-unlock-ada",
  // The merged public repository: both upstream forks plus the site's own usage notes.
  usage: "https://github.com/miounet11/gpuunlock",
  // RTX 20 series: a separate module, not a build of the merged one.
  turing: "https://github.com/nlzy/turing-unlock",
} as const;

export function absUrl(path: string): string {
  return `${SITE}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Locale-prefixed absolute URL. Every locale is served with a prefix, including English. */
export function localeUrl(locale: string, path = ""): string {
  return absUrl(`/${locale}${path}`);
}

/**
 * Absolute URL on the companion install host. Install and FAQ were 301'd off this domain,
 * so an in-app `Link` to them costs a hop and, worse, drops the visitor on a different host
 * from inside a page that never mentions the jump. Linking absolutely makes the cross-host
 * move explicit in the markup instead of hiding it behind a redirect.
 */
export function installUrl(locale: string, path: "/install" | "/faq"): string {
  return `${INSTALL_SITE}/${locale}${path}`;
}
