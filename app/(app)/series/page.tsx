import { listRows } from "@/lib/data/repo";
import { getLookups } from "@/server/queries";
import { SeriesList } from "@/components/series/series-list";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const { new: isNew } = await searchParams;
  const [series, posts, lookups] = await Promise.all([
    listRows("series", { includeArchived: true }),
    listRows("series_posts"),
    getLookups(),
  ]);
  return (
    <SeriesList series={series} posts={posts} lookups={lookups} openNew={isNew === "1"} />
  );
}
