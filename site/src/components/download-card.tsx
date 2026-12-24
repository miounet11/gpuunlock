import { DownloadEntryExtras } from "@/app/downloads/entry-extras";
import type { Software } from "@/data/downloads";

/** One software: name, recommendation flag, version/platforms, all addresses. */
export function DownloadCard({ software }: { software: Software }) {
  return (
    <article className="card download-card" id={software.id}>
      <div className="download-card-head">
        <h3>{software.name}</h3>
        {software.recommended && <span className="download-recommended">推荐</span>}
      </div>
      <p>{software.description}</p>
      <p className="meta">
        <span className="download-version">版本 {software.version}</span>
        <span aria-hidden="true"> · </span>
        {software.platforms.join(" / ")}
      </p>
      <ul className="download-links">
        {software.links.map((link) => (
          <li key={`${software.id}-${link.url}`}>
            <a
              href={link.url}
              className={`download-link download-link-${link.kind}`}
              rel="noopener noreferrer"
            >
              <span className="download-link-kind">{link.kind}</span>
              <span>{link.label}</span>
              {link.platform && <span className="meta"> · {link.platform}</span>}
            </a>
          </li>
        ))}
      </ul>
      <DownloadEntryExtras software={software} />
    </article>
  );
}
