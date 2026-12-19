import { listRows } from "@/lib/data/repo";
import { getLookups } from "@/server/queries";
import { HookLab } from "@/components/hooks/hook-lab";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const { new: isNew } = await searchParams;
  const [rows, lookups] = await Promise.all([
    listRows("hooks", { includeArchived: true }),
    getLookups(),
  ]);
  return <HookLab rows={rows} lookups={lookups} openNew={isNew === "1"} />;
}
