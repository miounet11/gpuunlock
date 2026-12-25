import { setRequestLocale } from "next-intl/server";
import { Header } from "@/components/header";
import { AI_GAME_PLATFORMS, VRAM_BENCHMARKS, getAiGamesCopy } from "@/data/ai-games";
import { breadcrumbLd, jsonLdGraph, pageLd } from "@/lib/jsonld";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const copy = getAiGamesCopy(locale);
  const absImages = copy.images.map((img) => `${SITE}${img.src}`);
  return pageMeta({
    locale,
    path: "/ai-games",
    title: copy.title,
    description: copy.description,
    images: absImages,
  });
}

export default async function AiGamesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const copy = getAiGamesCopy(locale);
  const absImages = copy.images.map((img) => `${SITE}${img.src}`);

  const ld = jsonLdGraph([
    {
      ...pageLd(locale, "/ai-games", copy.title, {
        description: copy.description,
        type: "CollectionPage",
      }),
      image: absImages,
    },
    breadcrumbLd(locale, [
      { name: "GPU Unlock", path: "" },
      { name: copy.navLabel, path: "/ai-games" },
    ]),
    {
      "@type": "TechArticle",
      "@id": `${SITE}/${locale}/ai-games#article`,
      headline: copy.title,
      description: copy.description,
      inLanguage: locale,
      image: absImages,
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE}/${locale}/ai-games#faq`,
      mainEntity: copy.faqs.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ]);

  return (
    <div className="container page">
      <link rel="image_src" href={absImages[0]} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }}
      />
      <Header label={copy.navLabel} />

      <section className="section">
        <h1>{copy.title}</h1>
        <p className="lead">{copy.lead}</p>
      </section>

      <section className="section" aria-label={copy.navLabel}>
        <div className="media-quad-grid">
          {copy.images.map((img, idx) => (
            <figure className="media-quad-fig" key={img.src}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.src}
                alt={img.alt}
                width={900}
                height={600}
                loading={idx === 0 ? "eager" : "lazy"}
                decoding="async"
              />
              <figcaption className="meta">{img.caption}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="section">
        <h2>{copy.vramHeading}</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>GPU</th>
                <th>VRAM</th>
                <th>Local Vibe Coding</th>
                <th>Sprite / Art Gen</th>
                <th>3D Mesh / PBR</th>
                <th>World Model</th>
              </tr>
            </thead>
            <tbody>
              {VRAM_BENCHMARKS.map((row) => (
                <tr key={row.gpu}>
                  <td><strong>{row.gpu}</strong></td>
                  <td>{row.vram}</td>
                  <td>{row.vibeCoding}</td>
                  <td>{row.spriteGen}</td>
                  <td>{row.mesh3d}</td>
                  <td>{row.worldModel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="section">
        <h2>{copy.platformsHeading}</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Platform</th>
                <th>Region</th>
                <th>Vendor</th>
                <th>Runtime</th>
                <th>VRAM</th>
                <th>Local GPU Workflow</th>
              </tr>
            </thead>
            <tbody>
              {AI_GAME_PLATFORMS.map((p) => (
                <tr key={p.slug}>
                  <td><strong>{p.name}</strong></td>
                  <td>{p.region}</td>
                  <td>{p.vendor}</td>
                  <td>{p.runtime}</td>
                  <td>{p.vramTier}</td>
                  <td>{p.localAssist}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="section">
        <h2>{copy.faqHeading}</h2>
        {copy.faqs.map((item) => (
          <details key={item.q} open>
            <summary><strong>{item.q}</strong></summary>
            <p>{item.a}</p>
          </details>
        ))}
      </section>
    </div>
  );
}
