"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Layers, X, ListChecks, Pencil, Archive, Trash2, Clapperboard, BookOpen, Bookmark, Wrench, Megaphone } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/form";
import { SearchInput } from "@/components/ui/search";
import { CheckboxFilter, SortHeader, Pagination } from "@/components/ui/filters";
import { Badge } from "@/components/ui/badge";
import { Dropdown, MenuItem } from "@/components/ui/overlay";
import { EmptyState, toast } from "@/components/ui/feedback";
import { IdeaFormModal } from "./idea-form-modal";
import { ToolSelect } from "@/components/ui/tool-select";
import { createRecord, updateRecord, archiveRecord, deleteRecord, bulkAction, matchingIds } from "@/server/actions/crud";
import { useUrlState } from "@/lib/hooks/use-url-state";
import { usePersistentSelection } from "@/lib/hooks/use-selection";
import { UNIFIED_STATUSES, CONTENT_STATUS_META, KNOWN_TOOLS, toolTone } from "@/lib/constants";
import { titleCase } from "@/lib/utils";
import type { ContentIdea } from "@/lib/types";
import type { Lookups } from "@/server/queries";

type SortKey = "title" | "season" | "sequence" | "status" | "series_lane" | "created_at";

// Must mirror SEARCH_COLUMNS in app/(app)/ideas/page.tsx so "select all matching"
// resolves the same rows the current search shows.
const SEARCH_COLUMNS = ["title", "angle", "talking_points", "episode_code", "subtopic_type", "series_lane"];

function fmtDate(s?: string | null) {
  if (!s) return "—";
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "2-digit" });
}

/** Status label/tone with a safe fallback for any legacy value not in the meta. */
function statusMeta(s: string) {
  return (
    CONTENT_STATUS_META[s as keyof typeof CONTENT_STATUS_META] ?? { label: titleCase(s), tone: "neutral" as const }
  );
}

/**
 * Server-paged over content_ideas: `rows` is one page and `total` is the full
 * filtered count. Filter/sort/page live in the URL (shallow:false) so each
 * change refetches the server component. Facets come from a distinct-values
 * query, not the shipped rows.
 */
export function IdeaLibrary({
  rows,
  total,
  facets,
  lookups,
  creatorNames,
  openNew = false,
}: {
  rows: ContentIdea[];
  total: number;
  facets: { seasons: string[]; lanes: string[]; subtopics: string[]; tools: string[] };
  lookups: Lookups;
  creatorNames: Record<string, string>;
  openNew?: boolean;
}) {
  const router = useRouter();
  const [f, setF] = useUrlState(
    {
      q: "",
      season: [] as string[],
      lane: [] as string[],
      status: [] as string[],
      creator: [] as string[],
      pillar: [] as string[],
      topic: [] as string[],
      subtopic: [] as string[],
      tool: [] as string[],
      sort: "season",
      dir: "asc",
      page: 1,
      pageSize: 25,
    },
    { shallow: false }, // server component reads these params
  );
  const { q, season: seasonF, lane: laneF, status: statusF, creator: creatorF, pillar: pillarF, topic: topicF, subtopic: subtopicF, tool: toolF, page, pageSize } = f;
  const sort = { key: f.sort as SortKey, dir: f.dir as "asc" | "desc" };
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [archivedIds, setArchivedIds] = useState<Set<string>>(new Set());
  const [selected, setSelected] = usePersistentSelection("cf.sel.content_ideas");
  const [modal, setModal] = useState<{ open: boolean; item?: ContentIdea | null }>({ open: openNew });

  // Debounced search: keep keystrokes local and only push `q` to the URL (which
  // refetches the server component) after the user pauses, so typing isn't slow.
  const [qLocal, setQLocal] = useState(q);
  useEffect(() => setQLocal(q), [q]);
  const qTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  function onSearch(v: string) {
    setQLocal(v);
    if (qTimer.current) clearTimeout(qTimer.current);
    qTimer.current = setTimeout(() => setF({ q: v, page: 1 }), 300);
  }

  function toggleSort(key: SortKey) {
    setF({ sort: key, dir: sort.key === key ? (sort.dir === "asc" ? "desc" : "asc") : "asc" });
  }

  // Rows optimistically archived this session drop out until the refresh lands.
  const pageRows = useMemo(() => rows.filter((r) => !archivedIds.has(r.id)), [rows, archivedIds]);
  const seasons = facets.seasons;
  const lanes = facets.lanes;
  const subtopics = facets.subtopics;
  const usedTools = facets.tools;
  const toolOptions = useMemo(() => {
    const seen = new Set<string>();
    const out: { value: string; label: string }[] = [];
    for (const t of [...KNOWN_TOOLS, ...usedTools]) {
      if (t && !seen.has(t.toLowerCase())) {
        seen.add(t.toLowerCase());
        out.push({ value: t, label: t });
      }
    }
    return out;
  }, [usedTools]);
  const creatorOptions = lookups.creators.map((c) => c.id);
  // Topic facet ("platform": ChatGPT / Gemini / Claude / …) — ideas are tagged
  // by topic_id, so this is how you slice the library by tool.
  const topicOptions = lookups.topics;

  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), pageCount);
  const detail = useMemo(() => pageRows.find((i) => i.id === selectedId) ?? pageRows[0] ?? null, [pageRows, selectedId]);
  const hasAny = total > 0;
  const anyFilter = seasonF.length || laneF.length || statusF.length || creatorF.length || pillarF.length || topicF.length || subtopicF.length || toolF.length;

  const allOnPageSelected = pageRows.length > 0 && pageRows.every((r) => selected.has(r.id));
  function toggleSelectAll() {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) pageRows.forEach((r) => next.delete(r.id));
      else pageRows.forEach((r) => next.add(r.id));
      return next;
    });
  }
  function toggleOne(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // Filters mirror app/(app)/ideas/page.tsx so "select all matching" resolves
  // exactly the rows the current view is filtered to.
  function currentFilters() {
    const filters: Record<string, string[]> = {};
    if (seasonF.length) filters.season = seasonF;
    if (laneF.length) filters.series_lane = laneF;
    if (statusF.length) filters.status = statusF;
    if (creatorF.length) filters.creator_id = creatorF;
    if (pillarF.length) filters.pillar_id = pillarF;
    if (topicF.length) filters.topic_id = topicF;
    if (subtopicF.length) filters.subtopic_type = subtopicF;
    if (toolF.length) filters.tool = toolF;
    return filters;
  }

  async function selectAllMatching() {
    try {
      const ids = await matchingIds("content_ideas", {
        filters: currentFilters(),
        search: q ? { columns: SEARCH_COLUMNS, q } : undefined,
      });
      setSelected(new Set(ids));
    } catch {
      toast("Could not select all", "error");
    }
  }

  // Bulk pick-and-choose: patch every selected idea in one call. `remove` also
  // drops the rows from view optimistically until the refresh lands.
  async function runBulk(patch: Record<string, unknown>, remove = false) {
    const ids = [...selected];
    if (!ids.length) return;
    if (remove) setArchivedIds((prev) => new Set([...prev, ...ids]));
    setSelected(new Set());
    try {
      await bulkAction("content_ideas", ids, patch, "/ideas");
      toast(remove ? `Removed ${ids.length}` : `Updated ${ids.length}`);
      router.refresh();
    } catch {
      if (remove) setArchivedIds((prev) => { const n = new Set(prev); ids.forEach((id) => n.delete(id)); return n; });
      toast("Bulk update failed — please try again", "error");
    }
  }

  async function createDraft(idea: ContentIdea) {
    const notes = [
      idea.talking_points,
      idea.quran_anchors ? `Qur'an anchors: ${idea.quran_anchors}` : "",
      idea.hadith_anchors ? `Hadith / Seerah anchors: ${idea.hadith_anchors}` : "",
      idea.source_priority ? `Source priority: ${idea.source_priority}` : "",
      idea.authenticity_note ? `Authenticity / caution: ${idea.authenticity_note}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");
    try {
      const row = (await createRecord(
        "content_items",
        {
          title: idea.title,
          status: "drafting",
          priority: "medium",
          primary_platform: "instagram",
          format: "instagram_reel",
          platforms: [{ platform: "instagram", format: "instagram_reel" }],
          pillar_id: idea.pillar_id,
          creator_id: idea.creator_id,
          tool: idea.tool,
          campaign_id: idea.campaign_id, // draft joins the idea's campaign (if any)
          summary: idea.angle,
          notes,
          tags: ["from-idea"],
          metadata: { idea_id: idea.id, episode_code: idea.episode_code },
        },
        "/content",
        idea.title,
      )) as { id: string };
      // Mark the idea drafted and hand campaign membership to the new item so
      // the campaign shows the content, not a duplicate idea.
      await updateRecord("content_ideas", idea.id, { status: "drafting", campaign_id: null }, "/ideas");
      toast("Draft created — opening editor");
      router.push(`/content/${row.id}`);
    } catch {
      toast("Could not create draft", "error");
    }
  }

  async function doArchive(id: string) {
    setArchivedIds((prev) => new Set(prev).add(id));
    if (selectedId === id) setSelectedId(null);
    await archiveRecord("content_ideas", id, "/ideas");
    toast("Archived");
    router.refresh();
  }
  async function doDelete(id: string) {
    setArchivedIds((prev) => new Set(prev).add(id));
    if (selectedId === id) setSelectedId(null);
    await deleteRecord("content_ideas", id, "/ideas");
    toast("Deleted");
    router.refresh();
  }

  return (
    <PageContainer>
      <PageHeader
        title="Idea Library"
        subtitle="Your full bank of video ideas — filter, then spin one into a draft."
        icon={<Layers size={18} />}
        actions={
          <Button variant="primary" onClick={() => setModal({ open: true, item: null })}>
            <Plus size={16} /> Add Idea
          </Button>
        }
      />

      <div className="flex flex-col xl:flex-row gap-4 items-start">
        {/* LEFT — table */}
        <Card className="overflow-hidden flex-1 w-full min-w-0">
          <div className="p-3 border-b border-border flex items-center gap-2 flex-wrap">
            <span className="text-[11px] text-faint flex items-center gap-1 mr-1">
              <ListChecks size={13} /> Filters
            </span>
            <CheckboxFilter label="Pillar" options={lookups.pillars.map((p) => ({ value: p.id, label: p.label }))} selected={pillarF} onChange={(v) => setF({ pillar: v })} />
            {topicOptions.length ? (
              <CheckboxFilter label="Topic" options={topicOptions.map((t) => ({ value: t.id, label: t.label }))} selected={topicF} onChange={(v) => setF({ topic: v })} />
            ) : null}
            <CheckboxFilter label="Season" options={seasons.map((s) => ({ value: s, label: s }))} selected={seasonF} onChange={(v) => setF({ season: v })} />
            <CheckboxFilter label="Series Lane" options={lanes.map((l) => ({ value: l, label: l }))} selected={laneF} onChange={(v) => setF({ lane: v })} />
            {subtopics.length ? (
              <CheckboxFilter label="Subtopic" options={subtopics.map((s) => ({ value: s, label: s }))} selected={subtopicF} onChange={(v) => setF({ subtopic: v })} />
            ) : null}
            <CheckboxFilter label="Status" options={UNIFIED_STATUSES.map((s) => ({ value: s, label: CONTENT_STATUS_META[s].label }))} selected={statusF} onChange={(v) => setF({ status: v })} />
            <CheckboxFilter label="Tool" options={toolOptions} selected={toolF} onChange={(v) => setF({ tool: v })} />
            {creatorOptions.length ? (
              <CheckboxFilter label="Creator" options={creatorOptions.map((c) => ({ value: c, label: creatorNames[c] ?? "Unknown" }))} selected={creatorF} onChange={(v) => setF({ creator: v })} />
            ) : null}
            <div className="flex-1" />
            <SearchInput value={qLocal} onChange={onSearch} placeholder="Search ideas…" className="w-full sm:w-56" />
            {anyFilter ? (
              <button onClick={() => setF({ season: [], lane: [], status: [], creator: [], pillar: [], topic: [], subtopic: [], tool: [] })} className="text-xs text-accent hover:underline flex items-center gap-1">
                <X size={12} /> Clear all
              </button>
            ) : null}
          </div>

          {selected.size > 0 ? (
            <div className="p-2.5 border-b border-border bg-accent/5 flex items-center gap-2 flex-wrap">
              <span className="text-xs text-muted">{selected.size} selected</span>
              {selected.size < total ? (
                <button onClick={selectAllMatching} className="text-xs text-accent hover:underline">
                  Select all {total}
                </button>
              ) : null}
              <Dropdown trigger={<Button size="sm" variant="secondary">Change status</Button>} align="left">
                {(close) => (
                  <div onClick={close} className="max-h-60 overflow-y-auto">
                    {UNIFIED_STATUSES.filter((s) => s !== "archived").map((s) => (
                      <MenuItem key={s} onClick={() => runBulk({ status: s })}>{titleCase(s)}</MenuItem>
                    ))}
                  </div>
                )}
              </Dropdown>
              <Dropdown trigger={<Button size="sm" variant="secondary"><Wrench size={14} /> Set tool</Button>} align="left">
                {(close) => (
                  <div onClick={close}>
                    {[...KNOWN_TOOLS, ...usedTools.filter((t) => !KNOWN_TOOLS.includes(t as never))].map((t) => (
                      <MenuItem key={t} onClick={() => runBulk({ tool: t })}>{t}</MenuItem>
                    ))}
                    <MenuItem tone="danger" onClick={() => runBulk({ tool: null })}>Clear tool</MenuItem>
                  </div>
                )}
              </Dropdown>
              {lookups.campaigns.length ? (
                <Dropdown trigger={<Button size="sm" variant="secondary"><Megaphone size={14} /> Add to campaign</Button>} align="left">
                  {(close) => (
                    <div onClick={close} className="max-h-60 overflow-y-auto">
                      {lookups.campaigns.map((c) => (
                        <MenuItem key={c.id} onClick={() => runBulk({ campaign_id: c.id })}>{c.label}</MenuItem>
                      ))}
                      <MenuItem tone="danger" onClick={() => runBulk({ campaign_id: null })}>Remove from campaign</MenuItem>
                    </div>
                  )}
                </Dropdown>
              ) : null}
              <Button size="sm" variant="secondary" onClick={() => runBulk({ status: "backlog" })}>
                <Bookmark size={14} /> Move to Backlog
              </Button>
              <Button size="sm" variant="secondary" onClick={() => runBulk({ archived_at: new Date().toISOString() }, true)}>
                <Archive size={14} /> Remove
              </Button>
              <button onClick={() => setSelected(new Set())} className="text-xs text-muted hover:text-fg ml-auto">
                Clear selection
              </button>
            </div>
          ) : null}

          <div className="overflow-x-auto">
            {pageRows.length === 0 ? (
              <EmptyState
                icon={<Layers size={24} />}
                title={hasAny ? "No matching ideas" : "No ideas yet"}
                description={hasAny ? "Try adjusting your search or filters." : "Add an idea or import your curriculum to fill the library."}
                action={<Button variant="primary" size="sm" onClick={() => setModal({ open: true, item: null })}><Plus size={14} /> Add Idea</Button>}
              />
            ) : (
              <table className="w-full min-w-[900px] text-sm">
                <thead>
                  <tr className="border-b border-border text-left">
                    <th className="w-8 pl-4 py-2.5"><Checkbox checked={allOnPageSelected} onChange={toggleSelectAll} /></th>
                    <th className="py-2.5 px-2"><SortHeader label="Idea" active={sort.key === "title"} direction={sort.dir} onClick={() => toggleSort("title")} /></th>
                    <th className="py-2.5 px-2 w-24"><SortHeader label="Added" active={sort.key === "created_at"} direction={sort.dir} onClick={() => toggleSort("created_at")} /></th>
                    <th className="py-2.5 px-2 w-40"><SortHeader label="Season" active={sort.key === "season"} direction={sort.dir} onClick={() => toggleSort("season")} /></th>
                    <th className="py-2.5 px-2 w-28"><SortHeader label="Lane" active={sort.key === "series_lane"} direction={sort.dir} onClick={() => toggleSort("series_lane")} /></th>
                    <th className="py-2.5 px-2 w-28">Tool</th>
                    <th className="py-2.5 px-2 w-28"><SortHeader label="Status" active={sort.key === "status"} direction={sort.dir} onClick={() => toggleSort("status")} /></th>
                    <th className="py-2.5 px-2 w-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((i) => (
                    <tr
                      key={i.id}
                      onClick={() => setSelectedId(i.id)}
                      className={`border-b border-border/60 hover:bg-card-2/50 transition-colors cursor-pointer ${detail?.id === i.id ? "bg-accent/8" : ""} ${selected.has(i.id) ? "bg-accent/5" : ""}`}
                    >
                      <td className="pl-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                        <Checkbox checked={selected.has(i.id)} onChange={() => toggleOne(i.id)} />
                      </td>
                      <td className="py-2.5 px-2">
                        <p className="text-fg font-medium line-clamp-2 max-w-md">{i.title}</p>
                        {i.subtopic_type ? <p className="text-[11px] text-faint mt-0.5">{i.subtopic_type}</p> : null}
                      </td>
                      <td className="py-2.5 px-2 text-muted text-xs whitespace-nowrap">{fmtDate(i.created_at)}</td>
                      <td className="py-2.5 px-2 text-muted text-xs">{i.season ?? "—"}</td>
                      <td className="py-2.5 px-2">{i.series_lane ? <Badge tone="violet">{i.series_lane}</Badge> : <span className="text-xs text-faint">—</span>}</td>
                      <td className="py-2.5 px-2" onClick={(e) => e.stopPropagation()}>
                        <ToolSelect
                          entity="content_ideas"
                          id={i.id}
                          value={i.tool}
                          path="/ideas"
                          extras={usedTools}
                        />
                      </td>
                      <td className="py-2.5 px-2"><Badge tone={statusMeta(i.status).tone}>{statusMeta(i.status).label}</Badge></td>
                      <td className="py-2.5 px-2" onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => createDraft(i)} title="Create draft from idea" className="text-faint hover:text-accent transition-colors">
                          <Clapperboard size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {total > 0 ? (
            <div className="p-3 border-t border-border">
              <Pagination page={safePage} pageCount={pageCount} onPage={(p) => setF({ page: p })} total={total} pageSize={pageSize} onPageSize={(n) => setF({ pageSize: n })} />
            </div>
          ) : null}
        </Card>

        {/* RIGHT — detail */}
        <div className="w-full xl:w-[360px] shrink-0">
          {detail ? (
            <Card className="p-5 space-y-4 cf-fade-in">
              <div className="flex items-start justify-between gap-2">
                <BookOpen size={20} className="text-accent shrink-0" />
                <Badge tone={statusMeta(detail.status).tone}>{statusMeta(detail.status).label}</Badge>
              </div>
              <p className="text-lg font-semibold text-fg leading-snug">{detail.title}</p>
              <div className="flex flex-wrap gap-1.5">
                {detail.tool ? <Badge tone={toolTone(detail.tool)}>{detail.tool}</Badge> : null}
                {detail.season ? <Badge tone="neutral">{detail.season}</Badge> : null}
                {detail.series_lane ? <Badge tone="violet">{detail.series_lane}</Badge> : null}
                {detail.subtopic_type ? <Badge tone="blue">{detail.subtopic_type}</Badge> : null}
                {detail.episode_code ? <Badge tone="neutral">{detail.episode_code}</Badge> : null}
              </div>
              {detail.angle ? <p className="text-sm text-muted leading-relaxed">{detail.angle}</p> : null}

              {detail.talking_points ? (
                <Section label="Key talking points">{detail.talking_points}</Section>
              ) : null}
              {detail.quran_anchors ? <Section label="Qur'an anchors">{detail.quran_anchors}</Section> : null}
              {detail.hadith_anchors ? <Section label="Hadith / Seerah anchors">{detail.hadith_anchors}</Section> : null}
              {detail.authenticity_note ? <Section label="Authenticity / caution">{detail.authenticity_note}</Section> : null}
              {detail.suggested_format ? <Section label="Suggested format">{detail.suggested_format}</Section> : null}
              {detail.pillar_id && lookups.map.pillar[detail.pillar_id] ? (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted">Pillar</span>
                  <span className="inline-flex items-center gap-1.5 text-fg">
                    <span className="h-2 w-2 rounded-full" style={{ background: lookups.map.pillarColor[detail.pillar_id] ?? "#7c5cff" }} />
                    <span className="truncate max-w-32">{lookups.map.pillar[detail.pillar_id]}</span>
                  </span>
                </div>
              ) : null}

              <div className="flex gap-2 pt-2 border-t border-border">
                <Button variant="primary" size="sm" className="flex-1" onClick={() => createDraft(detail)}>
                  <Clapperboard size={14} /> Create draft
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setModal({ open: true, item: detail })}>
                  <Pencil size={14} /> Edit
                </Button>
                <Button variant="secondary" size="icon" onClick={() => doArchive(detail.id)} title="Archive">
                  <Archive size={14} />
                </Button>
                <Button variant="danger" size="icon" onClick={() => doDelete(detail.id)} title="Delete">
                  <Trash2 size={14} />
                </Button>
              </div>
            </Card>
          ) : (
            <Card className="p-8">
              <EmptyState icon={<BookOpen size={22} />} title="No idea selected" description="Pick an idea from the table to see its details." />
            </Card>
          )}
        </div>
      </div>

      <IdeaFormModal open={modal.open} onClose={() => setModal({ open: false })} lookups={lookups} initial={modal.item} />
    </PageContainer>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wide text-faint mb-1">{label}</p>
      <p className="text-sm text-muted leading-relaxed whitespace-pre-wrap">{children}</p>
    </div>
  );
}
