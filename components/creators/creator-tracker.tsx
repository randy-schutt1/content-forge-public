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
  Users,
  X,
  ListChecks,
  Eye,
} from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SearchInput } from "@/components/ui/search";
import { Checkbox } from "@/components/ui/form";
import { CheckboxFilter, SortHeader, Pagination } from "@/components/ui/filters";
import { Tabs } from "@/components/ui/tabs";
import { PriorityPill } from "@/components/ui/status";
import { PlatformLinks } from "@/components/ui/platform";
import { Avatar } from "@/components/ui/avatar";
import { Dropdown, MenuItem } from "@/components/ui/overlay";
import { EmptyState, toast } from "@/components/ui/feedback";
import { CreatorFormModal } from "./creator-form-modal";
import { archiveRecord, restoreRecord, deleteRecord, bulkAction, updateRecord } from "@/server/actions/crud";
import { useUrlState } from "@/lib/hooks/use-url-state";
import { PLATFORMS, PLATFORM_META, PRIORITY_LEVELS, CREATOR_STYLES, CREATOR_CONTENT_TYPES, MODELING_STATUSES, MODELING_STATUS_META } from "@/lib/constants";
import { compactNumber, pct, titleCase } from "@/lib/utils";
import type { Creator } from "@/lib/types";
import type { Lookups } from "@/server/queries";

type SortKey = "name" | "niche" | "followers" | "avg_views" | "engagement_rate" | "priority" | "status";

const TABS = [
  { value: "all", label: "All" },
  { value: "favorite", label: "Favorites" },
  { value: "high_priority", label: "High Priority" },
  { value: "watching", label: "Watching" },
  { value: "archived", label: "Archived" },
];

const STATUS_TONE: Record<string, "neutral" | "violet" | "amber" | "green"> = {
  watching: "neutral",
  favorite: "violet",
  high_priority: "amber",
  archived: "neutral",
};

export function CreatorTracker({
  creators: initialCreators,
  openNew = false,
}: {
  creators: Creator[];
  lookups: Lookups;
  openNew?: boolean;
}) {
  const router = useRouter();
  const [creators, setCreators] = useState(initialCreators);
  const [f, setF] = useUrlState({
    tab: "all",
    q: "",
    platform: [] as string[],
    priority: [] as string[],
    niche: [] as string[],
    style: [] as string[],
    type: [] as string[],
    modeling: [] as string[],
    sort: "followers",
    dir: "desc",
    page: 1,
    pageSize: 25,
  });
  const { tab, q, platform: platformF, priority: priorityF, niche: nicheF, style: styleF, type: contentTypeF, modeling: modelingF, page, pageSize } = f;
  const sort = { key: f.sort as SortKey, dir: f.dir as "asc" | "desc" };
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [modal, setModal] = useState<{ open: boolean; item?: Creator | null }>({ open: openNew });

  function toggleSort(key: SortKey) {
    setF({ sort: key, dir: sort.key === key ? (sort.dir === "asc" ? "desc" : "asc") : "asc" });
  }

  const niches = useMemo(() => {
    const set = new Set<string>();
    for (const c of creators) if (c.niche) set.add(c.niche);
    return [...set].sort();
  }, [creators]);

  // Only surface canonical Style / Content Type values that actually appear in
  // the data — keeps the dropdowns tight (visual_patterns/content_pillars also
  // hold freeform notes that shouldn't become filter options).
  const styleOptions = useMemo(() => {
    const present = new Set<string>();
    for (const c of creators) for (const v of c.visual_patterns) present.add(v);
    return CREATOR_STYLES.filter((s) => present.has(s));
  }, [creators]);
  const contentTypeOptions = useMemo(() => {
    const present = new Set<string>();
    for (const c of creators) for (const v of c.content_pillars) present.add(v);
    return CREATOR_CONTENT_TYPES.filter((t) => present.has(t));
  }, [creators]);

  const tabCounts = useMemo(() => {
    const c: Record<string, number> = { all: 0, favorite: 0, high_priority: 0, watching: 0, archived: 0 };
    for (const cr of creators) {
      if (cr.archived_at) {
        c.archived++;
        continue;
      }
      c.all++;
      if (cr.status === "favorite") c.favorite++;
      else if (cr.status === "high_priority") c.high_priority++;
      else if (cr.status === "watching") c.watching++;
    }
    return c;
  }, [creators]);

  const filtered = useMemo(() => {
    let rows = creators.filter((c) => {
      if (tab === "archived") return Boolean(c.archived_at);
      if (c.archived_at) return false;
      if (tab === "all") return true;
      return c.status === tab;
    });
    if (q.trim()) {
      const needle = q.toLowerCase();
      rows = rows.filter(
        (c) =>
          c.name.toLowerCase().includes(needle) ||
          (c.handle ?? "").toLowerCase().includes(needle) ||
          (c.niche ?? "").toLowerCase().includes(needle),
      );
    }
    if (platformF.length) rows = rows.filter((c) => c.platforms.some((p) => platformF.includes(p.platform)));
    if (priorityF.length) rows = rows.filter((c) => priorityF.includes(c.priority));
    if (nicheF.length) rows = rows.filter((c) => c.niche && nicheF.includes(c.niche));
    if (styleF.length) rows = rows.filter((c) => c.visual_patterns.some((v) => styleF.includes(v)));
    if (contentTypeF.length) rows = rows.filter((c) => c.content_pillars.some((v) => contentTypeF.includes(v)));
    if (modelingF.length) rows = rows.filter((c) => modelingF.includes(c.modeling_status ?? "inspiration"));

    const dir = sort.dir === "asc" ? 1 : -1;
    rows = [...rows].sort((a, b) => {
      const av = a[sort.key];
      const bv = b[sort.key];
      if (typeof av === "number" || typeof bv === "number") {
        return ((Number(av) || 0) - (Number(bv) || 0)) * dir;
      }
      return String(av ?? "").localeCompare(String(bv ?? "")) * dir;
    });
    return rows;
  }, [creators, tab, q, platformF, priorityF, nicheF, styleF, contentTypeF, modelingF, sort.key, sort.dir]);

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
    setCreators((prev) =>
      prev.map((c) => (c.id === id ? { ...c, archived_at: restore ? null : new Date().toISOString() } : c)),
    );
    if (restore) await restoreRecord("creators", id, "/creators");
    else await archiveRecord("creators", id, "/creators");
    toast(restore ? "Restored" : "Archived");
    router.refresh();
  }
  async function doDelete(id: string) {
    setCreators((prev) => prev.filter((c) => c.id !== id));
    await deleteRecord("creators", id, "/creators");
    toast("Deleted");
    router.refresh();
  }

  async function runBulk(patch: Record<string, unknown>, label: string) {
    const ids = [...selected];
    if (!ids.length) return;
    setCreators((prev) => prev.map((c) => (selected.has(c.id) ? { ...c, ...patch } : c)));
    await bulkAction("creators", ids, patch, "/creators");
    toast(`${ids.length} ${label}`);
    setSelected(new Set());
    router.refresh();
  }

  async function toggleModeling(c: Creator) {
    const next = (c.modeling_status ?? "inspiration") === "modeling" ? "inspiration" : "modeling";
    setCreators((prev) => prev.map((r) => (r.id === c.id ? { ...r, modeling_status: next } : r)));
    await updateRecord("creators", c.id, { modeling_status: next }, "/creators");
    toast(next === "modeling" ? `Now modeling ${c.name}` : `${c.name} moved to inspiration`);
    router.refresh();
  }

  const anyFilter = platformF.length || priorityF.length || nicheF.length || styleF.length || contentTypeF.length || modelingF.length;

  return (
    <PageContainer>
      <PageHeader
        title="Creator / Influencer Tracker"
        subtitle="Track the creators, accounts, and strategies that inspire your content."
        icon={<Users size={18} />}
        actions={
          <Button variant="primary" onClick={() => setModal({ open: true, item: null })}>
            <Plus size={16} /> Add Creator
          </Button>
        }
      />

      <Card className="overflow-hidden">
        {/* Toolbar */}
        <div className="p-3 border-b border-border flex flex-col gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <Tabs
              tabs={TABS.map((t) => ({ ...t, count: tabCounts[t.value] }))}
              value={tab}
              onChange={(v) => setF({ tab: v })}
              size="sm"
            />
            <div className="flex-1" />
            <SearchInput
              value={q}
              onChange={(v) => setF({ q: v })}
              placeholder="Search creators…"
              className="w-full sm:w-64"
            />
          </div>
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
              label="Priority"
              options={PRIORITY_LEVELS.map((p) => ({ value: p, label: titleCase(p) }))}
              selected={priorityF}
              onChange={(v) => setF({ priority: v })}
            />
            <CheckboxFilter
              label="Niche"
              options={niches.map((n) => ({ value: n, label: n }))}
              selected={nicheF}
              onChange={(v) => setF({ niche: v })}
            />
            {styleOptions.length ? (
              <CheckboxFilter
                label="Style"
                options={styleOptions.map((s) => ({ value: s, label: s }))}
                selected={styleF}
                onChange={(v) => setF({ style: v })}
              />
            ) : null}
            <CheckboxFilter
              label="Modeling"
              options={MODELING_STATUSES.map((m) => ({ value: m, label: MODELING_STATUS_META[m].label }))}
              selected={modelingF}
              onChange={(v) => setF({ modeling: v })}
            />
            {contentTypeOptions.length ? (
              <CheckboxFilter
                label="Content Type"
                options={contentTypeOptions.map((t) => ({ value: t, label: t }))}
                selected={contentTypeF}
                onChange={(v) => setF({ type: v })}
              />
            ) : null}
            {anyFilter ? (
              <button
                onClick={() => setF({ platform: [], priority: [], niche: [], style: [], type: [], modeling: [] })}
                className="text-xs text-accent hover:underline flex items-center gap-1"
              >
                <X size={12} /> Clear all
              </button>
            ) : null}
          </div>
        </div>

        {/* Bulk bar */}
        {selected.size > 0 ? (
          <div className="px-3 py-2 bg-accent/8 border-b border-accent/20 flex items-center gap-2 flex-wrap">
            <span className="text-xs font-medium text-fg">{selected.size} selected</span>
            <div className="h-4 w-px bg-border mx-1" />
            <Dropdown trigger={<Button size="sm" variant="secondary">Set priority</Button>} align="left">
              {(close) => (
                <div onClick={close}>
                  {PRIORITY_LEVELS.map((p) => (
                    <MenuItem key={p} onClick={() => runBulk({ priority: p }, `set to ${titleCase(p)}`)}>
                      {titleCase(p)}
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
            <Button size="sm" variant="danger" onClick={() => runBulk({ deleted_at: new Date().toISOString() }, "deleted")}>
              <Trash2 size={14} /> Delete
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
              icon={<Users size={24} />}
              title={q || anyFilter ? "No matching creators" : "No creators yet"}
              description={q ? "Try adjusting your search or filters." : "Add the first creator you want to learn from."}
              action={
                <Button variant="primary" size="sm" onClick={() => setModal({ open: true, item: null })}>
                  <Plus size={14} /> Add Creator
                </Button>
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
                    <SortHeader label="Creator" active={sort.key === "name"} direction={sort.dir} onClick={() => toggleSort("name")} />
                  </th>
                  <th className="py-2.5 px-2 w-28">Platforms</th>
                  <th className="py-2.5 px-2 w-32">
                    <SortHeader label="Niche" active={sort.key === "niche"} direction={sort.dir} onClick={() => toggleSort("niche")} />
                  </th>
                  <th className="py-2.5 px-2 w-24">
                    <SortHeader label="Followers" active={sort.key === "followers"} direction={sort.dir} onClick={() => toggleSort("followers")} align="right" />
                  </th>
                  <th className="py-2.5 px-2 w-24">
                    <SortHeader label="Avg Views" active={sort.key === "avg_views"} direction={sort.dir} onClick={() => toggleSort("avg_views")} align="right" />
                  </th>
                  <th className="py-2.5 px-2 w-24">
                    <SortHeader label="Engagement" active={sort.key === "engagement_rate"} direction={sort.dir} onClick={() => toggleSort("engagement_rate")} align="right" />
                  </th>
                  <th className="py-2.5 px-2 w-24">
                    <SortHeader label="Priority" active={sort.key === "priority"} direction={sort.dir} onClick={() => toggleSort("priority")} />
                  </th>
                  <th className="py-2.5 px-2 w-28">
                    <SortHeader label="Status" active={sort.key === "status"} direction={sort.dir} onClick={() => toggleSort("status")} />
                  </th>
                  <th className="py-2.5 px-2 w-40">Tags</th>
                  <th className="py-2.5 px-2 w-10"></th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((c) => (
                  <tr
                    key={c.id}
                    className="border-b border-border/60 hover:bg-card-2/50 transition-colors cursor-pointer group"
                    onClick={() => router.push(`/creators/${c.id}`)}
                  >
                    <td className="pl-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                      <Checkbox checked={selected.has(c.id)} onChange={() => toggleSelect(c.id)} />
                    </td>
                    <td className="py-2.5 px-2">
                      <div className="flex items-center gap-3">
                        <Avatar name={c.name} src={c.avatar_url} size={34} />
                        <div className="min-w-0">
                          <Link
                            href={`/creators/${c.id}`}
                            className="text-fg font-medium truncate max-w-xs hover:underline hover:text-accent block"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {c.name}
                          </Link>
                          {c.handle ? <p className="text-xs text-faint truncate max-w-xs">{c.handle}</p> : null}
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-2" onClick={(e) => e.stopPropagation()}>
                      <PlatformLinks links={c.platforms} size={18} max={6} />
                    </td>
                    <td className="py-2.5 px-2 text-xs text-muted">
                      {c.niche ? <span className="truncate max-w-32 inline-block">{c.niche}</span> : <span className="text-faint">—</span>}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums text-muted">
                      {c.followers != null ? compactNumber(c.followers) : <span className="text-faint">—</span>}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums text-muted">
                      {c.avg_views != null ? compactNumber(c.avg_views) : <span className="text-faint">—</span>}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums text-muted">
                      {c.engagement_rate != null ? pct(c.engagement_rate) : <span className="text-faint">—</span>}
                    </td>
                    <td className="py-2.5 px-2">
                      <PriorityPill priority={c.priority} />
                    </td>
                    <td className="py-2.5 px-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge tone={STATUS_TONE[c.status] ?? "neutral"}>{titleCase(c.status)}</Badge>
                        {(c.modeling_status ?? "inspiration") === "modeling" ? (
                          <Badge tone={MODELING_STATUS_META.modeling.tone}>{MODELING_STATUS_META.modeling.label}</Badge>
                        ) : null}
                      </div>
                    </td>
                    <td className="py-2.5 px-2">
                      <div className="flex flex-wrap gap-1">
                        {c.tags.slice(0, 2).map((t) => (
                          <span key={t} className="rounded-md bg-card-2 border border-border px-1.5 py-0.5 text-[10px] text-muted">
                            {t}
                          </span>
                        ))}
                        {c.tags.length > 2 ? <span className="text-[10px] text-faint">+{c.tags.length - 2}</span> : null}
                      </div>
                    </td>
                    <td className="py-2.5 px-2" onClick={(e) => e.stopPropagation()}>
                      <Dropdown
                        trigger={
                          <button className="h-7 w-7 rounded-md flex items-center justify-center text-faint hover:text-fg hover:bg-card-2 opacity-0 group-hover:opacity-100">
                            <MoreHorizontal size={16} />
                          </button>
                        }
                      >
                        {(close) => (
                          <div onClick={close}>
                            <MenuItem icon={<Eye size={14} />} onClick={() => router.push(`/creators/${c.id}`)}>
                              View profile
                            </MenuItem>
                            <MenuItem icon={<Pencil size={14} />} onClick={() => setModal({ open: true, item: c })}>
                              Edit
                            </MenuItem>
                            <MenuItem icon={<Users size={14} />} onClick={() => toggleModeling(c)}>
                              {(c.modeling_status ?? "inspiration") === "modeling" ? "Move to inspiration" : "Mark as modeling"}
                            </MenuItem>
                            {c.archived_at ? (
                              <MenuItem icon={<ArchiveRestore size={14} />} onClick={() => doArchive(c.id, true)}>
                                Restore
                              </MenuItem>
                            ) : (
                              <MenuItem icon={<Archive size={14} />} onClick={() => doArchive(c.id)}>
                                Archive
                              </MenuItem>
                            )}
                            <MenuItem icon={<Trash2 size={14} />} tone="danger" onClick={() => doDelete(c.id)}>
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

        {/* Footer */}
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

      <CreatorFormModal open={modal.open} onClose={() => setModal({ open: false })} initial={modal.item} />
    </PageContainer>
  );
}
