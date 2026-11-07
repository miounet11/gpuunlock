import { Link } from "@/i18n/navigation";
import { DOWNLOADS, type Software } from "@/data/downloads";
import { featuredSoftwareIds, downloadEntry } from "@/lib/site-config";

/** Header strip: the three recommended products, in the configured rank order. */
export function Header({ label = "AI 软件下载" }: { label?: string }) {
  const featured = featuredSoftwareIds
    .map((id) => (DOWNLOADS as unknown as Software[]).find((s) => s.id === id))
    .filter((s): s is Software => Boolean(s));

  return (
    <div className="download-featured" aria-label={label}>
      <Link className="download-featured-lead" href={downloadEntry.href}>
        {label}
      </Link>
      <ul className="download-featured-list">
        {featured.map((software) => (
          <li key={software.id}>
            <a href={`#${software.id}`}>{software.name}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}
