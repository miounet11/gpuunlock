import { Link } from "@/i18n/navigation";
import { downloadEntry } from "@/lib/site-config";

/**
 * The download entry is rendered by every site from one config value. Using the
 * locale-aware Link keeps `/en/downloads`, `/zh/downloads`, … under the shared
 * config instead of hardcoding a host-specific path.
 */
export function Navigation({ label }: { label: string }) {
  return (
    <Link className="nav-link" href={downloadEntry.href}>
      {label}
    </Link>
  );
}
