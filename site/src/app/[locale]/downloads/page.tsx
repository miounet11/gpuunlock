import { getTranslations, setRequestLocale } from "next-intl/server";
import { DOWNLOAD_CATEGORY_ID } from "@/data/categories";
import { CategoryGrid } from "@/components/category-grid";
import { SoftwareList } from "@/components/software-list";
import { Header } from "@/components/header";
import { getDownloadCategory } from "@/lib/category-resolver";
import { downloadEntry } from "@/lib/site-config";
import { pageMeta } from "@/lib/seo";

/** Every locale gets the same shared hub data, translated through messages. */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "downloads" });
  return pageMeta({
    locale,
    path: "/downloads",
    title: t("title"),
    description: t("body"),
  });
}

export default async function DownloadsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("downloads");
  const nav = await getTranslations("nav");

  return (
    <div className="container page">
      <Header label={nav("downloads")} />
      <section className="section" id={downloadEntry.id}>
        <h1>{t("title")}</h1>
        <p className="lead">{t("body")}</p>
        <CategoryGrid label={t("categoriesLabel")} />
      </section>
      <section className="section">
        <h2>{t("softwareTitle")}</h2>
        <p>{t("softwareBody")}</p>
        <SoftwareList categoryId={DOWNLOAD_CATEGORY_ID} />
      </section>
      <p className="meta">{getDownloadCategory().description}</p>
    </div>
  );
}
