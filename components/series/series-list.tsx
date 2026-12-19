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
  Layers,
  Repeat,
  X,
} from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SearchInput } from "@/components/ui/search";
import { CheckboxFilter } from "@/components/ui/filters";
import { useUrlState } from "@/lib/hooks/use-url-state";
import { PlatformBadge } from "@/components/ui/platform";
import { Dropdown, MenuItem, Modal } from "@/components/ui/overlay";
import { EmptyState, Progress, toast } from "@/components/ui/feedback";
import { Field, Input, Textarea, Select, Checkbox } from "@/components/ui/form";
import {
  createRecord,
  archiveRecord,
  restoreRecord,
  deleteRecord,
} from "@/server/actions/crud";
import {
  SERIES_STATUSES,
  PLATFORMS,
  PLATFORM_META,
  type SeriesStatus,
  type Platform,
  type BadgeTone,
} from "@/lib/constants";
import { titleCase } from "@/lib/utils";
import type { Series, SeriesPost } from "@/lib/types";
import type { Lookups } from "@/server/queries";

const STATUS_TONE: Record<SeriesStatus, BadgeTone> = {
  planning: "violet",
  active: "green",
  completed: "blue",
  archived: "neutral",
};

const POSTED_STATUSES = ["posted", "reviewed", "repurposed"];

export function SeriesList({
  series: initial,
  posts,
  lookups,
  openNew = false,
}: {
  series: Series[];
  posts: SeriesPost[];
  lookups: Lookups;
  openNew?: boolean;
}) {
  const router = useRouter();
  const [series, setSeries] = useState(initial);
  const [f, setF] = useUrlState({ q: "", status: [] as string[], archived: false as boolean });
  const { q, status: statusF, archived: showArchived } = f;
  const [modalOpen, setModalOpen] = useState(openNew);

  const postedCounts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const p of posts) {
      if (POSTED_STATUSES.includes(p.status)) c[p.series_id] = (c[p.series_id] ?? 0) + 1;
    }
    return c;
  }, [posts]);

  const filtered = useMemo(() => {
    let rows = series.filter((s) => (showArchived ? true : !s.archived_at));
    if (q.trim()) {
      const needle = q.toLowerCase();
      rows = rows.filter(
        (s) =>
          s.name.toLowerCase().includes(needle) ||
          (s.description ?? "").toLowerCase().includes(needle) ||
          s.tags.some((t) => t.toLowerCase().includes(needle)),
      );
    }
    if (statusF.length) rows = rows.filter((s) => statusF.includes(s.status));
    return rows;
  }, [series, q, statusF, showArchived]);

  async function doArchive(id: string, restore = false) {
    setSeries((prev) =>
      prev.map((s) =>
        s.id === id ? { ...s, archived_at: restore ? null : new Date().toISOString() } : s,
      ),
    );
    if (restore) await restoreRecord("series", id, "/series");
    else await archiveRecord("series", id, "/series");
    toast(restore ? "Restored" : "Archived");
    router.refresh();
  }

  async function doDelete(id: string) {
    setSeries((prev) => prev.filter((s) => s.id !== id));
    await deleteRecord("series", id, "/series");
    toast("Deleted");
    router.refresh();
  }

  return (
    <PageContainer>
      <PageHeader
        title="Series"
        subtitle="Build episodic, multi-part content that compounds over time."
        icon={<Layers size={18} />}
        actions={
          <Button variant="primary" onClick={() => setModalOpen(true)}>
            <Plus size={16} /> New Series
          </Button>
        }
      />

      <div className="flex items-center gap-2 flex-wrap">
        <SearchInput
          value={q}
          onChange={(v) => setF({ q: v })}
          placeholder="Search series…"
          className="w-full sm:w-64"
        />
        <CheckboxFilter
          label="Status"
          options={SERIES_STATUSES.map((s) => ({ value: s, label: titleCase(s) }))}
          selected={statusF}
          onChange={(v) => setF({ status: v })}
        />
        <Checkbox checked={showArchived} onChange={(v) => setF({ archived: v })} label="Show archived" />
        {statusF.length || q ? (
          <button
            onClick={() => setF({ status: [], q: "" })}
            className="text-xs text-accent hover:underline flex items-center gap-1"
          >
            <X size={12} /> Clear
          </button>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Layers size={24} />}
            title={q || statusF.length ? "No matching series" : "No series yet"}
            description={
              q || statusF.length
                ? "Try adjusting your search or filters."
                : "Create your first series to plan recurring, episodic content."
            }
            action={
              <Button variant="primary" size="sm" onClick={() => setModalOpen(true)}>
                <Plus size={14} /> New Series
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((s) => {
            const posted = postedCounts[s.id] ?? 0;
            const total = s.total_parts ?? 0;
            const progress = total > 0 ? (posted / total) * 100 : 0;
            return (
              <Card
                key={s.id}
                onClick={() => router.push(`/series/${s.id}`)}
                className={`p-4 flex flex-col gap-3 cursor-pointer hover:border-border-strong transition-colors group ${
                  s.archived_at ? "opacity-60" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/series/${s.id}`}
                      className="text-sm font-semibold text-fg truncate hover:underline hover:text-accent block"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {s.name}
                    </Link>
                    {s.description ? (
                      <p className="text-xs text-muted line-clamp-2 mt-0.5">{s.description}</p>
                    ) : null}
                  </div>
                  <div
                    className="flex items-center gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Badge tone={STATUS_TONE[s.status]}>{titleCase(s.status)}</Badge>
                    <Dropdown
                      trigger={
                        <button className="h-7 w-7 rounded-md flex items-center justify-center text-faint hover:text-fg hover:bg-card-2 opacity-0 group-hover:opacity-100">
                          <MoreHorizontal size={16} />
                        </button>
                      }
                    >
                      {(close) => (
                        <div onClick={close}>
                          {s.archived_at ? (
                            <MenuItem
                              icon={<ArchiveRestore size={14} />}
                              onClick={() => doArchive(s.id, true)}
                            >
                              Restore
                            </MenuItem>
                          ) : (
                            <MenuItem
                              icon={<Archive size={14} />}
                              onClick={() => doArchive(s.id)}
                            >
                              Archive
                            </MenuItem>
                          )}
                          <MenuItem
                            icon={<Trash2 size={14} />}
                            tone="danger"
                            onClick={() => doDelete(s.id)}
                          >
                            Delete
                          </MenuItem>
                        </div>
                      )}
                    </Dropdown>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs text-faint">
                  {s.platform ? <PlatformBadge platform={s.platform} size={18} /> : null}
                  {s.cadence ? (
                    <span className="flex items-center gap-1">
                      <Repeat size={12} /> {s.cadence}
                    </span>
                  ) : null}
                  {s.total_parts != null ? (
                    <span className="tabular-nums">{s.total_parts} parts</span>
                  ) : null}
                </div>

                <div className="mt-auto pt-1">
                  <div className="flex items-center justify-between text-[11px] text-faint mb-1">
                    <span>Posted parts</span>
                    <span className="tabular-nums">
                      {posted}
                      {total > 0 ? ` / ${total}` : ""}
                    </span>
                  </div>
                  <Progress value={progress} tone="success" />
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <SeriesFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        lookups={lookups}
      />
    </PageContainer>
  );
}

function SeriesFormModal({
  open,
  onClose,
  lookups,
}: {
  open: boolean;
  onClose: () => void;
  lookups: Lookups;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    status: "planning" as SeriesStatus,
    platform: "" as Platform | "",
    cadence: "",
    total_parts: "",
    start_date: "",
    pillar_id: "",
  });

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function submit() {
    if (!form.name.trim()) {
      toast("Name is required", "error");
      return;
    }
    setSaving(true);
    try {
      await createRecord(
        "series",
        {
          name: form.name,
          description: form.description || null,
          status: form.status,
          platform: form.platform || null,
          cadence: form.cadence || null,
          total_parts: form.total_parts ? Number(form.total_parts) : null,
          start_date: form.start_date || null,
          pillar_id: form.pillar_id || null,
        },
        "/series",
        form.name,
      );
      toast("Series created");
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
      title="New series"
      description="Set the cadence and structure — add parts in the builder."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={saving}>
            {saving ? "Saving…" : "Create series"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Name">
          <Input
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            placeholder="e.g. AI Myths Debunked"
            autoFocus
          />
        </Field>
        <Field label="Description">
          <Textarea
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
            placeholder="What is this series about?"
            className="min-h-16"
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Status">
            <Select
              value={form.status}
              onChange={(e) => set("status", e.target.value as SeriesStatus)}
            >
              {SERIES_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {titleCase(s)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Platform">
            <Select
              value={form.platform}
              onChange={(e) => set("platform", e.target.value as Platform | "")}
            >
              <option value="">— None —</option>
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {PLATFORM_META[p].label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Cadence">
            <Input
              value={form.cadence}
              onChange={(e) => set("cadence", e.target.value)}
              placeholder="e.g. Weekly"
            />
          </Field>
          <Field label="Total parts">
            <Input
              type="number"
              value={form.total_parts}
              onChange={(e) => set("total_parts", e.target.value)}
              placeholder="0"
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start date">
            <Input
              type="date"
              value={form.start_date}
              onChange={(e) => set("start_date", e.target.value)}
            />
          </Field>
          <Field label="Pillar">
            <Select value={form.pillar_id} onChange={(e) => set("pillar_id", e.target.value)}>
              <option value="">— None —</option>
              {lookups.pillars.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </div>
    </Modal>
  );
}
