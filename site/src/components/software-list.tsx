import { DownloadCard } from "@/components/download-card";
import { softwareByCategory } from "@/lib/category-resolver";

/** Ranked list of everything in a category; `categoryId` narrows it. */
export function SoftwareList({ categoryId }: { categoryId: string }) {
  const items = softwareByCategory(categoryId);

  return (
    <div className="download-list">
      {items.map((software) => (
        <DownloadCard key={software.id} software={software} />
      ))}
    </div>
  );
}
