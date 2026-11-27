import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { TOOL_IDS, getTool } from "@/lib/tools/definitions";
import { ToolWorkspace, type WorkspaceLabels } from "@/components/tools/ToolWorkspace";
import { breadcrumbLd, jsonLdGraph, pageLd } from "@/lib/jsonld";
import { pageMeta } from "@/lib/seo";

export function generateStaticParams() {
  return TOOL_IDS.map((tool) => ({ tool }));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; tool: string }>;
}) {
  const { locale, tool } = await params;
  if (!getTool(tool)) return {};
  const t = await getTranslations({ locale, namespace: "tools" });
  return pageMeta({
    locale,
    path: `/tools/${tool}`,
    title: `${t(`items.${tool}.label`)} — GPU Unlock`,
    description: t(`items.${tool}.hint`),
    keywords: ["gpu tool", tool.replace(/-/g, " ")],
  });
}

export default async function ToolPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; tool: string }>;
  searchParams: Promise<Record<string, string | string[]>>;
}) {
  const { locale, tool } = await params;
  if (!getTool(tool)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("tools");
  const tw = await getTranslations("tools.workspace");
  const labels = {} as WorkspaceLabels;
  for (const key of Object.keys(labels)) {
    (labels as unknown as Record<string, string>)[key] = tw(key);
  }
  const initialState = await searchParams;

  return (
    <div className="container page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            jsonLdGraph([
              pageLd(locale, `/tools/${tool}`, t(`items.${tool}.label`), {
                description: t(`items.${tool}.hint`),
              }),
              breadcrumbLd(locale, [
                { name: "GPU Unlock", path: "" },
                { name: t("title"), path: "/tools" },
                { name: t(`items.${tool}.label`), path: `/tools/${tool}` },
              ]),
            ]),
          ),
        }}
      />
      <nav aria-label="Breadcrumb" className="crumbs">
        <Link href="/">GPU Unlock</Link>
        <span className="sep">/</span>
        <Link href="/tools">{t("title")}</Link>
        <span className="sep">/</span>
        <span aria-current="page">{t(`items.${tool}.label`)}</span>
      </nav>
      <header className="page-head">
        <h1>{t(`items.${tool}.label`)}</h1>
        <p className="page-intro">{t(`items.${tool}.hint`)}</p>
      </header>

      <ToolWorkspace tool={tool} initialState={initialState} labels={labels as WorkspaceLabels} />

      <p className="meta">
        <Link href="/tools">{t("title")}</Link>
      </p>
    </div>
  );
}
