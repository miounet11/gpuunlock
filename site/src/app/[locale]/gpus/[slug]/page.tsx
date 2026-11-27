import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { DEVICES, getDevice } from "@/data/devices";
import { BENCH_RUNS, splitByHarness } from "@/data/benchmarks";
import { MODE_GROUPS, groupForRow } from "@/data/modes";
import { familyCoverage, familyOf, referenceCardFor } from "@/data/families";
import { comparisonsFor, pciIdsOnChip, pciSlug } from "@/data/intents";
import { SPEC_BY_SLUG } from "@/data/specs";
import { breadcrumbLd, jsonLdGraph, nodeId, pageLd } from "@/lib/jsonld";
import { pageMeta } from "@/lib/seo";
import { SITE, installUrl } from "@/lib/site";

export function generateStaticParams() {
  return DEVICES.map((d) => ({ slug: d.slug }));
}

/**
 * Cards are a closed set: generateStaticParams lists every one, and there is nothing to
 * derive on demand.
 *
 * Leaving this at the default (true) made an unknown slug render through notFound() at
 * render time, and that path answered with an empty `__next_error__` shell: status 404, no
 * text, no header, no way back. A path that matches no route at all (/en/nope) renders the
 * root 404 properly, so the fix is to route unknown slugs the same way instead of trying to
 * make the error-boundary path draw a document.
 */
export const dynamicParams = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const d = getDevice(slug);
  if (!d) return {};
  const t = await getTranslations({ locale, namespace: "device" });
  return pageMeta({
    locale,
    path: `/gpus/${d.slug}`,
    title: t("metaTitle", { name: d.name, id: d.pciId }),
    description: t("metaDescription", { name: d.name, chip: d.chip, id: d.pciId, status: d.status }),
    keywords: [d.name, d.pciId, `${d.chip} unlock`, "gpu unlock"],
  });
}

export default async function DevicePage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const d = getDevice(slug);
  if (!d) notFound();
  const t = await getTranslations("device");
  const tModes = await getTranslations("bench.modes");
  const tStatus = await getTranslations("gpus");
  const tGeoId = await getTranslations("geo.id");
  const tGeoCmp = await getTranslations("geo.compare");
  const tSpecs = await getTranslations("specs");
  const run = BENCH_RUNS.find((r) => r.cardSlug === d.slug);
  const url = `${SITE}/${locale}/gpus/${d.slug}`;

  // Neighbouring long-tail pages. Siblings are capped so a chip that accepts two dozen
  // IDs does not turn the card page into a link farm; the full set lives on /id.
  const siblingIds = pciIdsOnChip(d.chip, pciSlug(d.pciId)).slice(0, 6);
  const siblingComparisons = comparisonsFor(d.slug, 6);

  // The standard loop and the CUTLASS profile are shown as separate tables.
  const byHarness = splitByHarness(run?.rows ?? []);

  // Within the loop table, rows are grouped by what they exercise. The group decides
  // whether the unlock could move the number at all, which is the question a reader
  // arrives with after seeing two rows change and four stay flat.
  const mmaGroups = MODE_GROUPS.map((group) => ({
    group,
    rows: byHarness.mma.filter(
      (r) => groupForRow(r.cardSlug, r.mode, r.iters) === group.id,
    ),
  })).filter((g) => g.rows.length > 0);

  // What a reader can actually stand this card next to. A generation with no measured
  // board says so instead of borrowing a number from a different chip.
  const family = familyOf(d.chip);
  const referenceSlug = family ? referenceCardFor(family) : null;
  const reference = referenceSlug && referenceSlug !== d.slug ? getDevice(referenceSlug) : null;
  const coverage = family ? familyCoverage(DEVICES, family) : null;

  return (
    <div className="container page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            jsonLdGraph([
              pageLd(locale, `/gpus/${d.slug}`, `${d.name} (${d.pciId})`, {
                description: d.notes,
                type: "TechArticle",
              }),
              breadcrumbLd(locale, [
                { name: "GPU Unlock", path: "" },
                { name: tStatus("title"), path: "/gpus" },
                { name: d.name, path: `/gpus/${d.slug}` },
              ]),
              {
                "@type": "Product",
                "@id": nodeId(url, "product"),
                name: d.name,
                brand: { "@type": "Brand", name: "NVIDIA" },
                category: "Graphics card",
                description: d.notes,
                additionalProperty: [
                  { "@type": "PropertyValue", name: "PCI ID", value: d.pciId },
                  { "@type": "PropertyValue", name: "Chip", value: d.chip },
                  { "@type": "PropertyValue", name: "Unlock status", value: d.status },
                  // The configuration travels with the product node because a ratio with no
                  // driver/power/SM/iteration context cannot be compared against another
                  // card's ratio. Without these, a consumer sees 1.36x and has no way to
                  // know whether it was measured under the same conditions as any other.
                  ...(run
                    ? [
                        { "@type": "PropertyValue", name: "Measured on SMs", value: run.sms },
                        ...(run.powerLimitW === null
                          ? []
                          : [
                              {
                                "@type": "PropertyValue",
                                name: "Power limit",
                                value: run.powerLimitW,
                                unitText: "W",
                              },
                            ]),
                        ...(run.driver.startsWith("unrecorded")
                          ? []
                          : [
                              {
                                "@type": "PropertyValue",
                                name: "Driver version",
                                value: run.driver,
                              },
                            ]),
                        {
                          "@type": "PropertyValue",
                          name: "Iteration counts",
                          value: [...new Set(run.rows.map((r) => r.unlockedIters ?? r.iters))]
                            .sort((a, b) => a - b)
                            .join(", "),
                        },
                        {
                          "@type": "PropertyValue",
                          name: "Measurement provenance",
                          value: run.transcribed
                            ? "transcribed from the upstream project's published table"
                            : "measured on this project's hardware",
                        },
                      ]
                    : []),
                ],
              },
            ]),
          ),
        }}
      />
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">GPU Unlock</Link>
        <span className="sep">/</span>
        <Link href="/gpus">{tStatus("title")}</Link>
        <span className="sep">/</span>
        <span aria-current="page">{d.name}</span>
      </nav>

      <h1>{d.name}</h1>
      <p className="meta">
        <code>{d.pciId}</code> · {d.chip} ·{" "}
        <span className={`badge ${d.status}`}>{tStatus(`status.${d.status}`)}</span>
      </p>

      {/* Module status only. Cited vendor specifications are the next section. */}
      <h2>{t("factsTitle")}</h2>
      <table className="facts">
        <tbody>
          <tr>
            <th scope="row">{t("factPci")}</th>
            <td>
              <code>{d.pciId}</code>
            </td>
          </tr>
          <tr>
            <th scope="row">{t("factChip")}</th>
            <td>{d.chip}</td>
          </tr>
          <tr>
            <th scope="row">{t("factModule")}</th>
            <td>{t(`module${d.fork[0].toUpperCase()}${d.fork.slice(1)}`)}</td>
          </tr>
          <tr>
            <th scope="row">{t("factStatus")}</th>
            <td>{tStatus(`status.${d.status}`)}</td>
          </tr>
          <tr>
            <th scope="row">{t("factGain")}</th>
            <td>
              {d.gainMin === null
                ? t("gainNone")
                : d.gainMin === d.gainMax
                  ? `${d.gainMin}%`
                  : `${d.gainMin}–${d.gainMax}%`}
            </td>
          </tr>
          {family && coverage && (
            <>
              <tr>
                <th scope="row">{t("factFamily")}</th>
                <td>{family}</td>
              </tr>
              <tr>
                <th scope="row">{t("factCoverage")}</th>
                <td>
                  {t("coverageOf", {
                    measured: coverage.measured,
                    total: coverage.total,
                  })}
                </td>
              </tr>
            </>
          )}
        </tbody>
      </table>

      {(() => {
        const spec = SPEC_BY_SLUG.get(d.slug);
        if (!spec) return null;
        const missing = `— / ${tSpecs("notPublished")}`;
        const value = (n: number | null, unit = "") => (n === null ? missing : `${n}${unit}`);
        const text = (s: string | null) => s ?? missing;
        const rows: [string, string][] = [
          [tSpecs("chip"), spec.chip],
          [tSpecs("pciId"), d.pciId],
          [tSpecs("architecture"), spec.architecture],
          [tSpecs("vram"), value(spec.vramGB, " GB")],
          [tSpecs("vramType"), text(spec.vramType)],
          [tSpecs("cudaCores"), value(spec.cudaCores)],
          [tSpecs("smCount"), value(spec.smCount)],
          [tSpecs("tdpW"), value(spec.tdpW, " W")],
          [tSpecs("recommendedPsuW"), value(spec.recommendedPsuW, " W")],
          [tSpecs("bus"), text(spec.bus)],
          [tSpecs("memoryBusBits"), value(spec.memoryBusBits, "-bit")],
          [tSpecs("length"), value(spec.lengthMm, " mm")],
          [tSpecs("launchYear"), value(spec.launchYear)],
        ];
        return (
          <section className="section">
            <h2>{tSpecs("title")}</h2>
            <p>{tSpecs("intro")}</p>
            <div className="table-wrap">
              <table className="facts">
                <thead>
                  <tr>
                    <th scope="col">{tSpecs("colSpec")}</th>
                    <th scope="col">{tSpecs("colValue")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([label, val]) => (
                    <tr key={label}>
                      <th scope="row">{label}</th>
                      <td>{val}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {spec.notes ? <p className="meta">{spec.notes}</p> : null}
            <p className="meta">
              {tSpecs("source")}: <a href={spec.source}>{spec.source}</a>
            </p>
            <p className="meta">{tSpecs("sourceNote")}</p>
          </section>
        );
      })()}

      <h2>{t("statusTitle")}</h2>
      <p>{d.notes}</p>

      {run ? (
        <>
          <h2>{t("benchTitle")}</h2>
          <p className="meta">
            {t("benchMeta", { sms: run.sms, driver: run.driver })}
            {" · "}
            {run.powerLimitW === null
              ? t("benchNoPower")
              : t("benchPower", { power: run.powerLimitW })}
            {" · "}
            {t("benchIters", {
              iters: [...new Set(run.rows.map((r) => r.unlockedIters ?? r.iters))]
                .sort((a, b) => a - b)
                .join(", "),
            })}
            {" · "}
            {run.transcribed ? t("provTranscribed") : t("provFirstParty")}
          </p>
          {run.transcribed && (
            <p className="meta">
              <span className="badge source">{t("provTranscribed")}</span>{" "}
              {t("provNote")}{" "}
              <a href={run.source} rel="noopener noreferrer" target="_blank">
                {run.source}
              </a>
            </p>
          )}
          {mmaGroups.map(({ group, rows: gRows }) => {
            const peak = gRows.reduce((a, b) => (b.ratio > a.ratio ? b : a), gRows[0]);
            return (
              <section key={group.id} className="mode-block">
                <h3>
                  <Link href={`/benchmarks/${group.id}`}>
                    {tModes(`${group.id}.name`)}
                  </Link>
                </h3>
                <p className="meta">
                  <span className={`badge ${group.gated ? "measured" : "reported"}`}>
                    {group.gated ? tModes("gatedYes") : tModes("gatedNo")}
                  </span>{" "}
                  {t("peakLine", { peak: peak.ratio.toFixed(2) })}
                </p>
                <table>
                  <thead>
                    <tr>
                      <th>{t("colMode")}</th>
                      <th>{t("colIters")}</th>
                      <th>{t("colStock")}</th>
                      <th>{t("colUnlocked")}</th>
                      <th>{t("colGain")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gRows.map((r) => (
                      <tr key={`${r.mode}-${r.iters}`}>
                        <td>
                          <code>{r.mode}</code>
                        </td>
                        <td className="num">
                          {r.unlockedIters && r.unlockedIters !== r.iters
                            ? `${r.iters} → ${r.unlockedIters}`
                            : r.iters}
                        </td>
                        <td className="num">
                          {r.stock.toFixed(2)} {r.unit}
                        </td>
                        <td className="num">
                          {r.unlocked.toFixed(2)} {r.unit}
                        </td>
                        <td className="num">
                          <strong>{r.ratio.toFixed(2)}×</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            );
          })}
          <p className="meta">{t("benchNote")}</p>

          {/* A CUTLASS profiler run is not the MMA loop above. Presenting the two as one
              table would imply a common method the evidence does not support. */}
          {byHarness.cutlass.length > 0 && (
            <>
              <h3>{t("cutlassTitle")}</h3>
              <p className="meta">{t("cutlassNote")}</p>
              <table>
                <thead>
                  <tr>
                    <th>{t("colMode")}</th>
                    <th>{t("colIters")}</th>
                    <th>{t("colStock")}</th>
                    <th>{t("colUnlocked")}</th>
                    <th>{t("colGain")}</th>
                  </tr>
                </thead>
                <tbody>
                  {byHarness.cutlass.map((r) => (
                    <tr key={`${r.mode}-${r.iters}`}>
                      <td>
                        <Link href={`/benchmarks/${groupForRow(r.cardSlug, r.mode, r.iters)}`}>
                          <code>{r.mode}</code>
                        </Link>
                      </td>
                      <td className="num">
                        {r.unlockedIters && r.unlockedIters !== r.iters
                          ? `${r.iters} → ${r.unlockedIters}`
                          : r.iters}
                      </td>
                      <td className="num">
                        {r.stock.toFixed(2)} {r.unit}
                      </td>
                      <td className="num">
                        {r.unlocked.toFixed(2)} {r.unit}
                      </td>
                      <td className="num">
                        <strong>{r.ratio.toFixed(2)}×</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </>
      ) : (
        <>
          <h2>{t("benchTitle")}</h2>
          <p>{t("noBench")}</p>
          {reference ? (
            <p className="meta">
              {t("familyRef", { family: family ?? "", name: reference.name })}{" "}
              <Link href={`/gpus/${reference.slug}`}>{reference.name}</Link>
            </p>
          ) : (
            <p className="meta">
              {t("familyNone", { family: family ?? "", total: coverage?.total ?? 0 })}
            </p>
          )}
        </>
      )}

      <h2>{t("sourcesTitle")}</h2>
      <ul>
        {[...new Set(d.sources)].map((s) => (
          <li key={s}>
            <a href={s} rel="noopener noreferrer">
              {s.replace("https://github.com/", "")}
            </a>
          </li>
        ))}
      </ul>

      {/* The long-tail pages answer the narrow questions this card page cannot: what a
          bare PCI ID means, and how this board compares to its generation. Linking them
          here is what keeps 500+ derived pages from being sitemap-only orphans. */}
      <section className="section">
        <h2>{tGeoId("relatedTitle")}</h2>
        <ul>
          <li>
            <Link href={`/id/${pciSlug(d.pciId)}`}>
              {tGeoId("title", { id: d.pciId })}
            </Link>{" "}
            · <code>{d.pciId}</code>
          </li>
          {siblingIds.map((p) => (
            <li key={p.slug}>
              <Link href={`/id/${p.slug}`}>
                <code>{p.pciId}</code>
              </Link>{" "}
              · {p.chip} · {tGeoId(`status.${p.status}`)}
            </li>
          ))}
          {siblingComparisons.map((c) => (
            <li key={c.slug}>
              <Link href={`/compare/${c.slug}`}>
                {c.a.slug === d.slug ? c.b.name : c.a.name}
              </Link>{" "}
              · {tGeoCmp("title", { a: c.a.name, b: c.b.name })}
            </li>
          ))}
        </ul>
      </section>

      <p className="meta">
        <a href={installUrl(locale, "/install")} rel="noopener noreferrer">
          {t("installLink")}
        </a>{" "}
        · <Link href="/gpus">{t("backLink")}</Link>
      </p>
    </div>
  );
}
