import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { DEVICES, acceptedCount } from "@/data/devices";
import { BENCH_RUNS } from "@/data/benchmarks";
import { isTranscribed } from "@/data/intents";
import { GainChart } from "@/components/gain-chart";
import { CategoryGrid } from "@/components/category-grid";
import { ClavueRecommend } from "@/components/clavue-recommend";
import { PartnerPromo } from "@/components/partner-promo";
import { Header } from "@/components/header";
import { MediaQuad, mediaQuadUrls } from "@/components/media-quad";
import { jsonLdGraph, organizationLd, pageLd, websiteLd } from "@/lib/jsonld";
import { pageMeta } from "@/lib/seo";
import { REPOS, SITE , INSTALL_SITE } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "home" });
  return pageMeta({
    locale,
    path: "",
    title: t("title"),
    description: t("description"),
    keywords: [
      "gpu unlock", "nvidia gpu unlock", "SM speed select override", "RTX 4090 unlock",
      "RTX 3090 unlock", "gpu_unlock kernel module", "ampere unlock", "ada unlock",
    ],
    images: mediaQuadUrls("home"),
  });
}

/**
 * The headline rows: the paths where the override moved the rate by more than 10%.
 * Derived from BENCH_RUNS rather than written out, so the chart cannot drift from the
 * benchmarks page it links to.
 */
const HEADLINE_GAINS = BENCH_RUNS.flatMap((run) =>
  run.rows
    .filter((r) => r.ratio > 1.1)
    .map((r) => ({
      label: r.mode,
      sub: `${r.card} · ${r.unit}`,
      ratio: r.ratio,
      transcribed: run.transcribed,
    })),
);

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const nav = await getTranslations("nav");
  const d = await getTranslations("downloads");
  const measured = DEVICES.filter((d) => d.status === "measured");
  const reported = DEVICES.filter((d) => d.status === "reported");

  return (
    <div className="container page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            jsonLdGraph([
              organizationLd(),
              websiteLd(locale),
              pageLd(locale, "", t("title"), { description: t("description") }),
              {
                "@type": "TechArticle",
                "@id": `${SITE}/${locale}#article`,
                headline: t("h1"),
                description: t("description"),
                inLanguage: locale,
                image: mediaQuadUrls("home"),
                about: ["NVIDIA GPU", "kernel module", "SM speed select override"],
              },
            ]),
          ),
        }}
      />

      <header className="hero">
        <h1>{t("h1")}</h1>
        <p className="lead">{t("lead")}</p>
        <div className="hero-actions">
          <Link className="btn btn-primary" href="/gpus">
            {t("startStep1")}
          </Link>
          <Link className="btn" href="/benchmarks">
            {t("startStep2")}
          </Link>
        </div>
      </header>

      <div className="grid" style={{ marginTop: "2rem" }}>
        <div className="card">
          <div className="stat">
            <span className="v">{acceptedCount()}</span>
            <span className="k">{t("statIds")}</span>
          </div>
          <p className="meta">{t("statIdsNote")}</p>
        </div>
        <div className="card">
          <div className="stat">
            <span className="v">{measured.length}</span>
            <span className="k">{t("statMeasured")}</span>
          </div>
          <p className="meta">{t("statMeasuredNote")}</p>
        </div>
        <div className="card">
          <div className="stat">
            <span className="v">2×</span>
            <span className="k">{t("statGain")}</span>
          </div>
          <p className="meta">{t("statGainNote")}</p>
        </div>
      </div>

      <section className="section">
      <h2>{t("whatTitle")}</h2>
      <p>{t("whatBody")}</p>
      <div className="callout">
        <p>
          <strong>{t("whatWarnTitle")}</strong>
        </p>
        <p>{t("whatWarnBody")}</p>
      </div>
      </section>

      <section className="section">
      <h2>{t("chartTitle")}</h2>
      <p>{t("benchBody")}</p>
      {/* Only the paths the override actually moves. A 1.00× row rendered as a full bar
          would read as a gain, so the flat rows stay on the benchmarks page. */}
      <GainChart
        data={HEADLINE_GAINS}
        labels={{
          stock: t("chartStock"),
          peak: t("chartPeak"),
          caption: t("chartCaption"),
          transcribed: t("chartTranscribed"),
        }}
      />
      <p className="meta">
        <Link href="/benchmarks">{t("seeAllBench")}</Link>
      </p>
      </section>

      <section className="section">
      <h2>{t("cardsTitle")}</h2>
      <p>{t("cardsBody")}</p>
      <h3>{t("pickTitle")}</h3>
      <ul>
        <li>
          <Link href="/best/llm-fp16-inference">{t("pickLlm")}</Link>
        </li>
        <li>
          <Link href="/best/fp8-inference">{t("pickFp8")}</Link>
        </li>
        <li>
          <Link href="/best/int8-quantized">{t("pickInt8")}</Link>
        </li>
      </ul>
      <ul className="gpu-list">
        {measured.map((d) => (
          <li key={d.slug}>
            <Link className="name" href={`/gpus/${d.slug}`}>
              {d.name}
            </Link>
            <span className="pid">{d.pciId}</span>
            <span className="badge measured">{d.chip}</span>
            {d.gainMin ? (
              <span className="meta">
                +{d.gainMin}
                {d.gainMax && d.gainMax !== d.gainMin ? `–${d.gainMax}` : ""}%
                {/* This group is "cards with a same-card figure", and the chart above each
                    such bar already carries the qualifier. The list repeats the same numbers
                    without it, which made the chart and the list disagree. */}
                {isTranscribed(d.slug) && ` · ${t("chartTranscribed")}`}
              </span>
            ) : null}
          </li>
        ))}
        {reported.slice(0, 5).map((d) => (
          <li key={d.slug}>
            <Link className="name" href={`/gpus/${d.slug}`}>
              {d.name}
            </Link>
            <span className="pid">{d.pciId}</span>
            <span className="badge reported">{d.chip}</span>
          </li>
        ))}
      </ul>
      <p className="meta">
        <Link href="/gpus">{t("cardCount", { count: DEVICES.length })}</Link>
      </p>
      </section>

      <section className="section">
      <h2>{t("startTitle")}</h2>
      <ol>
        <li>
          <Link href="/gpus">{t("startStep1")}</Link>
        </li>
        <li>
          <Link href="/benchmarks">{t("startStep2")}</Link>
        </li>
        <li>
          <a href={`${INSTALL_SITE}/${locale}/install`} rel="noopener noreferrer">
            {t("startStep3")}
          </a>
        </li>
      </ol>
      </section>

      <section className="section">
      <h2>{t("upstreamTitle")}</h2>
      <p>{t("upstreamBody")}</p>
      <ul>
        <li>
          <a href={REPOS.ampere} rel="noopener noreferrer">
            Zagitta/gpu-unlock
          </a>{" "}
          — {t("upstreamAmpere")}
        </li>
        <li>
          <a href={REPOS.ada} rel="noopener noreferrer">
            JustAResearcher/gpu-unlock-ada
          </a>{" "}
          — {t("upstreamAda")}
        </li>
        <li>
          <a href={REPOS.usage} rel="noopener noreferrer">
            miounet11/gpuunlock
          </a>{" "}
          — {t("upstreamUsage")}
        </li>
        <li>
          <a href={REPOS.turing} rel="noopener noreferrer">
            nlzy/turing-unlock
          </a>{" "}
          — {t("upstreamTuring")}
        </li>
      </ul>
      </section>

      {/* Sponsor admission: Clavue imux / clavuebot 推荐 + Algorithm/ZippDesk 外援激活 */}
      <PartnerPromo />

      {/* 独立推荐卡片：Clavue imux / clavuebot */}
      <ClavueRecommend />

      {/* Fleet-wide download hub: the shared category and the recommended trio
          are visible from the home page of every locale. */}
      <section className="section" id="ai-software-downloads">
        <Header label={nav("downloads")} />
        <h2>{d("title")}</h2>
        <p>{d("body")}</p>
        <CategoryGrid label={d("categoriesLabel")} />
        <p className="hero-actions">
          <Link className="btn" href="/downloads">
            {d("softwareTitle")}
          </Link>
        </p>
      </section>

      <MediaQuad topic="home" locale={locale} />
    </div>
  );
}
