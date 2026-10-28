import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

/**
 * Every rule here is an explicit allow, not an omission. A crawler that finds no rule for
 * itself falls back to `*`, and this site wants the answer engines to read the whole
 * corpus: the pages are short, factual, and cite a file in the repository. Naming each
 * agent documents that intent so a later change to the catch-all cannot quietly cut them
 * off, and so the list itself is legible to anyone auditing the site.
 *
 * The `*` rule stays first because Next emits the array in order and a crawler reads the
 * first matching group.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/" },
      { userAgent: "GPTBot", allow: "/" },
      { userAgent: "OAI-SearchBot", allow: "/" },
      { userAgent: "ChatGPT-User", allow: "/" },
      { userAgent: "ClaudeBot", allow: "/" },
      { userAgent: "anthropic-ai", allow: "/" },
      { userAgent: "Claude-Web", allow: "/" },
      { userAgent: "PerplexityBot", allow: "/" },
      { userAgent: "Perplexity-User", allow: "/" },
      { userAgent: "Google-Extended", allow: "/" },
      { userAgent: "Applebot-Extended", allow: "/" },
      { userAgent: "CCBot", allow: "/" },
      { userAgent: "Bytespider", allow: "/" },
      { userAgent: "Amazonbot", allow: "/" },
      { userAgent: "meta-externalagent", allow: "/" },
      { userAgent: "YouBot", allow: "/" },
      { userAgent: "cohere-ai", allow: "/" },
      { userAgent: "Diffbot", allow: "/" },
      { userAgent: "AI2Bot", allow: "/" },
      { userAgent: "Timpibot", allow: "/" },
    ],
    // Sharded sitemaps are announced through the sitemap index Next generates for
    // `generateSitemaps`, so this stays the single entry point.
    sitemap: `${SITE}/sitemap.xml`,
    // No `host`. It was emitted as `Host: https://gpuunlock.com` — the directive takes a
    // bare hostname, not a URL, so even the one crawler that once read it would have
    // rejected the value. Yandex retired `Host` in favour of the search console, and no
    // other crawler consumes it, so the line could only ever be wrong.
  };
}
