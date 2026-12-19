import { notFound } from "next/navigation";
import { getRow } from "@/lib/data/repo";
import { getLookups, getCreatorHookBank } from "@/server/queries";
import { ContentDetail } from "@/components/content/content-detail";

export default async function ContentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [item, lookups, creatorBank] = await Promise.all([
    getRow("content_items", id),
    getLookups(),
    getCreatorHookBank(),
  ]);
  if (!item) notFound();
  return <ContentDetail item={item} lookups={lookups} creatorBank={creatorBank} />;
}
