import { listRows } from "@/lib/data/repo";
import { getLookups } from "@/server/queries";
import { PerformanceTracker } from "@/components/performance/performance-tracker";

export default async function Page({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const { new: isNew } = await searchParams;
  const [rows, lookups] = await Promise.all([
    listRows("performance_metrics", { includeArchived: true }),
    getLookups(),
  ]);
  return <PerformanceTracker rows={rows} lookups={lookups} openNew={isNew === "1"} />;
}
