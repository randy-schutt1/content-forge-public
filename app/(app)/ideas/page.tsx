import { listRows, listRowsPaged, distinctColumnValues, type PagedListOptions } from "@/lib/data/repo";
import { getLookups } from "@/server/queries";
import { IdeaLibrary } from "@/components/ideas/idea-library";

const SEARCH_COLUMNS = ["title", "angle", "talking_points", "episode_code", "subtopic_type", "series_lane"];
const csv = (v?: string) => (v ? v.split(",").filter(Boolean) : []);

/**
 * Server-paged Idea Library. The 2k+ curriculum never ships whole: filters,
 * search, sort, and pagination run in Postgres via listRowsPaged, and filter
 * facets come from a lightweight distinct-values query — so only one page of
 * rows crosses the wire.
 */
export default async function IdeasPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const pageSize = Math.max(1, Number(sp.pageSize) || 25);

  const filters: PagedListOptions["filters"] = {};
  if (csv(sp.season).length) filters.season = csv(sp.season);
  if (csv(sp.lane).length) filters.series_lane = csv(sp.lane);
  if (csv(sp.status).length) filters.status = csv(sp.status);
  if (csv(sp.creator).length) filters.creator_id = csv(sp.creator);
  if (csv(sp.pillar).length) filters.pillar_id = csv(sp.pillar);
  if (csv(sp.topic).length) filters.topic_id = csv(sp.topic);
  if (csv(sp.subtopic).length) filters.subtopic_type = csv(sp.subtopic);
  if (csv(sp.tool).length) filters.tool = csv(sp.tool);

  const [paged, facets, creators, lookups] = await Promise.all([
    listRowsPaged("content_ideas", {
      limit: pageSize,
      offset: (page - 1) * pageSize,
      orderBy: sp.sort || "season",
      ascending: (sp.dir ?? "asc") !== "desc",
      search: sp.q ? { columns: SEARCH_COLUMNS, q: sp.q } : undefined,
      filters,
    }),
    distinctColumnValues("content_ideas", ["season", "series_lane", "subtopic_type", "tool"]),
    listRows("creators", { includeArchived: true }),
    getLookups(),
  ]);

  const creatorNames = Object.fromEntries(creators.map((c) => [c.id, c.name]));
  return (
    <IdeaLibrary
      rows={paged.rows}
      total={paged.total}
      facets={{
        seasons: facets.season ?? [],
        lanes: facets.series_lane ?? [],
        subtopics: facets.subtopic_type ?? [],
        tools: facets.tool ?? [],
      }}
      lookups={lookups}
      creatorNames={creatorNames}
      openNew={sp.new === "1"}
    />
  );
}
