import { notFound } from "next/navigation";
import { getRow, listRowsPaged } from "@/lib/data/repo";
import { getLookups } from "@/server/queries";
import { CampaignBuilder } from "@/components/campaigns/campaign-builder";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const campaign = await getRow("campaigns", id);
  if (!campaign) notFound();
  // A campaign holds both real content and planned ideas — membership is the
  // campaign_id on each entity. Fetch just this campaign's rows (server-filtered).
  const [itemsPaged, ideasPaged, lookups] = await Promise.all([
    listRowsPaged("content_items", {
      limit: 500,
      offset: 0,
      orderBy: "scheduled_at",
      ascending: true,
      filters: { campaign_id: id },
    }),
    listRowsPaged("content_ideas", {
      limit: 500,
      offset: 0,
      orderBy: "sequence",
      ascending: true,
      filters: { campaign_id: id },
    }),
    getLookups(),
  ]);
  return (
    <CampaignBuilder
      campaign={campaign}
      items={itemsPaged.rows}
      ideas={ideasPaged.rows}
      lookups={lookups}
    />
  );
}
