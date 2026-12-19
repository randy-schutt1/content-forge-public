import { listRows } from "@/lib/data/repo";
import { getLookups } from "@/server/queries";
import { SwipeVault } from "@/components/swipe-file/swipe-vault";

export default async function SwipeFilePage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const { new: isNew } = await searchParams;
  const [items, lookups] = await Promise.all([
    listRows("swipe_items", { includeArchived: true }),
    getLookups(),
  ]);

  return <SwipeVault items={items} lookups={lookups} openNew={isNew === "1"} />;
}
