import type { Software } from "@/data/downloads";

const STORAGE_HOST = /s3\.inping\.com|obs\.inping\.com/i;

function sameOrigin(src: string | undefined): src is string {
  return !!src && src.startsWith("/") && !src.startsWith("//") && !STORAGE_HOST.test(src);
}

/**
 * Optional preview strip and changelog badges for one download row.
 * Renders nothing when the entry has neither field, so the existing
 * catalogue stays visually unchanged.
 *
 * The live route is `src/app/[locale]/downloads/page.tsx`, which is outside
 * this write scope. This module is the downloads-page UI for those fields.
 */
export function DownloadEntryExtras({ software }: { software: Software }) {
  const media = (software.media ?? []).filter((item) => sameOrigin(item.src)).slice(0, 4);
  const changelog = (software.changelog ?? []).filter((item) => item.version).slice(0, 4);
  if (media.length === 0 && changelog.length === 0) return null;

  return (
    <div className="download-extras">
      {media.length > 0 && (
        <div className="download-media-strip" data-count={media.length}>
          {media.map((item) => (
            <img
              key={item.slot || item.src}
              src={item.src}
              alt={item.alt || software.name}
              width={item.width || 900}
              height={item.height || 600}
            />
          ))}
        </div>
      )}
      {changelog.length > 0 && (
        <ul className="download-changelog-badges">
          {changelog.map((item) => (
            <li key={item.version}>
              <span className="download-changelog-badge">{item.version}</span>
              {item.notes ? <span>{item.notes}</span> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
