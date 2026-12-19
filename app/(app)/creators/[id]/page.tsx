import { notFound } from "next/navigation";
import { getRow, listRows } from "@/lib/data/repo";
import { getLookups } from "@/server/queries";
import { CreatorProfile } from "@/components/creators/creator-profile";

export default async function CreatorProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [creator, allPosts, allPlaybooks, allDocs, lookups] = await Promise.all([
    getRow("creators", id),
    listRows("creator_posts"),
    listRows("playbooks"),
    listRows("strategy_docs"),
    getLookups(),
  ]);
  if (!creator) notFound();
  const posts = allPosts.filter((p) => p.creator_id === id);
  const playbooks = allPlaybooks.filter((p) => p.creator_id === id);
  const strategyDocs = allDocs
    .filter((d) => d.creator_id === id)
    .sort((a, b) => a.position - b.position);
  return (
    <CreatorProfile
      creator={creator}
      posts={posts}
      playbooks={playbooks}
      strategyDocs={strategyDocs}
      lookups={lookups}
    />
  );
}
