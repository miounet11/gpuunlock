import { Link } from "@/i18n/navigation";
import { resolveCategories } from "@/lib/category-resolver";

/**
 * One card per shared category. The grid keeps the existing `card-grid` layout
 * so adding the download category does not disturb the other cards.
 */
export function CategoryGrid({ label = "分类" }: { label?: string }) {
  const categories = resolveCategories();

  return (
    <div className="card-grid" aria-label={label}>
      {categories.map((category) => (
        <article className="card download-category-card" key={category.id}>
          {/* Static asset, no next/image remote config needed. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="download-category-image"
            src={category.image}
            alt={`${category.title} — ${category.scope}`}
            width={1200}
            height={630}
            loading="lazy"
            decoding="async"
          />
          <div className="download-category-body">
            <span className="badge measured">{category.scope}</span>
            <h3>
              <Link className="card-link" href={category.href}>
                {category.title}
              </Link>
            </h3>
            <p>{category.description}</p>
          </div>
        </article>
      ))}
    </div>
  );
}
