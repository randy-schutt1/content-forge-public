import { listRows } from "@/lib/data/repo";
import { getLookups } from "@/server/queries";
import { ContentLibrary } from "@/components/content/content-library";

export default async function ContentPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const { new: isNew } = await searchParams;
  const [items, lookups] = await Promise.all([
    listRows("content_items", { includeArchived: true }),
    getLookups(),
  ]);

  return <ContentLibrary items={items} lookups={lookups} openNew={isNew === "1"} />;
}
