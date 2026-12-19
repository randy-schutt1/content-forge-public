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
  BarChart3,
  X,
  ListChecks,
  Download,
  Eye,
  Heart,
  MessageCircle,
  Share2,
  Bookmark,
  MousePointerClick,
  UserPlus,
  Sparkles,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MetricCard } from "@/components/ui/card";
import { SearchInput } from "@/components/ui/search";
import { Checkbox } from "@/components/ui/form";
import { CheckboxFilter, SortHeader, Pagination } from "@/components/ui/filters";
import { useUrlState } from "@/lib/hooks/use-url-state";
import { PlatformBadge } from "@/components/ui/platform";
import { Dropdown, MenuItem } from "@/components/ui/overlay";
import { EmptyState, Progress, toast } from "@/components/ui/feedback";
import { PerformanceFormModal } from "./performance-form-modal";
import { archiveRecord, restoreRecord, deleteRecord, bulkAction } from "@/server/actions/crud";
import {
  PLATFORMS,
  PLATFORM_FORMATS,
  PLATFORM_META,
  type Platform,
} from "@/lib/constants";
import { compactNumber, pct, titleCase } from "@/lib/utils";
import { format } from "date-fns";
import type { PerformanceMetric } from "@/lib/types";
import type { Lookups } from "@/server/queries";

type SortKey =
  | "title"
  | "views"
  | "likes"
  | "comments"
  | "shares"
  | "saves"
  | "clicks"
  | "engagement_rate"
  | "posted_at";

export function PerformanceTracker({
  rows: initialRows,
  lookups: _lookups,
  openNew = false,
}: {
  rows: PerformanceMetric[];
  lookups: Lookups;
  openNew?: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialRows);
  const [f, setF] = useUrlState({
    q: "",
    platform: [] as string[],
    format: [] as string[],
    sort: "posted_at",
    dir: "desc",
    page: 1,
    pageSize: 25,
  });
  const { q, platform: platformF, format: formatF, page, pageSize } = f;
  const sort = { key: f.sort as SortKey, dir: f.dir as "asc" | "desc" };
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [modal, setModal] = useState<{ open: boolean; item?: PerformanceMetric | null }>({
    open: openNew,
  });

  const active = useMemo(() => rows.filter((r) => !r.archived_at), [rows]);

  function toggleSort(key: SortKey) {
    setF({ sort: key, dir: sort.key === key ? (sort.dir === "asc" ? "desc" : "asc") : "desc" });
  }

  // Totals across active rows
  const totals = useMemo(() => {
    const t = {
      views: 0,
      likes: 0,
      comments: 0,
      shares: 0,
      saves: 0,
      clicks: 0,
      leads: 0,
      followers_gained: 0,
    };
    for (const r of active) {
      t.views += r.views;
      t.likes += r.likes;
      t.comments += r.comments;
      t.shares += r.shares;
      t.saves += r.saves;
      t.clicks += r.clicks;
      t.leads += r.leads;
      t.followers_gained += r.followers_gained;
    }
    return t;
  }, [active]);

  // Views over time
  const chartData = useMemo(() => {
    return active
      .filter((r) => r.posted_at)
      .sort((a, b) => new Date(a.posted_at!).getTime() - new Date(b.posted_at!).getTime())
      .map((r) => ({ date: format(new Date(r.posted_at!), "MMM d"), views: r.views }));
  }, [active]);

  // Aggregate views by platform
  const byPlatform = useMemo(() => {
    const m = new Map<Platform, number>();
    for (const r of active) {
      if (!r.platform) continue;
      m.set(r.platform, (m.get(r.platform) ?? 0) + r.views);
    }
    const arr = [...m.entries()].sort((a, b) => b[1] - a[1]);
    const max = arr.length ? arr[0][1] : 0;
    return { arr, max };
  }, [active]);

  // Aggregate views by format
  const byFormat = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of active) {
      if (!r.format) continue;
      m.set(r.format, (m.get(r.format) ?? 0) + r.views);
    }
    const arr = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const max = arr.length ? arr[0][1] : 0;
    return { arr, max };
  }, [active]);

  const filtered = useMemo(() => {
    let list = active;
    if (q.trim()) {
      const needle = q.toLowerCase();
      list = list.filter(
        (r) =>
          r.title.toLowerCase().includes(needle) ||
          (r.hook_text ?? "").toLowerCase().includes(needle),
      );
    }
    if (platformF.length) list = list.filter((r) => r.platform && platformF.includes(r.platform));
    if (formatF.length) list = list.filter((r) => r.format && formatF.includes(r.format));

    const dir = sort.dir === "asc" ? 1 : -1;
    list = [...list].sort((a, b) => {
      if (sort.key === "title") return a.title.localeCompare(b.title) * dir;
      if (sort.key === "posted_at") {
        const av = a.posted_at ? new Date(a.posted_at).getTime() : 0;
        const bv = b.posted_at ? new Date(b.posted_at).getTime() : 0;
        return (av - bv) * dir;
      }
      const av = (a[sort.key] as number | null) ?? 0;
      const bv = (b[sort.key] as number | null) ?? 0;
      return (av - bv) * dir;
    });
    return list;
  }, [active, q, platformF, formatF, sort]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(Math.max(1, page), pageCount);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const allOnPageSelected = pageRows.length > 0 && pageRows.every((r) => selected.has(r.id));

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
    setRows((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, archived_at: restore ? null : new Date().toISOString() } : r,
      ),
    );
    if (restore) await restoreRecord("performance_metrics", id, "/performance");
    else await archiveRecord("performance_metrics", id, "/performance");
    toast(restore ? "Restored" : "Archived");
    router.refresh();
  }
  async function doDelete(id: string) {
    setRows((prev) => prev.filter((r) => r.id !== id));
    await deleteRecord("performance_metrics", id, "/performance");
    toast("Deleted");
    router.refresh();
  }

  async function runBulk(patch: Record<string, unknown>, label: string) {
    const ids = [...selected];
    if (!ids.length) return;
    setRows((prev) => prev.map((r) => (selected.has(r.id) ? { ...r, ...patch } : r)));
    await bulkAction("performance_metrics", ids, patch, "/performance");
    toast(`${ids.length} ${label}`);
    setSelected(new Set());
    router.refresh();
  }

  function exportCsv() {
    const cols = ["title","platform","format","posted_at","views","likes","comments","shares","saves","clicks","leads","dms","followers_gained","engagement_rate","post_url"] as const;
    const esc = (v: unknown) => {
      const s = v == null ? "" : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [cols.join(",")].concat(
      filtered.map((r) => cols.map((c) => esc((r as unknown as Record<string, unknown>)[c])).join(",")),
    );
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `content-forge-performance-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast(`Exported ${filtered.length} results`);
  }

  const hasFilters = Boolean(q.trim() || platformF.length || formatF.length);

  return (
    <PageContainer>
      <PageHeader
        title="Performance Tracking"
        subtitle="Track how your content performs and learn what works."
        icon={<BarChart3 size={18} />}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={exportCsv}>
              <Download size={16} /> Export
            </Button>
            <Button variant="primary" onClick={() => setModal({ open: true, item: null })}>
              <Plus size={16} /> Add Result
            </Button>
          </div>
        }
      />

      {/* Totals */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-3">
        <MetricCard label="Total Views" value={compactNumber(totals.views)} icon={<Eye size={15} />} />
        <MetricCard label="Likes" value={compactNumber(totals.likes)} icon={<Heart size={15} />} />
        <MetricCard label="Comments" value={compactNumber(totals.comments)} icon={<MessageCircle size={15} />} />
        <MetricCard label="Shares" value={compactNumber(totals.shares)} icon={<Share2 size={15} />} />
        <MetricCard label="Saves" value={compactNumber(totals.saves)} icon={<Bookmark size={15} />} />
        <MetricCard label="Clicks" value={compactNumber(totals.clicks)} icon={<MousePointerClick size={15} />} />
        <MetricCard label="Leads" value={compactNumber(totals.leads)} icon={<Sparkles size={15} />} />
        <MetricCard label="Followers Gained" value={compactNumber(totals.followers_gained)} icon={<UserPlus size={15} />} />
      </div>

      {/* Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-fg">Performance Overview</h3>
            <span className="text-[11px] text-faint">Views over time</span>
          </div>
          {chartData.length ? (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="cf-views-grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#7c5cff" stopOpacity={0.45} />
                      <stop offset="100%" stopColor="#7c5cff" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#20202f" vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: "#9a9ab0", fontSize: 11 }} stroke="#2a2a3c" />
                  <YAxis
                    tick={{ fill: "#9a9ab0", fontSize: 11 }}
                    stroke="#2a2a3c"
                    tickFormatter={(v) => compactNumber(v as number)}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "#16161f",
                      border: "1px solid #2a2a3c",
                      borderRadius: 8,
                      fontSize: 12,
                      color: "#e7e7ee",
                    }}
                    formatter={(v) => [compactNumber(v as number), "Views"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="views"
                    stroke="#7c5cff"
                    strokeWidth={2}
                    fill="url(#cf-views-grad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-48 flex items-center justify-center text-sm text-faint">
              No dated results yet.
            </div>
          )}
        </Card>

        <Card className="p-4 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-fg mb-3">Top Performing Platforms</h3>
            {byPlatform.arr.length ? (
              <div className="space-y-2.5">
                {byPlatform.arr.map(([p, v]) => (
                  <div key={p} className="flex items-center gap-2">
                    <PlatformBadge platform={p} size={16} />
                    <span className="text-xs text-muted w-20 truncate">{PLATFORM_META[p].label}</span>
                    <div className="flex-1">
                      <Progress value={byPlatform.max ? (v / byPlatform.max) * 100 : 0} />
                    </div>
                    <span className="text-xs text-fg tabular-nums w-12 text-right">
                      {compactNumber(v)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-faint">No platform data.</p>
            )}
          </div>
          <div className="border-t border-border pt-4">
            <h3 className="text-sm font-semibold text-fg mb-3">Best Performing Formats</h3>
            {byFormat.arr.length ? (
              <div className="space-y-2.5">
                {byFormat.arr.map(([f, v]) => (
                  <div key={f} className="flex items-center gap-2">
                    <span className="text-xs text-muted w-28 truncate">{titleCase(f)}</span>
                    <div className="flex-1">
                      <Progress value={byFormat.max ? (v / byFormat.max) * 100 : 0} tone="success" />
                    </div>
                    <span className="text-xs text-fg tabular-nums w-12 text-right">
                      {compactNumber(v)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-faint">No format data.</p>
            )}
          </div>
        </Card>
      </div>

      {/* Results table */}
      <Card className="overflow-hidden">
        <div className="p-3 border-b border-border flex flex-col gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] text-faint flex items-center gap-1 mr-1">
              <ListChecks size={13} /> Filters
            </span>
            <CheckboxFilter
              label="Platform"
              options={PLATFORMS.map((p) => ({ value: p, label: PLATFORM_META[p].label }))}
              selected={platformF}
              onChange={(v) => setF({ platform: v })}
            />
            <CheckboxFilter
              label="Format"
              options={PLATFORM_FORMATS.map((fmt) => ({ value: fmt, label: titleCase(fmt) }))}
              selected={formatF}
              onChange={(v) => setF({ format: v })}
            />
            <button
              onClick={() => toggleSort("posted_at")}
              className="text-xs text-muted hover:text-fg flex items-center gap-1 px-2 py-1 rounded-md border border-border"
            >
              Date {sort.key === "posted_at" ? (sort.dir === "asc" ? "↑" : "↓") : ""}
            </button>
            {hasFilters ? (
              <button
                onClick={() => setF({ platform: [], format: [], q: "" })}
                className="text-xs text-accent hover:underline flex items-center gap-1"
              >
                <X size={12} /> Clear all
              </button>
            ) : null}
            <div className="flex-1" />
            <SearchInput
              value={q}
              onChange={(v) => setF({ q: v })}
              placeholder="Search results…"
              className="w-full sm:w-64"
            />
          </div>
        </div>

        {/* Bulk bar */}
        {selected.size > 0 ? (
          <div className="px-3 py-2 bg-accent/8 border-b border-accent/20 flex items-center gap-2 flex-wrap">
            <span className="text-xs font-medium text-fg">{selected.size} selected</span>
            <div className="h-4 w-px bg-border mx-1" />
            <Button
              size="sm"
              variant="secondary"
              onClick={() => runBulk({ archived_at: new Date().toISOString() }, "archived")}
            >
              <Archive size={14} /> Archive
            </Button>
            <Button size="sm" variant="secondary" onClick={() => runBulk({ archived_at: null }, "restored")}>
              <ArchiveRestore size={14} /> Restore
            </Button>
            <button
              onClick={() => setSelected(new Set())}
              className="text-xs text-muted hover:text-fg ml-auto"
            >
              Clear selection
            </button>
          </div>
        ) : null}

        <div className="overflow-x-auto">
          {pageRows.length === 0 ? (
            <EmptyState
              icon={<BarChart3 size={24} />}
              title={hasFilters ? "No matching results" : "No performance data"}
              description={
                hasFilters
                  ? "Try adjusting your search or filters."
                  : "No performance data — add your first result."
              }
              action={
                !hasFilters ? (
                  <Button variant="primary" size="sm" onClick={() => setModal({ open: true, item: null })}>
                    <Plus size={14} /> Add Result
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <table className="w-full min-w-[1040px] text-sm">
              <thead>
                <tr className="border-b border-border text-left">
                  <th className="w-10 pl-4 py-2.5">
                    <Checkbox checked={allOnPageSelected} onChange={toggleSelectAll} />
                  </th>
                  <th className="py-2.5 px-2">
                    <SortHeader label="Post" active={sort.key === "title"} direction={sort.dir} onClick={() => toggleSort("title")} />
                  </th>
                  <th className="py-2.5 px-2 w-24">
                    <SortHeader label="Views" active={sort.key === "views"} direction={sort.dir} onClick={() => toggleSort("views")} align="right" />
                  </th>
                  <th className="py-2.5 px-2 w-20">
                    <SortHeader label="Likes" active={sort.key === "likes"} direction={sort.dir} onClick={() => toggleSort("likes")} align="right" />
                  </th>
                  <th className="py-2.5 px-2 w-24">
                    <SortHeader label="Comments" active={sort.key === "comments"} direction={sort.dir} onClick={() => toggleSort("comments")} align="right" />
                  </th>
                  <th className="py-2.5 px-2 w-20">
                    <SortHeader label="Shares" active={sort.key === "shares"} direction={sort.dir} onClick={() => toggleSort("shares")} align="right" />
                  </th>
                  <th className="py-2.5 px-2 w-20">
                    <SortHeader label="Saves" active={sort.key === "saves"} direction={sort.dir} onClick={() => toggleSort("saves")} align="right" />
                  </th>
                  <th className="py-2.5 px-2 w-20">
                    <SortHeader label="Clicks" active={sort.key === "clicks"} direction={sort.dir} onClick={() => toggleSort("clicks")} align="right" />
                  </th>
                  <th className="py-2.5 px-2 w-28">
                    <SortHeader label="Engagement" active={sort.key === "engagement_rate"} direction={sort.dir} onClick={() => toggleSort("engagement_rate")} align="right" />
                  </th>
                  <th className="py-2.5 px-2 w-28">
                    <SortHeader label="Posted" active={sort.key === "posted_at"} direction={sort.dir} onClick={() => toggleSort("posted_at")} />
                  </th>
                  <th className="py-2.5 px-2 w-10"></th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((r) => (
                  <tr
                    key={r.id}
                    className="border-b border-border/60 hover:bg-card-2/50 transition-colors group"
                  >
                    <td className="pl-4 py-2.5">
                      <Checkbox checked={selected.has(r.id)} onChange={() => toggleSelect(r.id)} />
                    </td>
                    <td className="py-2.5 px-2">
                      <div className="flex items-center gap-3">
                        <div
                          className="h-9 w-9 rounded-lg bg-card-2 border border-border flex items-center justify-center shrink-0 overflow-hidden"
                          style={
                            r.thumbnail_url
                              ? { backgroundImage: `url(${r.thumbnail_url})`, backgroundSize: "cover", backgroundPosition: "center" }
                              : undefined
                          }
                        >
                          {!r.thumbnail_url ? <BarChart3 size={15} className="text-faint" /> : null}
                        </div>
                        <div className="min-w-0">
                          <p className="text-fg font-medium truncate max-w-xs">{r.title}</p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            {r.platform ? <PlatformBadge platform={r.platform} size={14} /> : null}
                            {r.format ? (
                              <span className="text-[11px] text-faint truncate">{titleCase(r.format)}</span>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums text-fg">{compactNumber(r.views)}</td>
                    <td className="py-2.5 px-2 text-right tabular-nums text-muted">{compactNumber(r.likes)}</td>
                    <td className="py-2.5 px-2 text-right tabular-nums text-muted">{compactNumber(r.comments)}</td>
                    <td className="py-2.5 px-2 text-right tabular-nums text-muted">{compactNumber(r.shares)}</td>
                    <td className="py-2.5 px-2 text-right tabular-nums text-muted">{compactNumber(r.saves)}</td>
                    <td className="py-2.5 px-2 text-right tabular-nums text-muted">{compactNumber(r.clicks)}</td>
                    <td className="py-2.5 px-2 text-right tabular-nums text-muted">
                      {r.engagement_rate != null ? pct(r.engagement_rate) : <span className="text-faint">—</span>}
                    </td>
                    <td className="py-2.5 px-2 text-xs text-muted">
                      {r.posted_at ? format(new Date(r.posted_at), "MMM d, yyyy") : <span className="text-faint">—</span>}
                    </td>
                    <td className="py-2.5 px-2">
                      <Dropdown
                        trigger={
                          <button className="h-7 w-7 rounded-md flex items-center justify-center text-faint hover:text-fg hover:bg-card-2 opacity-0 group-hover:opacity-100">
                            <MoreHorizontal size={16} />
                          </button>
                        }
                      >
                        {(close) => (
                          <div onClick={close}>
                            <MenuItem icon={<Pencil size={14} />} onClick={() => setModal({ open: true, item: r })}>
                              Edit
                            </MenuItem>
                            {r.archived_at ? (
                              <MenuItem icon={<ArchiveRestore size={14} />} onClick={() => doArchive(r.id, true)}>
                                Restore
                              </MenuItem>
                            ) : (
                              <MenuItem icon={<Archive size={14} />} onClick={() => doArchive(r.id)}>
                                Archive
                              </MenuItem>
                            )}
                            <MenuItem icon={<Trash2 size={14} />} tone="danger" onClick={() => doDelete(r.id)}>
                              Delete
                            </MenuItem>
                          </div>
                        )}
                      </Dropdown>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {filtered.length > 0 ? (
          <div className="p-3 border-t border-border">
            <Pagination
              page={safePage}
              pageCount={pageCount}
              onPage={(p) => setF({ page: p })}
              total={filtered.length}
              pageSize={pageSize}
              onPageSize={(n) => setF({ pageSize: n })}
            />
          </div>
        ) : null}
      </Card>

      <PerformanceFormModal
        open={modal.open}
        onClose={() => setModal({ open: false })}
        initial={modal.item}
      />
    </PageContainer>
  );
}
