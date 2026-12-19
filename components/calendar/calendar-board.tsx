"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
  DragOverlay,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  CalendarDays,
  Inbox,
  GripVertical,
  Trash2,
} from "lucide-react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs } from "@/components/ui/tabs";
import { CheckboxFilter } from "@/components/ui/filters";
import { Modal } from "@/components/ui/overlay";
import { CONTENT_STATUS_META, PLATFORMS, PLATFORM_META, type Platform } from "@/lib/constants";
import { PlatformRow } from "@/components/ui/platform";
import { ContentStatusPill } from "@/components/ui/status";
import { toast } from "@/components/ui/feedback";
import { ContentFormModal } from "@/components/content/content-form-modal";
import { clearCalendarSchedule } from "@/server/actions/calendar";
import { moveContentToDate } from "@/server/actions/crud";
import type { ContentItem } from "@/lib/types";
import type { Lookups } from "@/server/queries";
import Link from "next/link";

function statusColor(item: ContentItem) {
  return CONTENT_STATUS_META[item.status]?.dot ?? "#7c5cff";
}

function ContentChip({ item, overlay }: { item: ContentItem; overlay?: boolean }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: item.id, data: { item } });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={`group rounded-md border bg-card px-1.5 py-1 cursor-grab active:cursor-grabbing transition-shadow ${
        isDragging ? "opacity-40" : ""
      } ${overlay ? "shadow-2xl rotate-1" : ""}`}
      style={{ borderColor: `${statusColor(item)}40` }}
    >
      <div className="flex items-center gap-1">
        <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ background: statusColor(item) }} />
        <span className="text-[11px] text-fg truncate flex-1 leading-tight">{item.title}</span>
      </div>
      <div className="flex items-center gap-1 mt-0.5 pl-2.5">
        <PlatformRow platforms={item.platforms.map((p) => p.platform as Platform)} size={12} max={2} />
      </div>
    </div>
  );
}

function DayCell({
  day,
  inMonth,
  items,
  onCreate,
  onOpen,
}: {
  day: Date;
  inMonth: boolean;
  items: ContentItem[];
  onCreate: () => void;
  onOpen: (id: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: day.toISOString(), data: { day } });
  return (
    <div
      ref={setNodeRef}
      className={`min-h-28 border-b border-r border-border p-1.5 flex flex-col gap-1 transition-colors ${
        inMonth ? "" : "bg-panel/40"
      } ${isOver ? "bg-accent/10 ring-1 ring-inset ring-accent/40" : ""}`}
    >
      <div className="flex items-center justify-between">
        <span
          className={`text-xs tabular-nums h-5 w-5 flex items-center justify-center rounded-full ${
            isToday(day) ? "bg-accent text-white font-semibold" : inMonth ? "text-muted" : "text-faint"
          }`}
        >
          {format(day, "d")}
        </span>
        <button onClick={onCreate} className="opacity-0 hover:opacity-100 focus:opacity-100 text-faint hover:text-accent">
          <Plus size={13} />
        </button>
      </div>
      <div className="space-y-1 flex-1">
        {items.map((it) => (
          <div key={it.id} onDoubleClick={() => onOpen(it.id)}>
            <ContentChip item={it} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function CalendarBoard({ items: initial, lookups }: { items: ContentItem[]; lookups: Lookups }) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [cursor, setCursor] = useState(new Date());
  const [view, setView] = useState("month");
  const [statusF, setStatusF] = useState<string[]>([]);
  const [platformF, setPlatformF] = useState<string[]>([]);
  const [pillarF, setPillarF] = useState<string[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [createFor, setCreateFor] = useState<Date | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  const visible = useMemo(() => {
    return items.filter((i) => {
      if (i.archived_at || i.deleted_at) return false;
      if (statusF.length && !statusF.includes(i.status)) return false;
      if (platformF.length && !i.platforms.some((p) => platformF.includes(p.platform))) return false;
      if (pillarF.length && !(i.pillar_id && pillarF.includes(i.pillar_id))) return false;
      return true;
    });
  }, [items, statusF, platformF, pillarF]);

  const scheduled = visible.filter((i) => i.scheduled_at);
  const unscheduled = visible.filter((i) => !i.scheduled_at);

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursor), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(cursor), { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  }, [cursor]);

  function itemsForDay(day: Date) {
    return scheduled.filter((i) => i.scheduled_at && isSameDay(new Date(i.scheduled_at), day));
  }

  async function onDragEnd(e: DragEndEvent) {
    setActiveId(null);
    const item = e.active.data.current?.item as ContentItem | undefined;
    const day = e.over?.data.current?.day as Date | undefined;
    if (!item || !day) return;
    // Preserve time-of-day if it had one, else 9am.
    const prev = item.scheduled_at ? new Date(item.scheduled_at) : null;
    const target = new Date(day);
    target.setHours(prev?.getHours() ?? 9, prev?.getMinutes() ?? 0, 0, 0);
    const iso = target.toISOString();
    setItems((list) => list.map((i) => (i.id === item.id ? { ...i, scheduled_at: iso, status: i.status === "idea" ? "scheduled" : i.status } : i)));
    try {
      await moveContentToDate(item.id, iso);
      toast(`Moved to ${format(target, "MMM d")}`);
      router.refresh();
    } catch {
      toast("Could not move — reverting", "error");
      setItems(initial);
    }
  }

  async function clearCalendar() {
    setClearing(true);
    const previous = items;
    setItems((list) => list.map((item) => (item.scheduled_at ? { ...item, scheduled_at: null, day_number: null, status: item.status === "scheduled" ? "idea" : item.status } : item)));
    try {
      const result = await clearCalendarSchedule("/calendar");
      toast(result.cleared ? `Cleared ${result.cleared} scheduled items` : "Calendar was already clear");
      setConfirmClearOpen(false);
      router.refresh();
    } catch {
      setItems(previous);
      toast("Could not clear calendar", "error");
    } finally {
      setClearing(false);
    }
  }

  const activeItem = items.find((i) => i.id === activeId) ?? null;

  return (
    <PageContainer>
      <PageHeader
        title="Content Calendar"
        subtitle="Plan, organize, and move content with ease."
        icon={<CalendarDays size={18} />}
        actions={
          <>
            <Button variant="danger" onClick={() => setConfirmClearOpen(true)} disabled={scheduled.length === 0}>
              <Trash2 size={16} /> Clear Calendar
            </Button>
            <Button variant="primary" onClick={() => { setCreateFor(null); setModalOpen(true); }}>
              <Plus size={16} /> New Content
            </Button>
          </>
        }
      />

      {/* Controls */}
      <div className="flex items-center gap-3 flex-wrap">
        <Tabs tabs={[{ value: "month", label: "Month" }, { value: "list", label: "List" }]} value={view} onChange={setView} size="sm" />
        <div className="flex items-center gap-1">
          <button onClick={() => setCursor((c) => addMonths(c, -1))} className="h-8 w-8 rounded-lg border border-border bg-card-2 flex items-center justify-center text-muted hover:text-fg"><ChevronLeft size={16} /></button>
          <span className="text-sm font-semibold px-2 min-w-32 text-center">{format(cursor, "MMMM yyyy")}</span>
          <button onClick={() => setCursor((c) => addMonths(c, 1))} className="h-8 w-8 rounded-lg border border-border bg-card-2 flex items-center justify-center text-muted hover:text-fg"><ChevronRight size={16} /></button>
          <Button variant="ghost" size="sm" onClick={() => setCursor(new Date())}>Today</Button>
        </div>
        <div className="flex-1" />
        <CheckboxFilter label="Status" options={Object.keys(CONTENT_STATUS_META).map((s) => ({ value: s, label: CONTENT_STATUS_META[s as keyof typeof CONTENT_STATUS_META].label }))} selected={statusF} onChange={setStatusF} />
        <CheckboxFilter label="Platform" options={PLATFORMS.map((p) => ({ value: p, label: PLATFORM_META[p].label }))} selected={platformF} onChange={setPlatformF} />
        <CheckboxFilter label="Pillar" options={lookups.pillars.map((p) => ({ value: p.id, label: p.label }))} selected={pillarF} onChange={setPillarF} />
      </div>

      <DndContext
        sensors={sensors}
        onDragStart={(e: DragStartEvent) => setActiveId(String(e.active.id))}
        onDragEnd={onDragEnd}
      >
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_280px] gap-4">
          {/* Main calendar / list */}
          <Card className="overflow-hidden">
            {view === "month" ? (
              <>
                <div className="grid grid-cols-7 border-b border-border">
                  {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                    <div key={d} className="px-2 py-2 text-[11px] font-semibold text-faint uppercase tracking-wider border-r border-border last:border-r-0">{d}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7">
                  {days.map((day) => (
                    <DayCell
                      key={day.toISOString()}
                      day={day}
                      inMonth={isSameMonth(day, cursor)}
                      items={itemsForDay(day)}
                      onCreate={() => { setCreateFor(day); setModalOpen(true); }}
                      onOpen={(id) => router.push(`/content/${id}`)}
                    />
                  ))}
                </div>
              </>
            ) : (
              <div className="divide-y divide-border">
                {scheduled.length === 0 ? (
                  <p className="text-sm text-faint text-center py-12">Nothing scheduled. Drag ideas onto dates or set a date.</p>
                ) : (
                  [...scheduled]
                    .sort((a, b) => +new Date(a.scheduled_at!) - +new Date(b.scheduled_at!))
                    .map((c) => (
                      <Link key={c.id} href={`/content/${c.id}`} className="flex items-center gap-4 px-4 py-3 hover:bg-card-2/50">
                        <div className="w-16 text-center shrink-0">
                          <p className="text-xs text-faint">{format(new Date(c.scheduled_at!), "EEE")}</p>
                          <p className="text-lg font-semibold tabular-nums">{format(new Date(c.scheduled_at!), "d")}</p>
                          <p className="text-[10px] text-faint">{format(new Date(c.scheduled_at!), "MMM")}</p>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-fg truncate">{c.title}</p>
                          <p className="text-xs text-faint">{format(new Date(c.scheduled_at!), "h:mm a")}</p>
                        </div>
                        <PlatformRow platforms={c.platforms.map((p) => p.platform as Platform)} size={18} max={3} />
                        <ContentStatusPill status={c.status} />
                      </Link>
                    ))
                )}
              </div>
            )}
          </Card>

          {/* Unscheduled rail */}
          <Card className="flex flex-col max-h-[70vh]">
            <div className="px-4 py-3 border-b border-border flex items-center gap-2">
              <Inbox size={15} className="text-accent" />
              <span className="text-sm font-semibold">Unscheduled</span>
              <span className="text-xs text-faint ml-auto tabular-nums">{unscheduled.length}</span>
            </div>
            <div className="p-2 overflow-y-auto space-y-1.5">
              {unscheduled.length === 0 ? (
                <p className="text-xs text-faint text-center py-8">Everything is scheduled 🎉</p>
              ) : (
                unscheduled.map((it) => (
                  <div key={it.id} className="flex items-start gap-1" onDoubleClick={() => router.push(`/content/${it.id}`)}>
                    <GripVertical size={13} className="text-faint mt-1.5 shrink-0" />
                    <div className="flex-1"><ContentChip item={it} /></div>
                  </div>
                ))
              )}
              <p className="text-[10px] text-faint text-center pt-2">Drag onto a date to schedule</p>
            </div>
          </Card>
        </div>

        <DragOverlay>{activeItem ? <ContentChip item={activeItem} overlay /> : null}</DragOverlay>
      </DndContext>

      <ContentFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        lookups={lookups}
        path="/calendar"
        initial={createFor ? ({ scheduled_at: (() => { const d = new Date(createFor); d.setHours(9, 0, 0, 0); return d.toISOString(); })(), status: "scheduled" } as Partial<ContentItem>) : null}
      />
      <Modal
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        title="Clear calendar?"
        description="This removes scheduled dates from calendar items but keeps the content in your library."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmClearOpen(false)} disabled={clearing}>
              Cancel
            </Button>
            <Button variant="danger" onClick={clearCalendar} disabled={clearing}>
              <Trash2 size={14} /> {clearing ? "Clearing..." : `Clear ${scheduled.length} items`}
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">
          Scheduled content will move back to the unscheduled rail. This will not delete posts, drafts, assets, or notes.
        </p>
      </Modal>
    </PageContainer>
  );
}
