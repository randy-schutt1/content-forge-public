import { listRows } from "@/lib/data/repo";
import { getLookups } from "@/server/queries";
import { CreatorTracker } from "@/components/creators/creator-tracker";

export default async function CreatorsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const { new: isNew } = await searchParams;
  const [creators, lookups] = await Promise.all([
    listRows("creators", { includeArchived: true }),
    getLookups(),
  ]);
  return <CreatorTracker creators={creators} lookups={lookups} openNew={isNew === "1"} />;
}
