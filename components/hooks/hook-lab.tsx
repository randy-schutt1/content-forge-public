"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Archive,
  ArchiveRestore,
  Trash2,
  Star,
  Zap,
  X,
  ListChecks,
  Pencil,
  Quote,
  TrendingUp,
} from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SearchInput } from "@/components/ui/search";
import { Checkbox } from "@/components/ui/form";
import { CheckboxFilter, SortHeader, Pagination } from "@/components/ui/filters";
import { Badge } from "@/components/ui/badge";
import { ScoreRing } from "@/components/ui/score-ring";
import { PlatformRow } from "@/components/ui/platform";
import { EmptyState, toast } from "@/components/ui/feedback";
import { HookFormModal } from "./hook-form-modal";
import { archiveRecord, restoreRecord, deleteRecord, bulkAction, updateRecord } from "@/server/actions/crud";
import { useUrlState } from "@/lib/hooks/use-url-state";
import {
  HOOK_TYPES,
  EMOTIONAL_DRIVERS,
  PLATFORMS,
  PLATFORM_META,
} from "@/lib/constants";
import { titleCase } from "@/lib/utils";
import type { Hook } from "@/lib/types";
import type { Lookups } from "@/server/queries";

type SortKey = "title" | "hook_type" | "emotional_driver" | "performance_score" | "usage_count";

export function HookLab({
  rows: initialRows,
  lookups,
  openNew = false,
}: {
  rows: Hook[];
  lookups: Lookups;
  openNew?: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialRows);
  const [f, setF] = useUrlState({
    tab: "all", // reserved per URL-state convention; this page has no tab UI yet
    q: "",
    type: [] as string[],
    driver: [] as string[],
    platform: [] as string[],
    pillar: [] as string[],
    creator: [] as string[],
    source: [] as string[],
    fav: false as boolean,
    sort: "performance_score",
    dir: "desc",
    page: 1,
    pageSize: 25,
  });
  const { q, type: typeF, driver: driverF, platform: platformF, pillar: pillarF, creator: creatorF, source: sourceF, fav: favOnly, page, pageSize } = f;
  const sort = { key: f.sort as SortKey, dir: f.dir as "asc" | "desc" };
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [modal, setModal] = useState<{ open: boolean; item?: Hook | null }>({ open: openNew });
  const [selectedId, setSelectedId] = useState<string | null>(initialRows[0]?.id ?? null);

  function toggleSort(key: SortKey) {
    setF({ sort: key, dir: sort.key === key ? (sort.dir === "asc" ? "desc" : "asc") : "asc" });
  }

  const filtered = useMemo(() => {
    let r = rows.filter((h) => !h.archived_at);
    if (q.trim()) {
      const needle = q.toLowerCase();
      r = r.filter(
        (h) =>
          h.title.toLowerCase().includes(needle) ||
          (h.description ?? "").toLowerCase().includes(needle) ||
          h.examples.some((e) => e.toLowerCase().includes(needle)),
      );
    }
    if (typeF.length) r = r.filter((h) => typeF.includes(h.hook_type));
    if (driverF.length) r = r.filter((h) => h.emotional_driver && driverF.includes(h.emotional_driver));
    if (platformF.length) r = r.filter((h) => h.platform_fit.some((p) => platformF.includes(p)));
    if (pillarF.length) r = r.filter((h) => h.pillar_id && pillarF.includes(h.pillar_id));
    if (creatorF.length) r = r.filter((h) => (h.creator_id ? creatorF.includes(h.creator_id) : creatorF.includes("__none__")));
    if (sourceF.length) r = r.filter((h) => sourceF.includes(h.source));
    if (favOnly) r = r.filter((h) => h.favorite);

    const dir = sort.dir === "asc" ? 1 : -1;
    r = [...r].sort((a, b) => {
      const av = a[sort.key] ?? "";
      const bv = b[sort.key] ?? "";
      if (typeof av === "number" || typeof bv === "number") return (((av as number) || 0) - ((bv as number) || 0)) * dir;
      return String(av).localeCompare(String(bv)) * dir;
    });
    return r;
  }, [rows, q, typeF, driverF, platformF, pillarF, creatorF, sourceF, favOnly, sort.key, sort.dir]);

  const creatorOptions = useMemo(() => {
    const ids = [...new Set(rows.map((h) => h.creator_id).filter(Boolean))] as string[];
    const opts = ids.map((id) => ({ value: id, label: lookups.map.creator[id] ?? "Unknown" }));
    if (rows.some((h) => !h.creator_id)) opts.push({ value: "__none__", label: "My hooks (no creator)" });
    return opts;
  }, [rows, lookups.map.creator]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(Math.max(1, page), pageCount);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const allOnPageSelected = pageRows.length > 0 && pageRows.every((r) => selected.has(r.id));

  const detail = useMemo(
    () => rows.find((h) => h.id === selectedId) ?? pageRows[0] ?? null,
    [rows, selectedId, pageRows],
  );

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

  async function toggleFavorite(h: Hook) {
    const next = !h.favorite;
    setRows((prev) => prev.map((x) => (x.id === h.id ? { ...x, favorite: next } : x)));
    await updateRecord("hooks", h.id, { favorite: next }, "/hooks");
    router.refresh();
  }

  async function doArchive(id: string, restore = false) {
    setRows((prev) =>
      prev.map((h) => (h.id === id ? { ...h, archived_at: restore ? null : new Date().toISOString() } : h)),
    );
    if (restore) await restoreRecord("hooks", id, "/hooks");
    else await archiveRecord("hooks", id, "/hooks");
    toast(restore ? "Restored" : "Archived");
    router.refresh();
  }

  async function doDelete(id: string) {
    setRows((prev) => prev.filter((h) => h.id !== id));
    if (selectedId === id) setSelectedId(null);
    await deleteRecord("hooks", id, "/hooks");
    toast("Deleted");
    router.refresh();
  }

  async function runBulk(patch: Record<string, unknown>, label: string) {
    const ids = [...selected];
    if (!ids.length) return;
    setRows((prev) => prev.map((h) => (selected.has(h.id) ? { ...h, ...patch } : h)));
    await bulkAction("hooks", ids, patch, "/hooks");
    toast(`${ids.length} ${label}`);
    setSelected(new Set());
    router.refresh();
  }

  const hasAny = rows.some((h) => !h.archived_at);

  return (
    <PageContainer>
      <PageHeader
        title="Hook Library / Hook Lab"
        subtitle="Your database of high-performing hooks you can reuse and customize."
        icon={<Zap size={18} />}
        actions={
          <Button variant="primary" onClick={() => setModal({ open: true, item: null })}>
            <Plus size={16} /> Add Hook
          </Button>
        }
      />

      <div className="flex flex-col xl:flex-row gap-4 items-start">
        {/* LEFT — table */}
        <Card className="overflow-hidden flex-1 w-full min-w-0">
          {/* Toolbar */}
          <div className="p-3 border-b border-border flex flex-col gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] text-faint flex items-center gap-1 mr-1">
                <ListChecks size={13} /> Filters
              </span>
              <CheckboxFilter
                label="Hook Type"
                options={HOOK_TYPES.map((h) => ({ value: h, label: titleCase(h) }))}
                selected={typeF}
                onChange={(v) => setF({ type: v })}
              />
              <CheckboxFilter
                label="Emotional Driver"
                options={EMOTIONAL_DRIVERS.map((d) => ({ value: d, label: titleCase(d) }))}
                selected={driverF}
                onChange={(v) => setF({ driver: v })}
              />
              <CheckboxFilter
                label="Platform"
                options={PLATFORMS.map((p) => ({ value: p, label: PLATFORM_META[p].label }))}
                selected={platformF}
                onChange={(v) => setF({ platform: v })}
              />
              {lookups.pillars.length ? (
                <CheckboxFilter
                  label="Pillar"
                  options={lookups.pillars.map((p) => ({ value: p.id, label: p.label }))}
                  selected={pillarF}
                  onChange={(v) => setF({ pillar: v })}
                />
              ) : null}
              {creatorOptions.length > 1 ? (
                <CheckboxFilter
                  label="Creator"
                  options={creatorOptions}
                  selected={creatorF}
                  onChange={(v) => setF({ creator: v })}
                />
              ) : null}
              <CheckboxFilter
                label="Source"
                options={[{ value: "curated", label: "My curated" }, { value: "creator_import", label: "From creators" }]}
                selected={sourceF}
                onChange={(v) => setF({ source: v })}
              />
              <Checkbox checked={favOnly} onChange={(v) => setF({ fav: v })} label="★ Favorites" />
              <div className="flex-1" />
              <SearchInput value={q} onChange={(v) => setF({ q: v })} placeholder="Search hooks…" className="w-full sm:w-56" />
              {(typeF.length || driverF.length || platformF.length || pillarF.length || creatorF.length || sourceF.length || favOnly) ? (
                <button
                  onClick={() => setF({ type: [], driver: [], platform: [], pillar: [], creator: [], source: [], fav: false })}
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
              <Button size="sm" variant="secondary" onClick={() => runBulk({ archived_at: new Date().toISOString() }, "archived")}>
                <Archive size={14} /> Archive
              </Button>
              <Button size="sm" variant="secondary" onClick={() => runBulk({ archived_at: null }, "restored")}>
                <ArchiveRestore size={14} /> Restore
              </Button>
              <Button size="sm" variant="danger" onClick={async () => {
                const ids = [...selected];
                setRows((prev) => prev.filter((h) => !selected.has(h.id)));
                setSelected(new Set());
                for (const id of ids) await deleteRecord("hooks", id, "/hooks");
                toast(`${ids.length} deleted`);
                router.refresh();
              }}>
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
                icon={<Zap size={24} />}
                title={hasAny ? "No matching hooks" : "No hooks yet"}
                description={hasAny ? "Try adjusting your search or filters." : "Add your first hook to start building your library."}
                action={<Button variant="primary" size="sm" onClick={() => setModal({ open: true, item: null })}><Plus size={14} /> Add Hook</Button>}
              />
            ) : (
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-border text-left">
                    <th className="w-10 pl-4 py-2.5">
                      <Checkbox checked={allOnPageSelected} onChange={toggleSelectAll} />
                    </th>
                    <th className="w-8 py-2.5 px-1"></th>
                    <th className="w-10 py-2.5 px-1 text-faint text-[11px]">#</th>
                    <th className="py-2.5 px-2"><SortHeader label="Hook" active={sort.key === "title"} direction={sort.dir} onClick={() => toggleSort("title")} /></th>
                    <th className="py-2.5 px-2 w-32"><SortHeader label="Type" active={sort.key === "hook_type"} direction={sort.dir} onClick={() => toggleSort("hook_type")} /></th>
                    <th className="py-2.5 px-2 w-28"><SortHeader label="Driver" active={sort.key === "emotional_driver"} direction={sort.dir} onClick={() => toggleSort("emotional_driver")} /></th>
                    <th className="py-2.5 px-2 w-24">Platforms</th>
                    <th className="py-2.5 px-2 w-20"><SortHeader label="Perf" active={sort.key === "performance_score"} direction={sort.dir} onClick={() => toggleSort("performance_score")} align="center" /></th>
                    <th className="py-2.5 px-2 w-16"><SortHeader label="Used" active={sort.key === "usage_count"} direction={sort.dir} onClick={() => toggleSort("usage_count")} align="center" /></th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((h, i) => (
                    <tr
                      key={h.id}
                      onClick={() => setSelectedId(h.id)}
                      className={`border-b border-border/60 hover:bg-card-2/50 transition-colors cursor-pointer ${detail?.id === h.id ? "bg-accent/8" : ""}`}
                    >
                      <td className="pl-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                        <Checkbox checked={selected.has(h.id)} onChange={() => toggleSelect(h.id)} />
                      </td>
                      <td className="py-2.5 px-1" onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => toggleFavorite(h)} className="text-faint hover:text-warning transition-colors">
                          <Star size={15} className={h.favorite ? "fill-warning text-warning" : ""} />
                        </button>
                      </td>
                      <td className="py-2.5 px-1 text-faint text-xs tabular-nums">{(page - 1) * pageSize + i + 1}</td>
                      <td className="py-2.5 px-2">
                        <p className="text-fg font-medium line-clamp-2 max-w-md">{h.title}</p>
                        <p className="text-[11px] text-faint mt-0.5">
                          {h.creator_id ? (lookups.map.creator[h.creator_id] ?? "Creator") : titleCase(h.hook_type)}
                        </p>
                      </td>
                      <td className="py-2.5 px-2"><Badge tone="violet">{titleCase(h.hook_type)}</Badge></td>
                      <td className="py-2.5 px-2">
                        {h.emotional_driver ? <Badge tone="blue">{titleCase(h.emotional_driver)}</Badge> : <span className="text-xs text-faint">—</span>}
                      </td>
                      <td className="py-2.5 px-2"><PlatformRow platforms={h.platform_fit} size={18} max={3} /></td>
                      <td className="py-2.5 px-2 text-center">
                        <div className="inline-flex"><ScoreRing value={h.performance_score} size={34} stroke={3} /></div>
                      </td>
                      <td className="py-2.5 px-2 text-center text-muted tabular-nums">{h.usage_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Footer */}
          {filtered.length > 0 ? (
            <div className="p-3 border-t border-border">
              <Pagination page={safePage} pageCount={pageCount} onPage={(p) => setF({ page: p })} total={filtered.length} pageSize={pageSize} onPageSize={(n) => setF({ pageSize: n })} />
            </div>
          ) : null}
        </Card>

        {/* RIGHT — detail panel */}
        <div className="w-full xl:w-[360px] shrink-0">
          {detail ? (
            <Card className="p-5 space-y-5 cf-fade-in">
              <div className="flex items-start justify-between gap-2">
                <Quote size={20} className="text-accent shrink-0" />
                <button onClick={() => toggleFavorite(detail)} className="text-faint hover:text-warning transition-colors">
                  <Star size={18} className={detail.favorite ? "fill-warning text-warning" : ""} />
                </button>
              </div>
              <p className="text-lg font-semibold text-fg leading-snug">{detail.title}</p>

              <div className="flex flex-wrap gap-1.5">
                <Badge tone="violet">{titleCase(detail.hook_type)}</Badge>
                {detail.emotional_driver ? <Badge tone="blue">{titleCase(detail.emotional_driver)}</Badge> : null}
                {detail.creator_id ? <Badge tone="green" dot="#34d399">{lookups.map.creator[detail.creator_id] ?? "Creator"}</Badge> : null}
                {detail.favorite ? <Badge tone="amber" dot="#fbbf24">Favorite</Badge> : null}
              </div>

              {detail.description ? <p className="text-sm text-muted leading-relaxed">{detail.description}</p> : null}

              {detail.example_cta ? (
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-faint mb-1.5">Their CTA</p>
                  <p className="text-sm text-muted bg-card-2 rounded-md px-2.5 py-1.5 border border-border/60 leading-relaxed">{detail.example_cta}</p>
                </div>
              ) : null}
              {detail.example_caption ? (
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-faint mb-1.5">Their caption</p>
                  <p className="text-sm text-muted bg-card-2 rounded-md px-2.5 py-1.5 border border-border/60 leading-relaxed">{detail.example_caption}</p>
                </div>
              ) : null}

              <div className="flex items-center gap-4">
                <ScoreRing value={detail.performance_score} size={68} stroke={5} label="Performance" />
                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted flex items-center gap-1.5"><TrendingUp size={14} /> Times used</span>
                    <span className="text-fg font-medium tabular-nums">{detail.usage_count}</span>
                  </div>
                  {detail.pillar_id && lookups.map.pillar[detail.pillar_id] ? (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted">Pillar</span>
                      <span className="inline-flex items-center gap-1.5 text-fg">
                        <span className="h-2 w-2 rounded-full" style={{ background: lookups.map.pillarColor[detail.pillar_id] ?? "#7c5cff" }} />
                        <span className="truncate max-w-32">{lookups.map.pillar[detail.pillar_id]}</span>
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>

              <div>
                <p className="text-[11px] uppercase tracking-wide text-faint mb-1.5">Platform fit</p>
                {detail.platform_fit.length ? (
                  <PlatformRow platforms={detail.platform_fit} size={22} max={9} />
                ) : (
                  <p className="text-xs text-faint">No platforms tagged</p>
                )}
              </div>

              {detail.examples.length ? (
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-faint mb-1.5">Examples / how I've used it</p>
                  <ul className="space-y-1.5">
                    {detail.examples.map((e, i) => (
                      <li key={i} className="text-sm text-muted bg-card-2 rounded-md px-2.5 py-1.5 border border-border/60">{e}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {detail.variations.length ? (
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-faint mb-1.5">Variations</p>
                  <ul className="space-y-1.5">
                    {detail.variations.map((v, i) => (
                      <li key={i} className="text-sm text-muted bg-card-2 rounded-md px-2.5 py-1.5 border border-border/60">{v}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {detail.notes ? (
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-faint mb-1.5">Notes</p>
                  <p className="text-sm text-muted leading-relaxed">{detail.notes}</p>
                </div>
              ) : null}

              <div className="flex gap-2 pt-1 border-t border-border">
                <Button variant="secondary" size="sm" className="flex-1" onClick={() => setModal({ open: true, item: detail })}>
                  <Pencil size={14} /> Edit
                </Button>
                {detail.archived_at ? (
                  <Button variant="secondary" size="sm" onClick={() => doArchive(detail.id, true)}>
                    <ArchiveRestore size={14} /> Restore
                  </Button>
                ) : (
                  <Button variant="secondary" size="sm" onClick={() => doArchive(detail.id)}>
                    <Archive size={14} /> Archive
                  </Button>
                )}
                <Button variant="danger" size="icon" onClick={() => doDelete(detail.id)}>
                  <Trash2 size={14} />
                </Button>
              </div>
            </Card>
          ) : (
            <Card className="p-8">
              <EmptyState icon={<Quote size={22} />} title="No hook selected" description="Pick a hook from the table to see details." />
            </Card>
          )}
        </div>
      </div>

      <HookFormModal open={modal.open} onClose={() => setModal({ open: false })} lookups={lookups} initial={modal.item} />
    </PageContainer>
  );
}
