"use server";
import { listRowsPaged } from "@/lib/data/repo";
import type { ContentItem, ContentIdea } from "@/lib/types";

/**
 * Search candidate content_items / content_ideas to add to a campaign. Returns
 * one page of matches (title/status/tool/campaign_id + a little context) so the
 * "Add to campaign" drawer can scale to the full 2.9k-idea library without
 * shipping every row. Rows already in `campaignId` are still returned but the
 * drawer marks them as already added.
 */
export async function campaignPickerSearch(
  entity: "content_items" | "content_ideas",
  opts: { q?: string; limit?: number } = {},
): Promise<(ContentItem | ContentIdea)[]> {
  const columns =
    entity === "content_ideas"
      ? ["title", "episode_code", "season", "subtopic_type"]
      : ["title", "hook_text", "caption"];
  const { rows } = await listRowsPaged(entity, {
    limit: opts.limit ?? 40,
    offset: 0,
    orderBy: entity === "content_ideas" ? "sequence" : "updated_at",
    ascending: entity === "content_ideas",
    search: opts.q?.trim() ? { columns, q: opts.q } : undefined,
  });
  return rows as (ContentItem | ContentIdea)[];
}
