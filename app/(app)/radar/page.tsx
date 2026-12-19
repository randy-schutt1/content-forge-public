import { listRows } from "@/lib/data/repo";
import { getLookups } from "@/server/queries";
import { CreatorRadar } from "@/components/radar/creator-radar";

export const metadata = { title: "Creator Radar · Content Forge" };

export default async function RadarPage() {
  const [creators, posts, lookups] = await Promise.all([
    listRows("creators"),
    listRows("creator_posts"),
    getLookups(),
  ]);
  return <CreatorRadar creators={creators} posts={posts} lookups={lookups} />;
}
