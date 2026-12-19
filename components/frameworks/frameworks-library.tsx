"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  Archive,
  ArchiveRestore,
  Trash2,
  MoreHorizontal,
  Pencil,
  LayoutGrid,
  X,
  ListChecks,
  ExternalLink,
  Repeat,
  Sparkles,
  Clapperboard,
} from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SearchInput } from "@/components/ui/search";
import { CheckboxFilter, Pagination } from "@/components/ui/filters";
import { useUrlState } from "@/lib/hooks/use-url-state";
import { Tabs } from "@/components/ui/tabs";
import { PriorityPill } from "@/components/ui/status";
import { ScoreRing } from "@/components/ui/score-ring";
import { PlatformRow } from "@/components/ui/platform";
import { Dropdown, MenuItem, Drawer } from "@/components/ui/overlay";
import { EmptyState, toast } from "@/components/ui/feedback";
import { FrameworkFormModal } from "./framework-form-modal";
import { FrameworkSchematic, FRAMEWORK_TEMPLATES } from "./framework-schematic";
import { archiveRecord, restoreRecord, deleteRecord } from "@/server/actions/crud";
import {
  VISUAL_FRAMEWORK_TYPES,
  PLATFORMS,
  PLATFORM_META,
  type BadgeTone,
} from "@/lib/constants";
import { titleCase, compactNumber, domainFromUrl } from "@/lib/utils";
import type { VisualFramework } from "@/lib/types";
import type { Lookups } from "@/server/queries";

type SortKey = "performance" | "usage" | "name";

const SORT_TABS = [
  { value: "performance", label: "Top performing" },
  { value: "usage", label: "Most used" },
  { value: "name", label: "A–Z" },
];

const DIFFICULTIES = ["easy", "medium", "hard"] as const;
const DIFFICULTY_TONE: Record<string, BadgeTone> = {
  easy: "green",
  medium: "amber",
  hard: "red",
};

/** Parse an example URL into a readable "creator" label: a leading @handle from the
 *  path if present, otherwise the bare domain. */
function exampleLabel(url: string): { primary: string; domain: string } {
  const domain = domainFromUrl(url) || url;
  try {
    const u = new URL(url);
    const seg = u.pathname.split("/").filter(Boolean);
    const handleSeg = seg.find((s) => s.startsWith("@")) ?? (seg[0]?.startsWith("@") ? seg[0] : null);
    if (handleSeg) return { primary: handleSeg, domain };
    // LinkedIn profile path: /in/<handle>
    if (seg[0]?.toLowerCase() === "in" && seg[1]) return { primary: `@${seg[1]}`, domain };
    // Tag pages render as "#tag"; search/listing pages fall back to the bare domain.
    if (seg[0]?.toLowerCase() === "explore" && seg[1]?.toLowerCase() === "tags" && seg[2]) {
      return { primary: `#${seg[2]}`, domain };
    }
    const NON_HANDLE = ["watch", "shorts", "reel", "reels", "p", "video", "videos", "status", "results", "search", "explore", "tags", "in"];
    if (seg[0] && !NON_HANDLE.includes(seg[0].toLowerCase())) {
      return { primary: `@${seg[0]}`, domain };
    }
  } catch {
    /* fall through to domain */
  }
  return { primary: domain, domain };
}

/** Deterministic gradient from a framework type for the card header. */
function headerGradient(type: string): string {
  const map: Record<string, string> = {
    talking_head: "linear-gradient(135deg, #7c5cff 0%, #4f46e5 100%)",
    green_screen: "linear-gradient(135deg, #10b981 0%, #0d9488 100%)",
    screen_recording: "linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)",
    carousel: "linear-gradient(135deg, #e1306c 0%, #a21caf 100%)",
    tutorial: "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
    news_reaction: "linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)",
    b_roll_voiceover: "linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)",
    split_screen: "linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)",
    text_overlay: "linear-gradient(135deg, #2dd4bf 0%, #0d9488 100%)",
    interview: "linear-gradient(135deg, #fb923c 0%, #ea580c 100%)",
    other: "linear-gradient(135deg, #64748b 0%, #475569 100%)",
  };
  return map[type] ?? map.other;
}

export function FrameworksLibrary({
  rows: initialRows,
  lookups: _lookups,
  openNew = false,
}: {
  rows: VisualFramework[];
  lookups: Lookups;
  openNew?: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialRows);
  const [uf, setUf] = useUrlState({
    q: "",
    type: [] as string[],
    difficulty: [] as string[],
    platform: [] as string[],
    archived: false as boolean,
    sort: "performance",
    page: 1,
    pageSize: 24,
  });
  const { q, type: typeF, difficulty: difficultyF, platform: platformF, archived: showArchived, page, pageSize } = uf;
  const sort = uf.sort as SortKey;
  const [modal, setModal] = useState<{ open: boolean; item?: VisualFramework | null }>({ open: openNew });
  const [drawerId, setDrawerId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    let list = rows.filter((f) => (showArchived ? Boolean(f.archived_at) : !f.archived_at));
    if (q.trim()) {
      const needle = q.toLowerCase();
      list = list.filter(
        (f) =>
          f.name.toLowerCase().includes(needle) ||
          (f.description ?? "").toLowerCase().includes(needle) ||
          (f.best_for ?? "").toLowerCase().includes(needle) ||
          f.tags.some((t) => t.toLowerCase().includes(needle)),
      );
    }
    if (typeF.length) list = list.filter((f) => typeF.includes(f.framework_type));
    if (difficultyF.length) list = list.filter((f) => difficultyF.includes(f.difficulty));
    if (platformF.length)
      list = list.filter((f) => f.platform_fit.some((p) => platformF.includes(p)));

    list = [...list].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "usage") return b.usage_count - a.usage_count;
      return (b.performance_score ?? -1) - (a.performance_score ?? -1);
    });
    return list;
  }, [rows, showArchived, q, typeF, difficultyF, platformF, sort]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(Math.max(1, page), pageCount);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const activeCount = useMemo(() => rows.filter((f) => !f.archived_at).length, [rows]);
  const archivedCount = rows.length - activeCount;
  const drawerItem = drawerId ? rows.find((f) => f.id === drawerId) ?? null : null;

  async function doArchive(id: string, restore = false) {
    setRows((prev) =>
      prev.map((f) =>
        f.id === id ? { ...f, archived_at: restore ? null : new Date().toISOString() } : f,
      ),
    );
    if (restore) await restoreRecord("visual_frameworks", id, "/frameworks");
    else await archiveRecord("visual_frameworks", id, "/frameworks");
    toast(restore ? "Restored" : "Archived");
    router.refresh();
  }
  async function doDelete(id: string) {
    setRows((prev) => prev.filter((f) => f.id !== id));
    if (drawerId === id) setDrawerId(null);
    await deleteRecord("visual_frameworks", id, "/frameworks");
    toast("Deleted");
    router.refresh();
  }

  const hasFilters = Boolean(typeF.length || difficultyF.length || platformF.length || q.trim());

  return (
    <PageContainer>
      <PageHeader
        title="Visual Frameworks Library"
        subtitle="Reusable content formats and structures — talking head, green screen, carousels, and more."
        icon={<LayoutGrid size={18} />}
        actions={
          <Button variant="primary" onClick={() => setModal({ open: true, item: null })}>
            <Plus size={16} /> Add Framework
          </Button>
        }
      />

      <Card className="p-3">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <Tabs
              tabs={SORT_TABS}
              value={sort}
              onChange={(v) => setUf({ sort: v })}
              size="sm"
            />
            <div className="flex-1" />
            <SearchInput
              value={q}
              onChange={(v) => setUf({ q: v })}
              placeholder="Search frameworks…"
              className="w-full sm:w-64"
            />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] text-faint flex items-center gap-1 mr-1">
              <ListChecks size={13} /> Filters
            </span>
            <CheckboxFilter
              label="Type"
              options={VISUAL_FRAMEWORK_TYPES.map((t) => ({ value: t, label: titleCase(t) }))}
              selected={typeF}
              onChange={(v) => setUf({ type: v })}
            />
            <CheckboxFilter
              label="Difficulty"
              options={DIFFICULTIES.map((d) => ({ value: d, label: titleCase(d) }))}
              selected={difficultyF}
              onChange={(v) => setUf({ difficulty: v })}
            />
            <CheckboxFilter
              label="Platform"
              options={PLATFORMS.map((p) => ({ value: p, label: PLATFORM_META[p].label }))}
              selected={platformF}
              onChange={(v) => setUf({ platform: v })}
            />
            <button
              onClick={() => setUf({ archived: !showArchived })}
              className={
                "text-xs flex items-center gap-1 px-2 py-1 rounded-md border " +
                (showArchived
                  ? "border-accent/40 text-accent bg-accent/8"
                  : "border-border text-muted hover:text-fg")
              }
            >
              <Archive size={12} /> {showArchived ? "Showing archived" : "Archived"}
              {archivedCount ? ` (${archivedCount})` : ""}
            </button>
            {hasFilters ? (
              <button
                onClick={() => setUf({ type: [], difficulty: [], platform: [], q: "" })}
                className="text-xs text-accent hover:underline flex items-center gap-1"
              >
                <X size={12} /> Clear all
              </button>
            ) : null}
          </div>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={<LayoutGrid size={24} />}
            title={hasFilters ? "No matching frameworks" : showArchived ? "No archived frameworks" : "No frameworks yet"}
            description={
              hasFilters
                ? "Try adjusting your search or filters."
                : "Add your first reusable visual format to get started."
            }
            action={
              !hasFilters && !showArchived ? (
                <Button variant="primary" size="sm" onClick={() => setModal({ open: true, item: null })}>
                  <Plus size={14} /> Add Framework
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {pageRows.map((f) => (
            <div
              key={f.id}
              role="button"
              tabIndex={0}
              onClick={() => setDrawerId(f.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setDrawerId(f.id);
                }
              }}
              className="cf-card text-left overflow-hidden flex flex-col hover:border-border-strong transition-colors group cf-fade-in"
            >
              {/* Header block — layout schematic on a subtle gradient wash */}
              <div className="relative aspect-video w-full overflow-hidden border-b border-border bg-panel">
                <div
                  className="absolute inset-0 opacity-20"
                  style={{ background: headerGradient(f.framework_type) }}
                />
                <div className="absolute inset-0 flex items-center justify-center py-2.5">
                  <div className="h-full aspect-[9/16]">
                    <FrameworkSchematic type={f.framework_type} size="sm" />
                  </div>
                </div>
                <div className="absolute top-2 left-2">
                  <Badge tone="violet">{titleCase(f.framework_type)}</Badge>
                </div>
                <div className="absolute top-2 right-2">
                  <Badge tone={DIFFICULTY_TONE[f.difficulty] ?? "neutral"}>
                    {titleCase(f.difficulty)}
                  </Badge>
                </div>
              </div>
              {/* Body */}
              <div className="p-3 flex flex-col gap-2 flex-1">
                <h3 className="font-semibold text-fg leading-tight line-clamp-1">{f.name}</h3>
                {f.description ? (
                  <p className="text-xs text-muted line-clamp-2">{f.description}</p>
                ) : (
                  <p className="text-xs text-faint italic">No description</p>
                )}
                {f.best_for ? (
                  <p className="text-[11px] text-faint line-clamp-1">Best for: {f.best_for}</p>
                ) : null}
                <div className="mt-auto pt-1">
                  {f.platform_fit.length ? (
                    <PlatformRow platforms={f.platform_fit} size={16} max={5} />
                  ) : (
                    <span className="text-[11px] text-faint">No platforms set</span>
                  )}
                </div>
              </div>
              {/* Footer */}
              <div
                className="px-3 py-2 border-t border-border flex items-center gap-3"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="inline-flex shrink-0">
                  <ScoreRing value={f.performance_score} size={30} stroke={3} />
                </div>
                <span className="text-[11px] text-muted flex items-center gap-1">
                  <Repeat size={12} /> {compactNumber(f.usage_count)} uses
                </span>
                <span
                  className={
                    "text-[11px] flex items-center gap-1 " +
                    (f.example_urls.length ? "text-accent" : "text-faint")
                  }
                  title={`${f.example_urls.length} example link${f.example_urls.length === 1 ? "" : "s"}`}
                >
                  <Clapperboard size={12} /> {f.example_urls.length}
                </span>
                <div className="ml-auto">
                  <Dropdown
                    trigger={
                      <span className="h-7 w-7 rounded-md flex items-center justify-center text-faint hover:text-fg hover:bg-card-2">
                        <MoreHorizontal size={16} />
                      </span>
                    }
                  >
                    {(close) => (
                      <div onClick={close}>
                        <MenuItem icon={<Pencil size={14} />} onClick={() => setModal({ open: true, item: f })}>
                          Edit
                        </MenuItem>
                        {f.archived_at ? (
                          <MenuItem icon={<ArchiveRestore size={14} />} onClick={() => doArchive(f.id, true)}>
                            Restore
                          </MenuItem>
                        ) : (
                          <MenuItem icon={<Archive size={14} />} onClick={() => doArchive(f.id)}>
                            Archive
                          </MenuItem>
                        )}
                        <MenuItem icon={<Trash2 size={14} />} tone="danger" onClick={() => doDelete(f.id)}>
                          Delete
                        </MenuItem>
                      </div>
                    )}
                  </Dropdown>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4">
          <Pagination page={safePage} pageCount={pageCount} onPage={(p) => setUf({ page: p })} total={filtered.length} pageSize={pageSize} onPageSize={(n) => setUf({ pageSize: n })} />
        </div>
        </>
      )}

      {/* Detail drawer */}
      <Drawer
        open={Boolean(drawerItem)}
        onClose={() => setDrawerId(null)}
        title={drawerItem?.name ?? "Framework"}
        width="max-w-xl"
      >
        {drawerItem ? (
          <div className="p-5 space-y-5">
            <div className="flex items-center gap-2">
              <Badge tone="violet">{titleCase(drawerItem.framework_type)}</Badge>
              <Badge tone={DIFFICULTY_TONE[drawerItem.difficulty] ?? "neutral"}>
                {titleCase(drawerItem.difficulty)}
              </Badge>
            </div>

            {drawerItem.description ? (
              <p className="text-sm text-muted leading-relaxed">{drawerItem.description}</p>
            ) : null}

            {/* Template layout: schematic + labeled zones */}
            {(() => {
              const tpl = FRAMEWORK_TEMPLATES[drawerItem.framework_type] ?? FRAMEWORK_TEMPLATES.other;
              return (
                <div>
                  <h4 className="text-xs font-semibold text-fg uppercase tracking-wide mb-2">
                    Template layout
                  </h4>
                  <div className="cf-card p-4 flex flex-col sm:flex-row gap-4">
                    <div className="shrink-0 mx-auto sm:mx-0 w-[150px] aspect-[9/16] rounded-lg bg-panel">
                      <FrameworkSchematic type={drawerItem.framework_type} size="lg" showLabels />
                    </div>
                    <div className="flex-1 min-w-0 space-y-3">
                      <p className="text-xs text-muted leading-relaxed">{tpl.blurb}</p>
                      <ul className="space-y-2">
                        {tpl.zones.map((z, i) => (
                          <li key={i} className="flex gap-2.5 text-sm">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                            <span className="min-w-0">
                              <span className="text-fg font-medium">{z.label}</span>
                              {z.hint ? (
                                <span className="block text-[11px] text-faint leading-snug">{z.hint}</span>
                              ) : null}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="grid grid-cols-3 gap-3">
              <div className="cf-card p-3 flex flex-col items-center gap-1">
                <ScoreRing value={drawerItem.performance_score} size={48} stroke={4} />
                <span className="text-[11px] text-faint">Performance</span>
              </div>
              <div className="cf-card p-3 flex flex-col items-center justify-center gap-1">
                <span className="text-2xl font-semibold text-fg tabular-nums">
                  {compactNumber(drawerItem.usage_count)}
                </span>
                <span className="text-[11px] text-faint">Times used</span>
              </div>
              <div className="cf-card p-3 flex flex-col items-center justify-center gap-1">
                <PriorityPill priority={drawerItem.effort} />
                <span className="text-[11px] text-faint">Effort</span>
              </div>
            </div>

            {drawerItem.steps.length ? (
              <div>
                <h4 className="text-xs font-semibold text-fg uppercase tracking-wide mb-2">Steps</h4>
                <ol className="space-y-2">
                  {drawerItem.steps.map((s, i) => (
                    <li key={i} className="flex gap-3 text-sm text-muted">
                      <span className="h-5 w-5 shrink-0 rounded-full bg-accent/15 text-accent text-[11px] font-semibold flex items-center justify-center">
                        {i + 1}
                      </span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}

            {drawerItem.best_for ? (
              <div>
                <h4 className="text-xs font-semibold text-fg uppercase tracking-wide mb-1">Best for</h4>
                <p className="text-sm text-muted">{drawerItem.best_for}</p>
              </div>
            ) : null}

            {drawerItem.platform_fit.length ? (
              <div>
                <h4 className="text-xs font-semibold text-fg uppercase tracking-wide mb-2">Platform fit</h4>
                <PlatformRow platforms={drawerItem.platform_fit} size={20} max={9} />
              </div>
            ) : null}

            {/* Featured examples — creators who use this format */}
            <div>
              <h4 className="text-xs font-semibold text-fg uppercase tracking-wide mb-2">
                Featured examples
                {drawerItem.example_urls.length ? (
                  <span className="ml-1.5 text-accent normal-case">({drawerItem.example_urls.length})</span>
                ) : null}
              </h4>
              {drawerItem.example_urls.length ? (
                <ul className="space-y-1.5">
                  {drawerItem.example_urls.map((u, i) => {
                    const { primary, domain } = exampleLabel(u);
                    return (
                      <li key={i}>
                        <a
                          href={u}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group flex items-center gap-2.5 rounded-md border border-border bg-card-2 px-3 py-2 hover:border-border-strong transition-colors"
                        >
                          <span className="h-7 w-7 shrink-0 rounded-md bg-accent/12 text-accent flex items-center justify-center text-[11px] font-semibold uppercase">
                            {domain.slice(0, 2)}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm text-fg truncate group-hover:text-accent transition-colors">
                              {primary}
                            </span>
                            <span className="block text-[11px] text-faint truncate">{domain}</span>
                          </span>
                          <ExternalLink size={14} className="shrink-0 text-faint group-hover:text-accent transition-colors" />
                        </a>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-xs text-faint italic rounded-md border border-dashed border-border px-3 py-2.5">
                  Add example URLs in Edit to see creators who use this format.
                </p>
              )}
            </div>

            {drawerItem.tags.length ? (
              <div className="flex flex-wrap gap-1.5">
                {drawerItem.tags.map((t) => (
                  <Badge key={t} tone="neutral">
                    {t}
                  </Badge>
                ))}
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
              <Link href="/mashup">
                <Button variant="primary" size="sm">
                  <Sparkles size={14} /> Use in Mashup Builder
                </Button>
              </Link>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setModal({ open: true, item: drawerItem });
                }}
              >
                <Pencil size={14} /> Edit
              </Button>
              {drawerItem.archived_at ? (
                <Button variant="secondary" size="sm" onClick={() => doArchive(drawerItem.id, true)}>
                  <ArchiveRestore size={14} /> Restore
                </Button>
              ) : (
                <Button variant="secondary" size="sm" onClick={() => doArchive(drawerItem.id)}>
                  <Archive size={14} /> Archive
                </Button>
              )}
              <Button variant="danger" size="sm" onClick={() => doDelete(drawerItem.id)}>
                <Trash2 size={14} /> Delete
              </Button>
            </div>
          </div>
        ) : null}
      </Drawer>

      <FrameworkFormModal
        open={modal.open}
        onClose={() => setModal({ open: false })}
        initial={modal.item}
      />
    </PageContainer>
  );
}
