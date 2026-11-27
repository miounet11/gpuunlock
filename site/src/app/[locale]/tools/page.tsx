import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { TOOLS, TOOL_IDS } from "@/lib/tools/definitions";
import { breadcrumbLd, itemListLd, jsonLdGraph, pageLd } from "@/lib/jsonld";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "tools" });
  return pageMeta({
    locale,
    path: "/tools",
    title: `${t("title")} — GPU Unlock`,
    description: t("description"),
    keywords: ["gpu tools", "pci id lookup", "gpu specification compare", "pc build tools"],
  });
}

export default async function ToolsIndex({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("tools");
  const url = `${SITE}/${locale}/tools`;

  return (
    <div className="container page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            jsonLdGraph([
              pageLd(locale, "/tools", t("title"), { description: t("description"), type: "CollectionPage" }),
              breadcrumbLd(locale, [
                { name: "GPU Unlock", path: "" },
                { name: t("title"), path: "/tools" },
              ]),
              itemListLd({
                url,
                name: t("title"),
                items: TOOL_IDS.map((id) => ({ name: t(`items.${id}.label`), url: `${url}/${id}` })),
              }),
            ]),
          ),
        }}
      />
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">GPU Unlock</Link>
        <span className="sep">/</span>
        <span aria-current="page">{t("title")}</span>
      </nav>
      <header className="page-head">
        <h1>{t("title")}</h1>
        <p className="page-intro">{t("description")}</p>
      </header>
      <ul className="usecase-list">
        {TOOLS.map((tool) => (
          <li key={tool.id}>
            <Link href={`/tools/${tool.id}`}>{t(`items.${tool.id}.label`)}</Link>
            <p>{t(`items.${tool.id}.hint`)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
