import { listRows } from "@/lib/data/repo";
import { getLookups } from "@/server/queries";
import { CampaignsList } from "@/components/campaigns/campaigns-list";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const { new: isNew } = await searchParams;
  const [campaigns, posts, lookups] = await Promise.all([
    listRows("campaigns", { includeArchived: true }),
    listRows("campaign_posts"),
    getLookups(),
  ]);
  return (
    <CampaignsList
      campaigns={campaigns}
      posts={posts}
      lookups={lookups}
      openNew={isNew === "1"}
    />
  );
}
