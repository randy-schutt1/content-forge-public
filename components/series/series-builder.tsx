"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  closestCenter,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  MoreHorizontal,
  GripVertical,
  Layers,
  Repeat,
  ListPlus,
  CalendarPlus,
  PlayCircle,
} from "lucide-react";
import { PageContainer } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PlatformBadge } from "@/components/ui/platform";
import { ContentStatusPill } from "@/components/ui/status";
import { ScoreRing } from "@/components/ui/score-ring";
import { Dropdown, MenuItem, Modal } from "@/components/ui/overlay";
import { EmptyState, toast } from "@/components/ui/feedback";
import { Field, Input, Textarea, Select } from "@/components/ui/form";
import {
  createRecord,
  updateRecord,
  deleteRecord,
  reorderPosts,
} from "@/server/actions/crud";
import {
  SERIES_STATUSES,
  CONTENT_STATUSES,
  PLATFORMS,
  PLATFORM_META,
  type SeriesStatus,
  type ContentStatus,
  type Platform,
  type BadgeTone,
} from "@/lib/constants";
import { titleCase } from "@/lib/utils";
import { format } from "date-fns";
import type { Series, SeriesPost } from "@/lib/types";
import type { Lookups } from "@/server/queries";

const STATUS_TONE: Record<SeriesStatus, BadgeTone> = {
  planning: "violet",
  active: "green",
  completed: "blue",
  archived: "neutral",
};

const POSTED_STATUSES: ContentStatus[] = ["posted", "reviewed", "repurposed"];

function SortableRow({
  post,
  onEdit,
  onDelete,
}: {
  post: SeriesPost;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: post.id,
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };
  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-3 px-3 py-2.5 rounded-lg border border-border bg-card-2/40 hover:border-border-strong transition-colors group"
    >
      <button
        {...attributes}
        {...listeners}
        className="text-faint hover:text-fg cursor-grab active:cursor-grabbing shrink-0"
      >
        <GripVertical size={16} />
      </button>
      <Badge tone="violet">Part {post.part_number}</Badge>
      <div className="min-w-0 flex-1">
        <p className="text-sm text-fg truncate">{post.title}</p>
        {post.hook_text ? (
          <p className="text-xs text-faint truncate">{post.hook_text}</p>
        ) : null}
      </div>
      <div className="shrink-0">
        <ContentStatusPill status={post.status} />
      </div>
      <span className="text-xs text-muted w-24 text-right shrink-0">
        {post.scheduled_at ? (
          format(new Date(post.scheduled_at), "MMM d, h:mm a")
        ) : (
          <span className="text-faint">Unscheduled</span>
        )}
      </span>
      <div onClick={(e) => e.stopPropagation()} className="shrink-0">
        <Dropdown
          trigger={
            <button className="h-7 w-7 rounded-md flex items-center justify-center text-faint hover:text-fg hover:bg-card-2 opacity-0 group-hover:opacity-100">
              <MoreHorizontal size={16} />
            </button>
          }
        >
          {(close) => (
            <div onClick={close}>
              <MenuItem icon={<Pencil size={14} />} onClick={onEdit}>
                Edit
              </MenuItem>
              <MenuItem icon={<Trash2 size={14} />} tone="danger" onClick={onDelete}>
                Delete
              </MenuItem>
            </div>
          )}
        </Dropdown>
      </div>
    </div>
  );
}

export function SeriesBuilder({
  series: initialSeries,
  posts: initialPosts,
  lookups,
}: {
  series: Series;
  posts: SeriesPost[];
  lookups: Lookups;
}) {
  const router = useRouter();
  const path = `/series/${initialSeries.id}`;
  const [series, setSeries] = useState(initialSeries);
  const [posts, setPosts] = useState(initialPosts);
  const [editOpen, setEditOpen] = useState(false);
  const [postModal, setPostModal] = useState<{ open: boolean; post?: SeriesPost | null }>({
    open: false,
  });
  const [notes, setNotes] = useState(initialSeries.notes ?? "");

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const pillarName = series.pillar_id ? lookups.map.pillar?.[series.pillar_id] : null;
  const postedCount = posts.filter((p) => POSTED_STATUSES.includes(p.status)).length;
  const total = series.total_parts ?? posts.length;
  const pctComplete = total > 0 ? Math.round((postedCount / total) * 100) : 0;

  const scheduledCount = useMemo(
    () => posts.filter((p) => p.scheduled_at).length,
    [posts],
  );

  async function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIndex = posts.findIndex((p) => p.id === active.id);
    const newIndex = posts.findIndex((p) => p.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const reordered = arrayMove(posts, oldIndex, newIndex).map((p, i) => ({
      ...p,
      part_number: i + 1,
    }));
    setPosts(reordered);
    try {
      await reorderPosts("series_posts", reordered.map((p) => p.id), "part_number", path);
      router.refresh();
    } catch {
      toast("Could not reorder — reverting", "error");
      setPosts(initialPosts);
    }
  }

  async function deletePost(id: string) {
    setPosts((prev) => prev.filter((p) => p.id !== id));
    await deleteRecord("series_posts", id, path);
    toast("Part removed");
    router.refresh();
  }

  async function saveNotes() {
    if (notes === (series.notes ?? "")) return;
    await updateRecord("series", series.id, { notes }, path);
    setSeries((s) => ({ ...s, notes }));
    toast("Notes saved");
    router.refresh();
  }

  return (
    <PageContainer>
      <Link
        href="/series"
        className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-fg"
      >
        <ArrowLeft size={14} /> Back to series
      </Link>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-4">
        {/* Main */}
        <div className="space-y-4 min-w-0">
          {/* Header */}
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <Layers size={16} className="text-accent" />
                  <h1 className="text-lg font-semibold text-fg truncate">{series.name}</h1>
                  <Badge tone={STATUS_TONE[series.status]}>{titleCase(series.status)}</Badge>
                </div>
                {series.description ? (
                  <p className="text-sm text-muted">{series.description}</p>
                ) : null}
              </div>
              <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
                <Pencil size={14} /> Edit
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-4 text-xs text-muted">
              {series.platform ? <PlatformBadge platform={series.platform} size={18} /> : null}
              {series.cadence ? (
                <span className="flex items-center gap-1.5">
                  <Repeat size={13} /> {series.cadence}
                </span>
              ) : null}
              {series.total_parts != null ? (
                <span className="flex items-center gap-1.5">
                  <Layers size={13} /> {series.total_parts} parts
                </span>
              ) : null}
              {pillarName ? (
                <span className="flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{
                      background: lookups.map.pillarColor?.[series.pillar_id!] ?? "#7c5cff",
                    }}
                  />
                  {pillarName}
                </span>
              ) : null}
            </div>
          </Card>

          {/* Parts (DND sortable) */}
          <Card>
            <CardHeader>
              <CardTitle>Parts</CardTitle>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPostModal({ open: true, post: null })}
              >
                <Plus size={14} /> Add Part
              </Button>
            </CardHeader>
            <CardContent>
              {posts.length === 0 ? (
                <EmptyState
                  icon={<ListPlus size={24} />}
                  title="No parts yet"
                  description="Add parts and drag to reorder the episode sequence."
                  action={
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => setPostModal({ open: true, post: null })}
                    >
                      <Plus size={14} /> Add Part
                    </Button>
                  }
                />
              ) : (
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={onDragEnd}
                >
                  <SortableContext
                    items={posts.map((p) => p.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="space-y-2">
                      {posts.map((p) => (
                        <SortableRow
                          key={p.id}
                          post={p}
                          onEdit={() => setPostModal({ open: true, post: p })}
                          onDelete={() => deletePost(p.id)}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right column */}
        <div className="space-y-4">
          <Card className="p-4 flex flex-col items-center text-center">
            <h3 className="text-sm font-semibold text-fg mb-3 self-start">Progress Tracker</h3>
            <ScoreRing value={pctComplete} size={120} stroke={9} label="complete" />
            <p className="text-xs text-muted mt-3">
              {postedCount} of {total || 0} parts posted
            </p>
          </Card>

          <Card className="p-4">
            <h3 className="text-sm font-semibold text-fg mb-3">Series Overview</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-card-2 border border-border p-3">
                <p className="text-[11px] text-faint">Parts created</p>
                <p className="text-xl font-semibold tabular-nums">{posts.length}</p>
              </div>
              <div className="rounded-lg bg-card-2 border border-border p-3">
                <p className="text-[11px] text-faint">Scheduled</p>
                <p className="text-xl font-semibold tabular-nums">{scheduledCount}</p>
              </div>
              <div className="rounded-lg bg-card-2 border border-border p-3">
                <p className="text-[11px] text-faint">Posted</p>
                <p className="text-xl font-semibold tabular-nums">{postedCount}</p>
              </div>
              <div className="rounded-lg bg-card-2 border border-border p-3">
                <p className="text-[11px] text-faint">Target</p>
                <p className="text-xl font-semibold tabular-nums">
                  {series.total_parts ?? "—"}
                </p>
              </div>
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="text-sm font-semibold text-fg mb-3">Quick Actions</h3>
            <div className="space-y-2">
              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-start"
                onClick={() => setPostModal({ open: true, post: null })}
              >
                <ListPlus size={14} /> Add a part
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-start"
                onClick={() => setEditOpen(true)}
              >
                <CalendarPlus size={14} /> Edit cadence & timeline
              </Button>
              <Link href="/calendar" className="block">
                <Button variant="ghost" size="sm" className="w-full justify-start">
                  <PlayCircle size={14} /> View on calendar
                </Button>
              </Link>
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="text-sm font-semibold text-fg mb-3">Notes</h3>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={saveNotes}
              placeholder="Ideas, scripts, references for this series…"
              className="min-h-28"
            />
          </Card>
        </div>
      </div>

      <SeriesEditModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        series={series}
        lookups={lookups}
        path={path}
        onSaved={(patch) => setSeries((s) => ({ ...s, ...patch }))}
      />
      <PartModal
        open={postModal.open}
        post={postModal.post ?? null}
        seriesId={series.id}
        nextPart={posts.length + 1}
        path={path}
        onClose={() => setPostModal({ open: false })}
        onCreated={(p) => setPosts((prev) => [...prev, p])}
        onUpdated={(p) => setPosts((prev) => prev.map((x) => (x.id === p.id ? p : x)))}
      />
    </PageContainer>
  );
}

function SeriesEditModal({
  open,
  onClose,
  series,
  lookups,
  path,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  series: Series;
  lookups: Lookups;
  path: string;
  onSaved: (patch: Partial<Series>) => void;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: series.name,
    description: series.description ?? "",
    status: series.status,
    platform: (series.platform ?? "") as Platform | "",
    cadence: series.cadence ?? "",
    total_parts: series.total_parts?.toString() ?? "",
    start_date: series.start_date ?? "",
    pillar_id: series.pillar_id ?? "",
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
    const patch: Partial<Series> = {
      name: form.name,
      description: form.description || null,
      status: form.status,
      platform: form.platform || null,
      cadence: form.cadence || null,
      total_parts: form.total_parts ? Number(form.total_parts) : null,
      start_date: form.start_date || null,
      pillar_id: form.pillar_id || null,
    };
    try {
      await updateRecord("series", series.id, patch, path);
      onSaved(patch);
      toast("Series updated");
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
      title="Edit series"
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={saving}>
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Name">
          <Input value={form.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label="Description">
          <Textarea
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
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
            <Input value={form.cadence} onChange={(e) => set("cadence", e.target.value)} />
          </Field>
          <Field label="Total parts">
            <Input
              type="number"
              value={form.total_parts}
              onChange={(e) => set("total_parts", e.target.value)}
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

function PartModal({
  open,
  post,
  seriesId,
  nextPart,
  path,
  onClose,
  onCreated,
  onUpdated,
}: {
  open: boolean;
  post: SeriesPost | null;
  seriesId: string;
  nextPart: number;
  path: string;
  onClose: () => void;
  onCreated: (p: SeriesPost) => void;
  onUpdated: (p: SeriesPost) => void;
}) {
  const router = useRouter();
  const editing = Boolean(post?.id);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: post?.title ?? "",
    status: (post?.status ?? "idea") as ContentStatus,
    scheduled_at: post?.scheduled_at ? post.scheduled_at.slice(0, 16) : "",
    hook_text: post?.hook_text ?? "",
  });

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function submit() {
    if (!form.title.trim()) {
      toast("Title is required", "error");
      return;
    }
    setSaving(true);
    const payload = {
      series_id: seriesId,
      title: form.title,
      status: form.status,
      scheduled_at: form.scheduled_at ? new Date(form.scheduled_at).toISOString() : null,
      hook_text: form.hook_text || null,
    };
    try {
      if (editing && post?.id) {
        await updateRecord("series_posts", post.id, payload, path);
        onUpdated({ ...post, ...payload } as SeriesPost);
        toast("Part updated");
      } else {
        const row = (await createRecord(
          "series_posts",
          { ...payload, part_number: nextPart },
          path,
          form.title,
        )) as SeriesPost;
        onCreated(row);
        toast("Part added");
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
      title={editing ? "Edit part" : "Add part"}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={saving}>
            {saving ? "Saving…" : editing ? "Save changes" : "Add part"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Title">
          <Input
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            placeholder="What is this part about?"
            autoFocus
          />
        </Field>
        <Field label="Hook / first line">
          <Textarea
            value={form.hook_text}
            onChange={(e) => set("hook_text", e.target.value)}
            className="min-h-16"
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Status">
            <Select
              value={form.status}
              onChange={(e) => set("status", e.target.value as ContentStatus)}
            >
              {CONTENT_STATUSES.filter((s) => s !== "archived").map((s) => (
                <option key={s} value={s}>
                  {titleCase(s)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Schedule for">
            <Input
              type="datetime-local"
              value={form.scheduled_at}
              onChange={(e) => set("scheduled_at", e.target.value)}
            />
          </Field>
        </div>
      </div>
    </Modal>
  );
}
