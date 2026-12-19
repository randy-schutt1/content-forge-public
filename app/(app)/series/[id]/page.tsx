import { notFound } from "next/navigation";
import { getRow, listRows } from "@/lib/data/repo";
import { getLookups } from "@/server/queries";
import { SeriesBuilder } from "@/components/series/series-builder";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const series = await getRow("series", id);
  if (!series) notFound();
  const [allPosts, lookups] = await Promise.all([
    listRows("series_posts"),
    getLookups(),
  ]);
  const posts = allPosts
    .filter((p) => p.series_id === id)
    .sort((a, b) => a.part_number - b.part_number);
  return <SeriesBuilder series={series} posts={posts} lookups={lookups} />;
}
