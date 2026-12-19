"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Archive,
  ArchiveRestore,
  Trash2,
  MoreHorizontal,
  Pencil,
  TrendingUp,
  ExternalLink,
  Sparkles,
  X,
  ListChecks,
  RefreshCw,
} from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SearchInput } from "@/components/ui/search";
import { Field, Input, Textarea, Select, TagInput, Checkbox } from "@/components/ui/form";
import { CheckboxFilter, SortHeader, Pagination } from "@/components/ui/filters";
import { useUrlState } from "@/lib/hooks/use-url-state";
import { TrendStatusPill, PriorityPill } from "@/components/ui/status";
import { ScoreRing } from "@/components/ui/score-ring";
import { PlatformBadge } from "@/components/ui/platform";
import { Dropdown, MenuItem, Modal } from "@/components/ui/overlay";
import { EmptyState, Progress, toast, Spinner } from "@/components/ui/feedback";
import {
  createRecord,
  updateRecord,
  archiveRecord,
  restoreRecord,
  deleteRecord,
  bulkAction,
} from "@/server/actions/crud";
import {
  TREND_STATUSES,
  PLATFORMS,
  PLATFORM_META,
  PRIORITY_LEVELS,
  type Platform,
  type TrendStatus,
  type Priority,
} from "@/lib/constants";
import { titleCase } from "@/lib/utils";
import { format } from "date-fns";
import type { Trend } from "@/lib/types";
import type { Lookups } from "@/server/queries";

const PATH = "/trends";

type SortKey = "title" | "category" | "impact" | "momentum" | "relevance_score" | "status" | "detected_at";

export function TrendsBoard({
  trends: initialTrends,
  lookups,
  openNew = false,
}: {
  trends: Trend[];
  lookups: Lookups;
  openNew?: boolean;
}) {
  const router = useRouter();
  const [trends, setTrends] = useState(initialTrends);
  const [f, setF] = useUrlState({
    q: "",
    category: [] as string[],
    platform: [] as string[],
    status: [] as string[],
    impact: [] as string[],
    archived: false as boolean,
    sort: "relevance_score",
    dir: "desc",
    page: 1,
    pageSize: 25,
  });
  const { q, category: categoryF, platform: platformF, status: statusF, impact: impactF, archived: showArchived, page, pageSize } = f;
  const sort = { key: f.sort as SortKey, dir: f.dir as "asc" | "desc" };
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modal, setModal] = useState<{ open: boolean; item?: Trend | null }>({ open: openNew });
  const [refreshing, setRefreshing] = useState(false);

  async function refreshFromSources() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/trends/refresh", { method: "POST" });
      const data = await res.json();
      if (data?.ok) {
        const added = data.added ?? 0;
        const skipped = data.skipped ?? 0;
        toast(`Added ${added} new signal${added === 1 ? "" : "s"}${skipped ? `, ${skipped} already tracked` : ""}`);
        router.refresh();
      } else {
        toast(data?.error || "Refresh failed", "error");
      }
    } catch {
      toast("Refresh failed", "error");
    } finally {
      setRefreshing(false);
    }
  }

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const t of trends) if (t.category) set.add(t.category);
    return Array.from(set).sort();
  }, [trends]);

  function toggleSort(key: SortKey) {
    setF({ sort: key, dir: sort.key === key ? (sort.dir === "asc" ? "desc" : "asc") : "desc" });
  }

  const filtered = useMemo(() => {
    let rows = trends.filter((t) => (showArchived ? Boolean(t.archived_at) : !t.archived_at));
    if (q.trim()) {
      const needle = q.toLowerCase();
      rows = rows.filter(
        (t) =>
          t.title.toLowerCase().includes(needle) ||
          (t.summary ?? "").toLowerCase().includes(needle) ||
          (t.source ?? "").toLowerCase().includes(needle) ||
          (t.category ?? "").toLowerCase().includes(needle) ||
          t.tags.some((x) => x.toLowerCase().includes(needle)),
      );
    }
    if (categoryF.length) rows = rows.filter((t) => t.category && categoryF.includes(t.category));
    if (platformF.length) rows = rows.filter((t) => t.platform && platformF.includes(t.platform));
    if (statusF.length) rows = rows.filter((t) => statusF.includes(t.status));
    if (impactF.length) rows = rows.filter((t) => impactF.includes(t.impact));

    const dir = sort.dir === "asc" ? 1 : -1;
    rows = [...rows].sort((a, b) => {
      const av = a[sort.key] ?? "";
      const bv = b[sort.key] ?? "";
      if (typeof av === "number" || typeof bv === "number") return ((Number(av) || 0) - (Number(bv) || 0)) * dir;
      return String(av).localeCompare(String(bv)) * dir;
    });
    return rows;
  }, [trends, q, categoryF, platformF, statusF, impactF, showArchived, sort.key, sort.dir]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(Math.max(1, page), pageCount);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const allOnPageSelected = pageRows.length > 0 && pageRows.every((r) => selected.has(r.id));

  const selectedTrend = useMemo(() => {
    const id = selectedId ?? pageRows[0]?.id ?? null;
    return trends.find((t) => t.id === id) ?? null;
  }, [trends, selectedId, pageRows]);

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function toggleSelectAll() {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) pageRows.forEach((r) => next.delete(r.id));
      else pageRows.forEach((r) => next.add(r.id));
      return next;
    });
  }

  async function doArchive(id: string, restore = false) {
    setTrends((prev) =>
      prev.map((t) => (t.id === id ? { ...t, archived_at: restore ? null : new Date().toISOString() } : t)),
    );
    if (restore) await restoreRecord("trends", id, PATH);
    else await archiveRecord("trends", id, PATH);
    toast(restore ? "Restored" : "Archived");
    router.refresh();
  }
  async function doDelete(id: string) {
    setTrends((prev) => prev.filter((t) => t.id !== id));
    if (selectedId === id) setSelectedId(null);
    await deleteRecord("trends", id, PATH);
    toast("Deleted");
    router.refresh();
  }
  async function updateStatus(id: string, status: TrendStatus) {
    setTrends((prev) => prev.map((t) => (t.id === id ? { ...t, status } : t)));
    await updateRecord("trends", id, { status }, PATH);
    toast("Status updated");
    router.refresh();
  }
  async function runBulk(patch: Record<string, unknown>, label: string) {
    const ids = [...selected];
    if (!ids.length) return;
    setTrends((prev) => prev.map((t) => (selected.has(t.id) ? { ...t, ...patch } : t)));
    await bulkAction("trends", ids, patch, PATH);
    toast(`${ids.length} ${label}`);
    setSelected(new Set());
    router.refresh();
  }
  async function createFromOpportunity(trend: Trend, opportunity: string) {
    await createRecord(
      "content_items",
      { title: opportunity, trend_id: trend.id, status: "idea", pillar_id: null },
      "/content",
      opportunity,
    );
    toast("Added to library");
  }

  const hasFilters = categoryF.length || platformF.length || statusF.length || impactF.length;

  return (
    <PageContainer>
      <PageHeader
        title="Trends / Market Signals"
        subtitle="Spot opportunities early. Track what's moving and turn signals into content."
        icon={<TrendingUp size={18} />}
        actions={
          <>
            <Button variant="secondary" onClick={refreshFromSources} disabled={refreshing}>
              <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
              {refreshing ? "Refreshing…" : "Refresh from sources"}
            </Button>
            <Button variant="primary" onClick={() => setModal({ open: true, item: null })}>
              <Plus size={16} /> Add Signal
            </Button>
          </>
        }
      />

      <div className="flex flex-col xl:flex-row gap-4">
        {/* LEFT: table */}
        <Card className="overflow-hidden flex-1 min-w-0">
          {/* Toolbar */}
          <div className="p-3 border-b border-border flex flex-col gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] text-faint flex items-center gap-1 mr-1">
                <ListChecks size={13} /> Filters
              </span>
              <CheckboxFilter
                label="Category"
                options={categories.map((c) => ({ value: c, label: c }))}
                selected={categoryF}
                onChange={(v) => setF({ category: v })}
              />
              <CheckboxFilter
                label="Platform"
                options={PLATFORMS.map((p) => ({ value: p, label: PLATFORM_META[p].label }))}
                selected={platformF}
                onChange={(v) => setF({ platform: v })}
              />
              <CheckboxFilter
                label="Status"
                options={TREND_STATUSES.map((s) => ({ value: s, label: titleCase(s) }))}
                selected={statusF}
                onChange={(v) => setF({ status: v })}
              />
              <CheckboxFilter
                label="Impact"
                options={PRIORITY_LEVELS.map((p) => ({ value: p, label: titleCase(p) }))}
                selected={impactF}
                onChange={(v) => setF({ impact: v })}
              />
              <div className="flex-1" />
              <Checkbox checked={showArchived} onChange={(v) => setF({ archived: v })} label="Archived" />
              {hasFilters ? (
                <button
                  onClick={() => setF({ category: [], platform: [], status: [], impact: [] })}
                  className="text-xs text-accent hover:underline flex items-center gap-1"
                >
                  <X size={12} /> Clear
                </button>
              ) : null}
            </div>
            <SearchInput value={q} onChange={(v) => setF({ q: v })} placeholder="Search signals…" />
          </div>

          {/* Bulk bar */}
          {selected.size > 0 ? (
            <div className="px-3 py-2 bg-accent/8 border-b border-accent/20 flex items-center gap-2 flex-wrap">
              <span className="text-xs font-medium text-fg">{selected.size} selected</span>
              <div className="h-4 w-px bg-border mx-1" />
              <Dropdown trigger={<Button size="sm" variant="secondary">Change status</Button>} align="left">
                {(close) => (
                  <div onClick={close} className="max-h-60 overflow-y-auto">
                    {TREND_STATUSES.map((s) => (
                      <MenuItem key={s} onClick={() => runBulk({ status: s }, `set to ${titleCase(s)}`)}>
                        {titleCase(s)}
                      </MenuItem>
                    ))}
                  </div>
                )}
              </Dropdown>
              <Button size="sm" variant="secondary" onClick={() => runBulk({ archived_at: new Date().toISOString() }, "archived")}>
                <Archive size={14} /> Archive
              </Button>
              <Button size="sm" variant="secondary" onClick={() => runBulk({ archived_at: null }, "restored")}>
                <ArchiveRestore size={14} /> Restore
              </Button>
              <button onClick={() => setSelected(new Set())} className="text-xs text-muted hover:text-fg ml-auto">
                Clear selection
              </button>
            </div>
          ) : null}

          {/* Table */}
          <div className="overflow-x-auto">
            {pageRows.length === 0 ? (
              <EmptyState
                icon={<TrendingUp size={24} />}
                title={q || hasFilters ? "No matching signals" : showArchived ? "No archived signals" : "No trends yet"}
                description={
                  q || hasFilters
                    ? "Try adjusting your search or filters."
                    : "Add your first market signal to start spotting opportunities."
                }
                action={
                  !showArchived ? (
                    <Button variant="primary" size="sm" onClick={() => setModal({ open: true, item: null })}>
                      <Plus size={14} /> Add Signal
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <table className="w-full min-w-[860px] text-sm">
                <thead>
                  <tr className="border-b border-border text-left">
                    <th className="w-10 pl-4 py-2.5">
                      <Checkbox checked={allOnPageSelected} onChange={toggleSelectAll} />
                    </th>
                    <th className="py-2.5 px-2"><SortHeader label="Signal" active={sort.key === "title"} direction={sort.dir} onClick={() => toggleSort("title")} /></th>
                    <th className="py-2.5 px-2 w-32"><SortHeader label="Category" active={sort.key === "category"} direction={sort.dir} onClick={() => toggleSort("category")} /></th>
                    <th className="py-2.5 px-2 w-20">Platform</th>
                    <th className="py-2.5 px-2 w-20"><SortHeader label="Impact" active={sort.key === "impact"} direction={sort.dir} onClick={() => toggleSort("impact")} /></th>
                    <th className="py-2.5 px-2 w-28"><SortHeader label="Momentum" active={sort.key === "momentum"} direction={sort.dir} onClick={() => toggleSort("momentum")} /></th>
                    <th className="py-2.5 px-2 w-20"><SortHeader label="Relevance" active={sort.key === "relevance_score"} direction={sort.dir} onClick={() => toggleSort("relevance_score")} align="center" /></th>
                    <th className="py-2.5 px-2 w-32"><SortHeader label="Status" active={sort.key === "status"} direction={sort.dir} onClick={() => toggleSort("status")} /></th>
                    <th className="py-2.5 px-2 w-24"><SortHeader label="Detected" active={sort.key === "detected_at"} direction={sort.dir} onClick={() => toggleSort("detected_at")} /></th>
                    <th className="py-2.5 px-2 w-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((t) => {
                    const isActive = selectedTrend?.id === t.id;
                    return (
                      <tr
                        key={t.id}
                        onClick={() => setSelectedId(t.id)}
                        className={`border-b border-border/60 hover:bg-card-2/50 transition-colors cursor-pointer group ${isActive ? "bg-accent/8" : ""}`}
                      >
                        <td className="pl-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                          <Checkbox checked={selected.has(t.id)} onChange={() => toggleSelect(t.id)} />
                        </td>
                        <td className="py-2.5 px-2">
                          <p className="text-fg font-medium truncate max-w-xs">{t.title}</p>
                          {t.source ? <p className="text-xs text-faint truncate max-w-xs">{t.source}</p> : null}
                        </td>
                        <td className="py-2.5 px-2">
                          {t.category ? <Badge tone="neutral">{t.category}</Badge> : <span className="text-xs text-faint">—</span>}
                        </td>
                        <td className="py-2.5 px-2">
                          {t.platform ? <PlatformBadge platform={t.platform} size={18} /> : <span className="text-xs text-faint">—</span>}
                        </td>
                        <td className="py-2.5 px-2"><PriorityPill priority={t.impact} /></td>
                        <td className="py-2.5 px-2">
                          {t.momentum != null ? (
                            <div className="flex items-center gap-2">
                              <Progress value={t.momentum} tone="accent" className="w-14" />
                              <span className="text-xs text-muted tabular-nums w-7">{t.momentum}</span>
                            </div>
                          ) : (
                            <span className="text-xs text-faint">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <div className="inline-flex"><ScoreRing value={t.relevance_score} size={34} stroke={3} /></div>
                        </td>
                        <td className="py-2.5 px-2"><TrendStatusPill status={t.status} /></td>
                        <td className="py-2.5 px-2 text-xs text-muted">
                          {t.detected_at ? format(new Date(t.detected_at), "MMM d") : <span className="text-faint">—</span>}
                        </td>
                        <td className="py-2.5 px-2" onClick={(e) => e.stopPropagation()}>
                          <Dropdown trigger={<button className="h-7 w-7 rounded-md flex items-center justify-center text-faint hover:text-fg hover:bg-card-2 opacity-0 group-hover:opacity-100"><MoreHorizontal size={16} /></button>}>
                            {(close) => (
                              <div onClick={close}>
                                <MenuItem icon={<Pencil size={14} />} onClick={() => setModal({ open: true, item: t })}>Edit</MenuItem>
                                {t.archived_at ? (
                                  <MenuItem icon={<ArchiveRestore size={14} />} onClick={() => doArchive(t.id, true)}>Restore</MenuItem>
                                ) : (
                                  <MenuItem icon={<Archive size={14} />} onClick={() => doArchive(t.id)}>Archive</MenuItem>
                                )}
                                <MenuItem icon={<Trash2 size={14} />} tone="danger" onClick={() => doDelete(t.id)}>Delete</MenuItem>
                              </div>
                            )}
                          </Dropdown>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {filtered.length > 0 ? (
            <div className="p-3 border-t border-border">
              <Pagination page={safePage} pageCount={pageCount} onPage={(p) => setF({ page: p })} total={filtered.length} pageSize={pageSize} onPageSize={(n) => setF({ pageSize: n })} />
            </div>
          ) : null}
        </Card>

        {/* RIGHT: detail panel */}
        <div className="xl:w-[380px] xl:shrink-0">
          <TrendDetailPanel
            trend={selectedTrend}
            onStatusChange={updateStatus}
            onEdit={(t) => setModal({ open: true, item: t })}
            onArchive={(t) => doArchive(t.id, Boolean(t.archived_at))}
            onCreateContent={createFromOpportunity}
          />
        </div>
      </div>

      <TrendFormModal
        open={modal.open}
        onClose={() => setModal({ open: false })}
        initial={modal.item}
        onSaved={(row, editing) => {
          setTrends((prev) => (editing ? prev.map((t) => (t.id === row.id ? row : t)) : [row, ...prev]));
          setSelectedId(row.id);
        }}
      />
    </PageContainer>
  );
}

function TrendDetailPanel({
  trend,
  onStatusChange,
  onEdit,
  onArchive,
  onCreateContent,
}: {
  trend: Trend | null;
  onStatusChange: (id: string, status: TrendStatus) => void;
  onEdit: (t: Trend) => void;
  onArchive: (t: Trend) => void;
  onCreateContent: (t: Trend, opportunity: string) => void;
}) {
  if (!trend) {
    return (
      <Card className="h-full">
        <EmptyState icon={<Sparkles size={22} />} title="No signal selected" description="Select a trend from the list to see details and opportunities." />
      </Card>
    );
  }
  return (
    <Card className="p-4 space-y-5 xl:sticky xl:top-4">
      <div>
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          {trend.category ? <Badge tone="neutral">{trend.category}</Badge> : null}
          {trend.platform ? <PlatformBadge platform={trend.platform} size={18} /> : null}
          <PriorityPill priority={trend.impact} />
        </div>
        <h2 className="text-base font-semibold text-fg leading-snug">{trend.title}</h2>
        <div className="flex items-center gap-2 mt-1 text-xs text-muted">
          {trend.source ? <span>{trend.source}</span> : null}
          {trend.url ? (
            <a href={trend.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-accent hover:underline">
              <ExternalLink size={12} /> Open
            </a>
          ) : null}
        </div>
      </div>

      <Field label="Status">
        <Select value={trend.status} onChange={(e) => onStatusChange(trend.id, e.target.value as TrendStatus)}>
          {TREND_STATUSES.map((s) => (
            <option key={s} value={s}>
              {titleCase(s)}
            </option>
          ))}
        </Select>
      </Field>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-border bg-card-2 p-3 flex items-center gap-3">
          <ScoreRing value={trend.relevance_score} size={42} stroke={4} />
          <div>
            <p className="text-[11px] text-faint">Relevance</p>
            <p className="text-sm font-medium text-fg">{trend.relevance_score ?? "—"}</p>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card-2 p-3">
          <p className="text-[11px] text-faint mb-1">Momentum</p>
          <p className="text-sm font-medium text-fg mb-1.5">{trend.momentum ?? "—"}{trend.momentum != null ? "%" : ""}</p>
          <Progress value={trend.momentum ?? 0} tone="success" />
        </div>
      </div>

      {trend.summary ? (
        <div>
          <p className="text-[11px] uppercase tracking-wider text-faint font-semibold mb-1">Why it matters</p>
          <p className="text-sm text-muted leading-relaxed whitespace-pre-wrap">{trend.summary}</p>
        </div>
      ) : null}

      {trend.content_opportunities.length ? (
        <div>
          <p className="text-[11px] uppercase tracking-wider text-faint font-semibold mb-2">Content opportunities</p>
          <div className="space-y-2">
            {trend.content_opportunities.map((opp, i) => (
              <div key={`${opp}-${i}`} className="flex items-center gap-2 rounded-lg border border-border bg-card-2 px-3 py-2">
                <span className="text-sm text-fg flex-1 min-w-0">{opp}</span>
                <Button size="sm" variant="subtle" onClick={() => onCreateContent(trend, opp)} className="shrink-0">
                  <Plus size={13} /> Create content
                </Button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {trend.notes ? (
        <div>
          <p className="text-[11px] uppercase tracking-wider text-faint font-semibold mb-1">Notes</p>
          <p className="text-sm text-muted leading-relaxed whitespace-pre-wrap">{trend.notes}</p>
        </div>
      ) : null}

      {trend.tags.length ? (
        <div className="flex flex-wrap gap-1.5">
          {trend.tags.map((t) => (
            <span key={t} className="rounded-md bg-card-2 px-2 py-0.5 text-xs text-muted">#{t}</span>
          ))}
        </div>
      ) : null}

      {trend.detected_at ? (
        <p className="text-[11px] text-faint">Detected {format(new Date(trend.detected_at), "MMM d, yyyy")}</p>
      ) : null}

      <div className="flex items-center gap-2 pt-2 border-t border-border">
        <Button variant="secondary" size="sm" onClick={() => onEdit(trend)}>
          <Pencil size={14} /> Edit
        </Button>
        <Button variant="ghost" size="sm" onClick={() => onArchive(trend)}>
          {trend.archived_at ? (
            <>
              <ArchiveRestore size={14} /> Restore
            </>
          ) : (
            <>
              <Archive size={14} /> Archive
            </>
          )}
        </Button>
      </div>
    </Card>
  );
}

function TrendFormModal({
  open,
  onClose,
  initial,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initial?: Trend | null;
  onSaved: (row: Trend, editing: boolean) => void;
}) {
  const router = useRouter();
  const editing = Boolean(initial?.id);
  const [saving, setSaving] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [form, setForm] = useState({
    title: initial?.title ?? "",
    category: initial?.category ?? "",
    source: initial?.source ?? "",
    url: initial?.url ?? "",
    platform: (initial?.platform ?? "") as Platform | "",
    status: (initial?.status ?? "new") as TrendStatus,
    impact: (initial?.impact ?? "medium") as Priority,
    momentum: initial?.momentum != null ? String(initial.momentum) : "",
    relevance_score: initial?.relevance_score != null ? String(initial.relevance_score) : "",
    summary: initial?.summary ?? "",
    content_opportunities: initial?.content_opportunities ?? [],
    tags: initial?.tags ?? [],
    notes: initial?.notes ?? "",
  });

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  // Best-effort prefill of EMPTY fields only — never overwrites user input.
  async function fetchMetadata() {
    const url = form.url.trim();
    if (!url || !/^https?:\/\//i.test(url)) return;
    setFetching(true);
    try {
      const res = await fetch("/api/metadata/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (!data?.ok) {
        toast("Couldn't fetch — add details manually", "error");
        return;
      }
      setForm((f) => ({
        ...f,
        title: f.title || (data.title ?? ""),
        summary: f.summary || (data.description ?? ""),
        platform: f.platform || (data.platform ?? ""),
        // Trend has no domain column — fall back to source (site name / domain).
        source: f.source || (data.siteName ?? data.domain ?? ""),
      }));
    } catch {
      toast("Couldn't fetch — add details manually", "error");
    } finally {
      setFetching(false);
    }
  }

  function clampNum(s: string): number | null {
    if (!s.trim()) return null;
    const n = Number(s);
    if (Number.isNaN(n)) return null;
    return Math.max(0, Math.min(100, Math.round(n)));
  }

  async function submit() {
    if (!form.title.trim()) {
      toast("Title is required", "error");
      return;
    }
    setSaving(true);
    const payload = {
      title: form.title,
      category: form.category || null,
      source: form.source || null,
      url: form.url || null,
      platform: form.platform || null,
      status: form.status,
      impact: form.impact,
      momentum: clampNum(form.momentum),
      relevance_score: clampNum(form.relevance_score),
      summary: form.summary || null,
      content_opportunities: form.content_opportunities,
      tags: form.tags,
      notes: form.notes || null,
      detected_at: initial?.detected_at ?? new Date().toISOString(),
    };
    try {
      if (editing && initial?.id) {
        const row = (await updateRecord("trends", initial.id, payload, PATH)) as Trend;
        onSaved(row, true);
        toast("Signal updated");
      } else {
        const row = (await createRecord("trends", payload, PATH, form.title)) as Trend;
        onSaved(row, false);
        toast("Signal added");
      }
      router.refresh();
      onClose();
    } catch {
      toast("Something went wrong", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Edit signal" : "Add market signal"}
      description={editing ? "Update this trend's details." : "Capture an emerging trend or market signal."}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={saving}>
            {saving ? "Saving…" : editing ? "Save changes" : "Add signal"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Title">
          <Input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. AI agents replacing SaaS dashboards" autoFocus />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category">
            <Input value={form.category} onChange={(e) => set("category", e.target.value)} placeholder="e.g. AI tooling" />
          </Field>
          <Field label="Source">
            <Input value={form.source} onChange={(e) => set("source", e.target.value)} placeholder="e.g. TechCrunch" />
          </Field>
        </div>
        <Field label="URL" hint={fetching ? "Fetching…" : "Paste a link and we'll try to prefill the empty fields."}>
          <div className="flex items-center gap-2">
            <Input
              value={form.url}
              onChange={(e) => set("url", e.target.value)}
              onBlur={fetchMetadata}
              placeholder="https://…"
              className="flex-1"
            />
            <Button
              variant="secondary"
              size="sm"
              type="button"
              onClick={fetchMetadata}
              disabled={fetching || !form.url.trim()}
            >
              {fetching ? <Spinner size={14} /> : "Fetch"}
            </Button>
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Platform">
            <Select value={form.platform} onChange={(e) => set("platform", e.target.value as Platform | "")}>
              <option value="">— None —</option>
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {PLATFORM_META[p].label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={form.status} onChange={(e) => set("status", e.target.value as TrendStatus)}>
              {TREND_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {titleCase(s)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Impact">
            <Select value={form.impact} onChange={(e) => set("impact", e.target.value as Priority)}>
              {PRIORITY_LEVELS.map((p) => (
                <option key={p} value={p}>
                  {titleCase(p)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Momentum">
            <Input type="number" min={0} max={100} value={form.momentum} onChange={(e) => set("momentum", e.target.value)} placeholder="0–100" />
          </Field>
          <Field label="Relevance">
            <Input type="number" min={0} max={100} value={form.relevance_score} onChange={(e) => set("relevance_score", e.target.value)} placeholder="0–100" />
          </Field>
        </div>
        <Field label="Summary / why it matters">
          <Textarea value={form.summary} onChange={(e) => set("summary", e.target.value)} placeholder="What's the signal and why does it matter?" />
        </Field>
        <Field label="Content opportunities" hint="Each becomes a one-click content idea in the detail panel.">
          <TagInput value={form.content_opportunities} onChange={(v) => set("content_opportunities", v)} placeholder="Add an angle and press Enter" />
        </Field>
        <Field label="Tags">
          <TagInput value={form.tags} onChange={(v) => set("tags", v)} />
        </Field>
        <Field label="Notes">
          <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} className="min-h-14" />
        </Field>
      </div>
    </Modal>
  );
}
