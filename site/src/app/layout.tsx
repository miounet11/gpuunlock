import type { Metadata } from "next";
import { SITE, SITE_NAME, FRIEND_LINKS } from "@/lib/site";
import "./globals.css";

/**
 * The curated link list, rendered inside the locale layout's footer. It lives in the root
 * layout so every locale shares one definition; the hrefs come straight from FRIEND_LINKS,
 * already canonical, so no absUrl/localeUrl prefixing can change them.
 */
export function FriendLinks() {
  return (
    <div className="friend-links">
      <h3>友情链接</h3>
      <ul>
        {FRIEND_LINKS.map((link) => (
          <li key={link.href}>
            <a href={link.href} target="_blank" rel="noopener" data-group={link.group}>
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: {
    default: `${SITE_NAME} — NVIDIA SM speed-select override documentation`,
    template: `%s · ${SITE_NAME}`,
  },
  description:
    "Which NVIDIA cards the GPU Unlock kernel module supports, what the same-card benchmarks actually measured, and how to install it on Ampere, Ada and Turing.",
  // No `robots` here on purpose. Next already emits `noindex` for the 404 boundary, and an
  // explicit `index, follow` on this layout landed next to it — every 404 carried both
  // tags, contradicting itself. Absence of the tag means indexable, which is what every
  // real page wants, so the declaration was doing nothing except fighting the 404.
  // Browsers and iOS ask for these two paths unconditionally; the crawl log showed
  // /favicon.ico 141 times and /apple-touch-icon.png 68 times over 14 days, all 404.
  // Served as /icon.ico rather than /favicon.ico on purpose: Cloudflare had cached a 404
  // for /favicon.ico with `s-maxage=31536000`, and purging it needs an API token this
  // machine does not have. A new path gets a new cache key, so the stale entry is moot.
  icons: {
    icon: [
      { url: "/icon.ico", sizes: "any" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return children;
}
