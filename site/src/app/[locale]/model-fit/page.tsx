import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { pageMeta } from "@/lib/seo";

type Row = {
  model: string;
  quant: string;
  downloadGb: number | null;
  wholeModelGb: number | null;
  recommendedGb: number | null;
  runsOn: string;
  note?: string;
  footnote?: number;
};

type Example = {
  pc: string;
  totalGb: number;
  fitsFully: string;
  alsoRunsSlower: string;
};

type ModelFitData = {
  title: string;
  subtitle: string;
  source: string;
  sourceImage: string;
  columns: string[];
  runsOnLegend: string;
  rows: Row[];
  keyTakeaways: string[];
  examples: Example[];
  theFloor: string[];
  footnotes: string[];
};

function loadData(): ModelFitData {
  return JSON.parse(
    readFileSync(join(process.cwd(), "public/data/model-fit.json"), "utf8"),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const data = loadData();
  return pageMeta({
    locale,
    path: "/model-fit",
    title: data.title,
    description: `${data.subtitle}. ${data.source}`,
    keywords: [
      "local llm vram",
      "gguf quant memory",
      "exl3 model size",
      "project maya sizing",
      "vram plus system ram",
    ],
  });
}

export default async function ModelFit({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const data = loadData();
  const gb = (n: number | null) => (n === null ? "—" : `${n} GB`);

  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: 24 }}>
      <h1>{data.title}</h1>
      <p>{data.subtitle}</p>

      <figure style={{ margin: "1rem 0" }}>
        <img
          src={`/${data.sourceImage}`}
          alt="Original local LLM sizing chart transcribed below"
          style={{ maxWidth: "100%", height: "auto" }}
        />
        <figcaption>{data.source}</figcaption>
      </figure>

      <h2>Which model fits your PC</h2>
      <table>
        <thead>
          <tr>
            <th>Model</th>
            <th>Variant / quant</th>
            <th>Download</th>
            <th>Whole model</th>
            <th>VRAM + RAM</th>
            <th>Runs on</th>
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row, i) => (
            <tr key={`${row.model}-${row.quant}-${i}`}>
              <td>{row.model}</td>
              <td>
                {row.quant}
                {row.footnote ? <sup>{row.footnote}</sup> : null}
                {row.note ? <small> — {row.note}</small> : null}
              </td>
              <td>{gb(row.downloadGb)}</td>
              <td>{gb(row.wholeModelGb)}</td>
              <td>{gb(row.recommendedGb)}</td>
              <td>{row.runsOn}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p><small>{data.runsOnLegend}</small></p>

      <h2>Key takeaways</h2>
      <ul>
        {data.keyTakeaways.map((item, i) => <li key={i}>{item}</li>)}
      </ul>

      <h2>Examples (VRAM + RAM)</h2>
      <table>
        <thead>
          <tr>
            <th>PC</th>
            <th>Total</th>
            <th>Fits fully in memory</th>
            <th>Also runs, slower (SSD spill)</th>
          </tr>
        </thead>
        <tbody>
          {data.examples.map((example) => (
            <tr key={example.pc}>
              <td>{example.pc}</td>
              <td>{example.totalGb} GB</td>
              <td>{example.fitsFully}</td>
              <td>{example.alsoRunsSlower}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>The floor</h2>
      <ul>
        {data.theFloor.map((item, i) => <li key={i}>{item}</li>)}
      </ul>

      <h2>Footnotes</h2>
      <ol>
        {data.footnotes.map((item, i) => <li key={i}>{item}</li>)}
      </ol>

      <p><Link href="/gpus">Back to the supported card list</Link></p>
    </main>
  );
}
