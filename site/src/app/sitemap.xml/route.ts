import { SITE } from "@/lib/site";

/**
 * `/sitemap.xml` is the URL `robots.txt` and every external reference point at, so it has
 * to exist even though the URLs themselves live in shards. `generateSitemaps` only emits
 * `/sitemap/<id>.xml`, which left the advertised index a 404 — the sharding refactor
 * silently broke submission for every crawler that follows the robots entry.
 *
 * The shard list is duplicated from `sitemap.ts` deliberately: importing it would pull the
 * whole data graph (and its git calls) into a route that needs nothing but eight names.
 * `geo-audit` is what keeps the two lists from drifting.
 */
const SHARDS = ["core", "cards", "modes", "ids", "compare", "best", "builds", "tools"] as const;

export const dynamic = "force-static";

export function GET() {
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${SHARDS.map((id) => `  <sitemap><loc>${SITE}/sitemap/${id}.xml</loc></sitemap>`).join("\n")}
</sitemapindex>
`;

  return new Response(body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
