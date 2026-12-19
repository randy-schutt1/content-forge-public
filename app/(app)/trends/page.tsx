import { listRows } from "@/lib/data/repo";
import { getLookups } from "@/server/queries";
import { TrendsBoard } from "@/components/trends/trends-board";

export default async function TrendsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const { new: isNew } = await searchParams;
  const [trends, lookups] = await Promise.all([
    listRows("trends", { includeArchived: true }),
    getLookups(),
  ]);

  return <TrendsBoard trends={trends} lookups={lookups} openNew={isNew === "1"} />;
}
