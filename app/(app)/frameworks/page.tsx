import { listRows } from "@/lib/data/repo";
import { getLookups } from "@/server/queries";
import { FrameworksLibrary } from "@/components/frameworks/frameworks-library";

export default async function Page({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const { new: isNew } = await searchParams;
  const [rows, lookups] = await Promise.all([
    listRows("visual_frameworks", { includeArchived: true }),
    getLookups(),
  ]);
  return <FrameworksLibrary rows={rows} lookups={lookups} openNew={isNew === "1"} />;
}
