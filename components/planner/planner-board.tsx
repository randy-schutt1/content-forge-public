"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCenter,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  CalendarClock,
  CalendarPlus,
  ChevronDown,
  Dices,
  GripVertical,
  Lock,
  LockOpen,
  Pencil,
  Shuffle,
  Sliders,
  WandSparkles,
} from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/form";
import { EmptyState, toast } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/overlay";
import { Tabs } from "@/components/ui/tabs";
import { updateRecord } from "@/server/actions/crud";
import { savePlanToCalendar } from "@/server/actions/planner";
import { generateWeek, buildPool, rerollSlot, type PlanSlot } from "@/lib/planner/randomize";
import {
  buildPlannerDates,
  generateDailyTcthhSlots,
  type TcthhGeneratedSlot,
  type TcthhPlannerSource,
} from "@/lib/planner/tcthh";
import {
  PLANNER_DIAL_MAX,
  buildPostTimeSlots,
  distributePlannerDials,
  formatDialMultiplier,
  formatDialPercent,
  parsePlannerDial,
  setPillarDial,
  shufflePlannerDials,
  zeroPlannerDials,
} from "@/lib/planner/controls";
import {
  PLATFORMS,
  PLATFORM_META,
  PLATFORM_FORMATS,
  type Platform,
  type PlatformFormat,
} from "@/lib/constants";
import { cn, titleCase } from "@/lib/utils";
import type { Cta, Hook, Pillar, Topic } from "@/lib/types";

const DOW_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** yyyy-mm-dd for the coming Monday (or today if today is Monday). */
function comingMonday(): string {
  const d = new Date();
  const shift = (8 - d.getDay()) % 7;
  d.setDate(d.getDate() + shift);
  return isoDate(d);
}

function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + days);
  return isoDate(d);
}

function localDateOf(iso: string): string {
  const d = new Date(iso);
  return isoDate(d);
}

type LocalPillar = { id: string; name: string; color: string | null; weight: number };
type LocalTopic = { id: string; name: string; pillar_id: string | null; weight: number; enabled: boolean };

type EditablePlanSlot = Omit<PlanSlot, "pillarId" | "topicId"> & {
  pillarId: string | null;
  topicId: string | null;
};

/** A generated slot the user can lock, re-roll, drag, and edit before saving. */
type EditableSlot = EditablePlanSlot & {
  id: string;
  title: string;
  platform: Platform;
  format: PlatformFormat;
  time: string;
  locked: boolean;
  hookId: string | null;
  ctaId: string | null;
  hookText: string;
  ctaText: string;
  caption: string;
  script: string;
  notes: string;
  sourceKind: "content_idea" | "content_item" | null;
  sourceId: string | null;
  sourceTopicLabel: string | null;
};

/** Already-scheduled calendar item shown dimmed in the week grid. */
export type ExistingScheduledItem = {
  id: string;
  title: string;
  scheduled_at: string;
  plannerKey: string | null;
};

function makeSlotId(s: { date: string; slot: number; topicId: string | null }, seed: number) {
  return `slot-${s.date}-${s.slot}-${s.topicId ?? "none"}-${seed}`;
}

function firstHookText(hook: Hook | undefined, topicName: string) {
  if (!hook) return `What most people miss about ${topicName}`;
  return hook.examples[0] || hook.variations[0] || hook.title;
}

function safePlatform(value: string | null | undefined, fallback: Platform): Platform {
  return PLATFORMS.includes(value as Platform) ? (value as Platform) : fallback;
}

function safeFormat(value: string | null | undefined, fallback: PlatformFormat): PlatformFormat {
  return PLATFORM_FORMATS.includes(value as PlatformFormat) ? (value as PlatformFormat) : fallback;
}

function normalizeSlotOrder(rows: EditableSlot[]) {
  const counts = new Map<string, number>();
  return rows.map((s) => {
    const next = counts.get(s.date) ?? 0;
    counts.set(s.date, next + 1);
    return { ...s, slot: next };
  });
}

function DraggableSlotCard({
  slot,
  pillar,
  onOpen,
  onPatch,
  onReroll,
}: {
  slot: EditableSlot;
  pillar: LocalPillar | undefined;
  onOpen: () => void;
  onPatch: (patch: Partial<EditableSlot>) => void;
  onReroll: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: slot.id });
  const { setNodeRef: setDropRef, isOver } = useDroppable({ id: `slot:${slot.id}` });
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined;

  return (
    <div ref={setDropRef}>
      <div
        ref={setNodeRef}
        style={style}
        className={cn(
          "rounded-lg border px-3 py-2.5 transition-colors",
          slot.locked ? "border-accent/40 bg-accent/5" : "border-border bg-card-2",
          isDragging && "opacity-50",
          isOver && !isDragging && "border-accent/60",
        )}
      >
        <div className="flex items-center gap-2">
          <button
            className="shrink-0 cursor-grab rounded-md p-1 text-faint hover:bg-card hover:text-fg active:cursor-grabbing"
            aria-label={`Drag ${slot.title}`}
            title="Drag to move this content"
            {...attributes}
            {...listeners}
          >
            <GripVertical size={14} />
          </button>
          <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: pillar?.color ?? "#7c5cff" }} />
          <button onClick={onOpen} className="min-w-0 flex-1 text-left" aria-label={`Open content editor for ${slot.title}`}>
            <span className="block truncate text-sm font-medium text-fg">{slot.title}</span>
            <span className="block truncate text-[11px] text-faint">
              {pillar?.name ?? "No pillar"} · {PLATFORM_META[slot.platform]?.short ?? slot.platform} · {slot.time}
            </span>
          </button>
          <button
            onClick={() => onPatch({ locked: !slot.locked })}
            className={cn("shrink-0 rounded-md p-1", slot.locked ? "text-accent" : "text-faint hover:text-fg")}
            aria-label={slot.locked ? `Unlock ${slot.title}` : `Lock ${slot.title}`}
            title={slot.locked ? "Unlock — allow re-spins to replace this slot" : "Lock — keep this slot through re-spins"}
          >
            {slot.locked ? <Lock size={13} /> : <LockOpen size={13} />}
          </button>
          <button
            onClick={onReroll}
            disabled={slot.locked}
            className="shrink-0 rounded-md p-1 text-faint hover:text-fg disabled:opacity-30"
            aria-label={`Re-roll ${slot.title}`}
            title="Re-roll just this slot"
          >
            <Dices size={13} />
          </button>
          <button
            onClick={onOpen}
            className="shrink-0 rounded-md p-1 text-faint hover:text-fg"
            aria-label={`Edit ${slot.title}`}
            title="Open content editor"
          >
            <Pencil size={12} />
          </button>
        </div>
        {slot.hookText || slot.ctaText ? (
          <div className="mt-2 space-y-1 border-t border-border/50 pt-2">
            {slot.hookText ? <p className="line-clamp-2 text-[11px] leading-relaxed text-muted">Hook: {slot.hookText}</p> : null}
            {slot.ctaText ? <p className="line-clamp-1 text-[11px] text-faint">CTA: {slot.ctaText}</p> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function DayDropCard({
  date,
  children,
}: {
  date: string;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `day:${date}` });
  const d = new Date(`${date}T00:00:00`);
  return (
    <div ref={setNodeRef} className={cn("cf-card p-3 transition-colors", isOver && "border-accent/70 bg-accent/5")}>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="text-xs font-semibold text-fg">{DOW_LABELS[d.getDay()]}</span>
        <span className="text-[11px] text-faint">
          {d.toLocaleDateString(undefined, { month: "short", day: "numeric" })}
        </span>
      </div>
      {children}
    </div>
  );
}

function DialInput({
  value,
  onCommit,
  label,
  mode = "percent",
}: {
  value: number;
  onCommit: (value: number) => void;
  label: string;
  mode?: "percent" | "multiplier";
}) {
  const [draft, setDraft] = React.useState(mode === "multiplier" ? formatDialMultiplier(value) : formatDialPercent(value));
  const [focused, setFocused] = React.useState(false);

  React.useEffect(() => {
    if (!focused) setDraft(mode === "multiplier" ? formatDialMultiplier(value) : formatDialPercent(value));
  }, [focused, mode, value]);

  function commit() {
    const next = parsePlannerDial(draft, value, PLANNER_DIAL_MAX);
    onCommit(next);
    setDraft(mode === "multiplier" ? formatDialMultiplier(next) : formatDialPercent(next));
    setFocused(false);
  }

  return (
    <Input
      value={draft}
      onFocus={() => setFocused(true)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.currentTarget.blur();
        }
        if (e.key === "Escape") {
          setDraft(mode === "multiplier" ? formatDialMultiplier(value) : formatDialPercent(value));
          e.currentTarget.blur();
        }
      }}
      aria-label={label}
      className="h-8 w-20 px-2 text-right text-xs tabular-nums"
    />
  );
}

export function PlannerBoard({
  pillars,
  topics,
  hooks,
  ctas,
  tcthhSource,
  existing = [],
}: {
  pillars: Pillar[];
  topics: Topic[];
  hooks: Hook[];
  ctas: Cta[];
  tcthhSource: TcthhPlannerSource;
  existing?: ExistingScheduledItem[];
}) {
  const router = useRouter();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const [pw, setPw] = React.useState<LocalPillar[]>(() =>
    pillars.map((p) => ({ id: p.id, name: p.name, color: p.color, weight: p.weight ?? 1 })),
  );
  const [tw, setTw] = React.useState<LocalTopic[]>(() =>
    topics.map((t) => ({ id: t.id, name: t.name, pillar_id: t.pillar_id, weight: t.weight ?? 1, enabled: t.randomizer_enabled ?? true })),
  );

  const [startDate, setStartDate] = React.useState<string>(comingMonday());
  const [activeDays, setActiveDays] = React.useState<number[]>([1, 2, 3, 4, 5]);
  const [postsPerDay, setPostsPerDay] = React.useState(1);
  const [weekCount, setWeekCount] = React.useState(1);
  const [defaultPlatform, setDefaultPlatform] = React.useState<Platform>("instagram");
  const [defaultFormat, setDefaultFormat] = React.useState<PlatformFormat>("instagram_reel");
  const [postTimes, setPostTimes] = React.useState<string[]>(["09:00"]);
  const [seed, setSeed] = React.useState(1);
  const [seedInput, setSeedInput] = React.useState("");
  const [slots, setSlots] = React.useState<EditableSlot[] | null>(null);
  const [selectedSlotId, setSelectedSlotId] = React.useState<string | null>(null);
  const [activeDragId, setActiveDragId] = React.useState<string | null>(null);
  const [plannerTab, setPlannerTab] = React.useState("inputs");
  const [tcthhDailyEnabled, setTcthhDailyEnabled] = React.useState(() => tcthhSource.items.length > 0);
  const [selectedTcthhTopics, setSelectedTcthhTopics] = React.useState<string[]>(() => tcthhSource.topics.map((topic) => topic.key));
  const [saving, setSaving] = React.useState(false);
  const hydrated = React.useRef(false);

  const nameOf = React.useMemo(() => Object.fromEntries(tw.map((t) => [t.id, t.name])), [tw]);
  const pillarById = React.useMemo(() => Object.fromEntries(pw.map((p) => [p.id, p])), [pw]);

  const hooksByPillar = React.useMemo(() => {
    const sorted = [...hooks].sort((a, b) => Number(b.favorite) - Number(a.favorite) || (b.performance_score ?? 0) - (a.performance_score ?? 0));
    return sorted.reduce<Record<string, Hook[]>>((acc, h) => {
      if (!h.pillar_id) return acc;
      acc[h.pillar_id] = [...(acc[h.pillar_id] ?? []), h];
      return acc;
    }, {});
  }, [hooks]);

  const primaryCtas = React.useMemo(() => ctas.slice(0, 20), [ctas]);

  function toEditable(s: EditablePlanSlot, seedForId: number, index: number): EditableSlot {
    const topicName = s.topicId ? (nameOf[s.topicId] ?? "Untitled") : "Untitled";
    const suggestedHook = s.pillarId ? (hooksByPillar[s.pillarId]?.[index % Math.max(1, hooksByPillar[s.pillarId]?.length ?? 1)] ?? hooks[index % Math.max(1, hooks.length)]) : hooks[index % Math.max(1, hooks.length)];
    const suggestedCta = primaryCtas[index % Math.max(1, primaryCtas.length)];
    const hookText = firstHookText(suggestedHook, topicName);
    const ctaText = suggestedHook?.example_cta || suggestedCta?.text || "Save this and use it in your next content planning session.";
    return {
      ...s,
      id: makeSlotId(s, seedForId),
      title: topicName,
      platform: defaultPlatform,
      format: defaultFormat,
      time: postTimes[s.slot] ?? postTimes[0] ?? "09:00",
      locked: false,
      hookId: suggestedHook?.id ?? null,
      ctaId: suggestedCta?.id ?? null,
      hookText,
      ctaText,
      caption: "",
      script: "",
      notes: `Suggested angle: connect ${topicName} to a clear audience pain, useful example, and practical next step.`,
      sourceKind: null,
      sourceId: null,
      sourceTopicLabel: null,
    };
  }

  function toTcthhEditable(s: TcthhGeneratedSlot, seedForId: number): EditableSlot {
    const item = s.item;
    const topicLabel = item.topicLabels[0] ?? item.groupLabel;
    return {
      date: s.date,
      dow: s.dow,
      slot: s.slot,
      pillarId: item.pillarId,
      topicId: item.topicId,
      id: `tcthh-${s.date}-${s.slot}-${item.id}-${seedForId}`,
      title: item.title,
      platform: safePlatform(item.platform, defaultPlatform),
      format: safeFormat(item.format, defaultFormat),
      time: postTimes[s.slot] ?? postTimes[0] ?? "09:00",
      locked: false,
      hookId: null,
      ctaId: null,
      hookText: item.hookText ?? item.angle ?? `Teach: ${item.title}`,
      ctaText: "Save this for your Creator Through Human History study plan.",
      caption: item.caption ?? "",
      script: item.script ?? item.talkingPoints ?? "",
      notes: [item.notes, `TCTHH topic: ${topicLabel}`, `Source: ${item.sourceKind}`].filter(Boolean).join("\n"),
      sourceKind: item.sourceKind,
      sourceId: item.id,
      sourceTopicLabel: topicLabel,
    };
  }

  function normalizeRestoredSlot(raw: Partial<EditableSlot>, index: number): EditableSlot | null {
    if (!raw.date || raw.slot == null || !raw.topicId || !raw.pillarId) return null;
    const base = toEditable(raw as EditablePlanSlot, seed, index);
    return { ...base, ...raw, id: raw.id ?? base.id };
  }

  // Restore config + unsaved draft from localStorage.
  React.useEffect(() => {
    try {
      const raw = localStorage.getItem("cf.planner.config");
      if (raw) {
        const c = JSON.parse(raw);
        if (c.startDate) setStartDate(c.startDate);
        if (Array.isArray(c.activeDays)) setActiveDays(c.activeDays);
        if (typeof c.postsPerDay === "number") setPostsPerDay(Math.min(10, Math.max(1, c.postsPerDay)));
        if (typeof c.weekCount === "number") setWeekCount(Math.min(4, Math.max(1, c.weekCount)));
        if (typeof c.defaultPlatform === "string") setDefaultPlatform(c.defaultPlatform);
        if (typeof c.defaultFormat === "string") setDefaultFormat(c.defaultFormat);
        if (Array.isArray(c.postTimes)) setPostTimes(buildPostTimeSlots(c.postsPerDay ?? 1, c.postTimes));
        else if (typeof c.defaultTime === "string") setPostTimes(buildPostTimeSlots(c.postsPerDay ?? 1, [c.defaultTime]));
        if (typeof c.tcthhDailyEnabled === "boolean") setTcthhDailyEnabled(c.tcthhDailyEnabled);
        if (Array.isArray(c.selectedTcthhTopics)) {
          const available = new Set(tcthhSource.topics.map((topic) => topic.key));
          setSelectedTcthhTopics(c.selectedTcthhTopics.filter((key: unknown): key is string => typeof key === "string" && available.has(key)));
        }
      }
      const draft = localStorage.getItem("cf.planner.draft");
      if (draft) {
        const d = JSON.parse(draft);
        if (typeof d.seed === "number") setSeed(d.seed);
        if (Array.isArray(d.slots) && d.slots.length > 0) {
          const restored = d.slots.map((s: Partial<EditableSlot>, i: number) => normalizeRestoredSlot(s, i)).filter(Boolean) as EditableSlot[];
          setSlots(normalizeSlotOrder(restored));
        }
      }
    } catch {
      /* ignore */
    }
    hydrated.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    try {
      localStorage.setItem(
        "cf.planner.config",
        JSON.stringify({
          startDate,
          activeDays,
          postsPerDay,
          weekCount,
          defaultPlatform,
          defaultFormat,
          postTimes,
          defaultTime: postTimes[0] ?? "09:00",
          tcthhDailyEnabled,
          selectedTcthhTopics,
        }),
      );
    } catch {
      /* ignore */
    }
  }, [startDate, activeDays, postsPerDay, weekCount, defaultPlatform, defaultFormat, postTimes, tcthhDailyEnabled, selectedTcthhTopics]);

  React.useEffect(() => {
    setPostTimes((current) => buildPostTimeSlots(postsPerDay, current));
  }, [postsPerDay]);

  React.useEffect(() => {
    if (!hydrated.current) return;
    try {
      if (slots && slots.length > 0) localStorage.setItem("cf.planner.draft", JSON.stringify({ seed, slots }));
      else localStorage.removeItem("cf.planner.draft");
    } catch {
      /* ignore */
    }
  }, [slots, seed]);

  const timers = React.useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const pendingPatches = React.useRef<Record<string, Record<string, unknown>>>({});
  function persist(entity: "pillars" | "topics", id: string, patch: Record<string, unknown>) {
    const key = `${entity}:${id}`;
    pendingPatches.current[key] = { ...(pendingPatches.current[key] ?? {}), ...patch };
    clearTimeout(timers.current[key]);
    timers.current[key] = setTimeout(() => {
      const nextPatch = pendingPatches.current[key] ?? patch;
      delete pendingPatches.current[key];
      void updateRecord(entity, id, nextPatch, "/planner").catch(() => {});
    }, 500);
  }

  function applyDialState(next: { pillars: LocalPillar[]; topics: LocalTopic[] }) {
    for (const p of next.pillars) {
      const prev = pw.find((row) => row.id === p.id);
      if (prev && prev.weight !== p.weight) persist("pillars", p.id, { weight: p.weight });
    }
    for (const t of next.topics) {
      const prev = tw.find((row) => row.id === t.id);
      if (!prev) continue;
      if (prev.weight !== t.weight) persist("topics", t.id, { weight: t.weight });
      if (prev.enabled !== t.enabled) persist("topics", t.id, { randomizer_enabled: t.enabled });
    }
    setPw(next.pillars);
    setTw(next.topics);
  }

  function setPillarWeight(id: string, weight: number) {
    applyDialState(setPillarDial(pw, tw, id, weight));
  }
  function setTopicWeight(id: string, weight: number) {
    setTw((rows) => rows.map((r) => (r.id === id ? { ...r, weight } : r)));
    persist("topics", id, { weight });
  }
  function setTopicEnabled(id: string, enabled: boolean) {
    setTw((rows) => rows.map((r) => (r.id === id ? { ...r, enabled } : r)));
    persist("topics", id, { randomizer_enabled: enabled });
  }
  function setPostTime(index: number, time: string) {
    setPostTimes((current) => current.map((t, i) => (i === index ? time : t)));
    setSlots((prev) => (prev ? prev.map((s) => (s.slot === index && !s.locked ? { ...s, time } : s)) : prev));
  }
  function zeroAllWeights() {
    applyDialState(zeroPlannerDials(pw, tw));
    toast("Planner weights moved to 0%");
  }
  function distributeAllWeights() {
    applyDialState(distributePlannerDials(pw, tw));
    toast("Planner weights distributed to at least once");
  }
  function shuffleWeightsAndPosts() {
    const next = shufflePlannerDials(pw, tw, Math.floor(Math.random() * 1_000_000_000));
    applyDialState(next);
    setPostsPerDay(next.postsPerDay);
    setPostTimes((current) => buildPostTimeSlots(next.postsPerDay, current));
    toast(`Shuffled weights and set ${next.postsPerDay} ${next.postsPerDay === 1 ? "post" : "posts"} per day`);
  }
  function setTcthhTopicEnabled(key: string, enabled: boolean) {
    setSelectedTcthhTopics((current) => {
      const set = new Set(current);
      if (enabled) set.add(key);
      else set.delete(key);
      return [...set];
    });
  }

  function applyTcthhGuarantee(rows: EditableSlot[], dailySlots: TcthhGeneratedSlot[], seedForId: number) {
    if (dailySlots.length === 0) return rows;
    let next = [...rows];
    for (const dailySlot of dailySlots) {
      const replacement = toTcthhEditable(dailySlot, seedForId);
      const sameDay = next.filter((slot) => slot.date === dailySlot.date);
      const target = sameDay.find((slot) => !slot.locked && slot.slot === 0) ?? sameDay.find((slot) => !slot.locked);
      if (target) next = next.map((slot) => (slot.id === target.id ? replacement : slot));
      else next.push(replacement);
    }
    return normalizeSlotOrder(next);
  }

  const pool = React.useMemo(
    () =>
      buildPool(
        pw.map((p) => ({ id: p.id, weight: p.weight })),
        tw.map((t) => ({ id: t.id, pillar_id: t.pillar_id, weight: t.weight, randomizer_enabled: t.enabled })),
      ),
    [pw, tw],
  );
  const poolTotal = pool.reduce((a, e) => a + e.weight, 0);
  const shareOf = (topicId: string) => {
    if (!poolTotal) return 0;
    const e = pool.find((x) => x.topicId === topicId);
    return e ? Math.round((e.weight / poolTotal) * 100) : 0;
  };

  function spin(manualSeed?: number) {
    const nextSeed = manualSeed ?? Math.floor(Math.random() * 1_000_000_000);
    const generated: PlanSlot[] = [];
    for (let week = 0; week < weekCount; week++) {
      generated.push(
        ...generateWeek({
          pillars: pw.map((p) => ({ id: p.id, weight: p.weight })),
          topics: tw.map((t) => ({ id: t.id, pillar_id: t.pillar_id, weight: t.weight, randomizer_enabled: t.enabled })),
          startDate: new Date(`${addDays(startDate, week * 7)}T00:00:00`),
          activeDays,
          postsPerDay,
          seed: nextSeed + week * 9973,
        }),
      );
    }
    const plannerDates = buildPlannerDates(startDate, activeDays, weekCount);
    const tcthhSlots =
      tcthhDailyEnabled && tcthhSource.items.length > 0
        ? generateDailyTcthhSlots({
            dates: plannerDates,
            items: tcthhSource.items,
            selectedTopicKeys: selectedTcthhTopics,
            seed: nextSeed + 341_071,
          })
        : [];
    if (generated.length === 0 && tcthhSlots.length === 0) {
      toast("Enable at least one topic with weight to spin", "error");
      return;
    }
    setSeed(nextSeed);
    setSeedInput(String(nextSeed));
    setSlots((prev) => {
      const locked = new Map((prev ?? []).filter((s) => s.locked).map((s) => [`${s.date}:${s.slot}`, s]));
      const normalRows = generated.map((s, index) => locked.get(`${s.date}:${s.slot}`) ?? toEditable(s, nextSeed, index));
      const withTcthh = applyTcthhGuarantee(normalRows, tcthhSlots, nextSeed);
      return normalizeSlotOrder(withTcthh);
    });
    setSelectedSlotId(null);
    setPlannerTab("calendar");
  }

  function patchSlot(id: string, patch: Partial<EditableSlot>) {
    setSlots((prev) => (prev ?? []).map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }

  function rerollOne(s: EditableSlot) {
    const entry = rerollSlot(pool, Math.floor(Math.random() * 1_000_000_000), s.topicId ?? undefined);
    if (!entry) {
      toast("Enable at least one topic with weight to re-roll", "error");
      return;
    }
    const topicName = nameOf[entry.topicId] ?? "Untitled";
    const suggestedHook = hooksByPillar[entry.pillarId]?.[0] ?? hooks[0];
    const suggestedCta = primaryCtas[0];
    patchSlot(s.id, {
      pillarId: entry.pillarId,
      topicId: entry.topicId,
      title: s.topicId && s.title === (nameOf[s.topicId] ?? "Untitled") ? topicName : s.title,
      hookId: suggestedHook?.id ?? null,
      ctaId: suggestedCta?.id ?? null,
      hookText: firstHookText(suggestedHook, topicName),
      ctaText: suggestedHook?.example_cta || suggestedCta?.text || s.ctaText,
      sourceKind: null,
      sourceId: null,
      sourceTopicLabel: null,
    });
  }

  function onDragStart(event: DragStartEvent) {
    setActiveDragId(String(event.active.id));
  }

  function onDragEnd(event: DragEndEvent) {
    const activeId = String(event.active.id);
    const overId = event.over ? String(event.over.id) : null;
    setActiveDragId(null);
    if (!overId || !slots) return;
    setSlots((prev) => {
      if (!prev) return prev;
      const active = prev.find((s) => s.id === activeId);
      if (!active) return prev;
      const remaining = prev.filter((s) => s.id !== activeId);
      let targetDate = active.date;
      let insertAt = remaining.length;
      if (overId.startsWith("day:")) {
        targetDate = overId.slice(4);
        const lastIndexForDay = remaining.reduce((last, s, i) => (s.date === targetDate ? i : last), -1);
        insertAt = lastIndexForDay >= 0 ? lastIndexForDay + 1 : remaining.length;
      } else if (overId.startsWith("slot:")) {
        const targetId = overId.slice(5);
        const target = remaining.find((s) => s.id === targetId);
        if (!target) return prev;
        targetDate = target.date;
        insertAt = remaining.findIndex((s) => s.id === targetId);
      }
      const next = [...remaining];
      next.splice(insertAt, 0, { ...active, date: targetDate });
      return normalizeSlotOrder(next);
    });
  }

  async function save() {
    if (!slots || slots.length === 0) return;
    setSaving(true);
    try {
      const res = await savePlanToCalendar(
        startDate,
        normalizeSlotOrder(slots).map((s) => ({
          date: s.date,
          slot: s.slot,
          title: s.title.trim() || (s.topicId ? (nameOf[s.topicId] ?? "Untitled") : "Untitled"),
          pillarId: s.pillarId,
          topicId: s.topicId,
          platform: s.platform,
          format: s.format,
          time: s.time,
          hookId: s.hookId,
          ctaId: s.ctaId,
          hookText: s.hookText,
          ctaText: s.ctaText,
          caption: s.caption,
          script: s.script,
          notes: s.notes,
          sourceKind: s.sourceKind,
          sourceId: s.sourceId,
          sourceTopicLabel: s.sourceTopicLabel,
        })),
        "/planner",
      );
      toast(
        res.skipped > 0
          ? `Saved ${res.created} posts — ${res.skipped} already on the calendar`
          : `Saved ${res.created} posts to the Calendar`,
      );
      router.refresh();
    } catch {
      toast("Could not save to calendar", "error");
    } finally {
      setSaving(false);
    }
  }

  const byDate = React.useMemo(() => {
    const m = new Map<string, EditableSlot[]>();
    for (const s of slots ?? []) {
      const arr = m.get(s.date) ?? [];
      arr.push(s);
      m.set(s.date, arr);
    }
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [slots]);

  const existingByDate = React.useMemo(() => {
    const m = new Map<string, ExistingScheduledItem[]>();
    for (const e of existing) {
      const date = localDateOf(e.scheduled_at);
      const arr = m.get(date) ?? [];
      arr.push(e);
      m.set(date, arr);
    }
    return m;
  }, [existing]);

  const topicsByPillar = React.useMemo(() => {
    const groups = pw.map((p) => ({ pillar: p, topics: tw.filter((t) => t.pillar_id === p.id) }));
    const orphans = tw.filter((t) => !t.pillar_id || !pillarById[t.pillar_id]);
    return { groups: groups.filter((g) => g.topics.length > 0), orphans };
  }, [pw, tw, pillarById]);

  const tcthhTopicsByGroup = React.useMemo(() => {
    const groups = new Map<string, typeof tcthhSource.topics>();
    for (const topic of tcthhSource.topics) {
      groups.set(topic.group, [...(groups.get(topic.group) ?? []), topic]);
    }
    return [...groups.entries()].map(([group, topicsForGroup]) => ({ group, topics: topicsForGroup }));
  }, [tcthhSource.topics]);

  const selectedSlot = (slots ?? []).find((s) => s.id === selectedSlotId) ?? null;
  const activeSlot = (slots ?? []).find((s) => s.id === activeDragId) ?? null;
  const lockedCount = (slots ?? []).filter((s) => s.locked).length;
  const selectedTcthhCount = selectedTcthhTopics.length;

  return (
    <PageContainer>
      <PageHeader
        title="Weekly Planner"
        subtitle="Weight your topics, spin up to 4 weeks, drag content into place, then save it to the calendar."
        icon={<Dices size={18} />}
        actions={
          <>
            <Button variant="primary" onClick={() => spin()}>
              <Dices size={15} /> Spin {weekCount === 1 ? "the week" : `${weekCount} weeks`}
            </Button>
            <Button variant="secondary" onClick={save} disabled={!slots || slots.length === 0 || saving}>
              <CalendarPlus size={15} /> {saving ? "Saving..." : "Save to Calendar"}
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={plannerTab}
          onChange={setPlannerTab}
          tabs={[
            { value: "inputs", label: "Inputs" },
            { value: "calendar", label: "Calendar", count: slots?.length ?? 0 },
          ]}
        />
        {slots && slots.length > 0 ? (
          <p className="text-xs text-muted">
            {slots.length} posts across {byDate.length} days · seed #{seed}
            {lockedCount > 0 ? ` · ${lockedCount} locked` : ""}
          </p>
        ) : null}
      </div>

      {plannerTab === "inputs" ? (
        <div className="grid gap-4 xl:grid-cols-[minmax(320px,460px)_1fr]">
          <Card className="p-5">
            <div className="mb-4 flex items-center gap-2">
              <Sliders size={15} className="text-accent" />
              <h2 className="text-sm font-semibold text-fg">Planner setup</h2>
            </div>
            <div className="space-y-4">
              <Field label="Starts on">
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </Field>
              <Field label="Posting days">
                <div className="flex flex-wrap gap-1.5">
                  {DOW_LABELS.map((lbl, dow) => {
                    const on = activeDays.includes(dow);
                    return (
                      <button
                        key={dow}
                        type="button"
                        onClick={() => setActiveDays((d) => (on ? d.filter((x) => x !== dow) : [...d, dow].sort()))}
                        className={cn(
                          "h-9 w-11 rounded-lg border text-xs font-medium transition-colors",
                          on ? "border-accent/40 bg-accent/10 text-fg" : "border-border bg-card-2 text-muted hover:text-fg",
                        )}
                      >
                        {lbl}
                      </button>
                    );
                  })}
                </div>
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Weeks to spin">
                  <Select value={String(weekCount)} onChange={(e) => setWeekCount(Number(e.target.value))}>
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? "week" : "weeks"}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Content per day">
                  <Select value={String(postsPerDay)} onChange={(e) => setPostsPerDay(Number(e.target.value))}>
                    {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? "post" : "posts"} / day
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Default platform">
                  <Select value={defaultPlatform} onChange={(e) => setDefaultPlatform(e.target.value as Platform)}>
                    {PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {PLATFORM_META[p].label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Default format">
                  <Select value={defaultFormat} onChange={(e) => setDefaultFormat(e.target.value as PlatformFormat)}>
                    {PLATFORM_FORMATS.map((f) => (
                      <option key={f} value={f}>
                        {titleCase(f)}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <Field label="Post times" hint="One time is shown for each post you plan to publish per day.">
                <div className="grid gap-2 sm:grid-cols-2">
                  {postTimes.map((time, index) => (
                    <label key={index} className="block">
                      <span className="mb-1 block text-[11px] font-medium text-faint">Post {index + 1}</span>
                      <Input type="time" value={time} onChange={(e) => setPostTime(index, e.target.value)} />
                    </label>
                  ))}
                </div>
              </Field>
              <Field label="Seed" hint="Use the same seed to reproduce a spin.">
                <div className="flex gap-1.5">
                  <Input
                    type="number"
                    value={seedInput}
                    placeholder={String(seed)}
                    onChange={(e) => setSeedInput(e.target.value)}
                    className="min-w-0 flex-1"
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      const n = Number(seedInput);
                      if (!Number.isFinite(n)) {
                        toast("Enter a numeric seed", "error");
                        return;
                      }
                      spin(n);
                    }}
                    title="Spin with this exact seed"
                  >
                    <Dices size={13} />
                  </Button>
                </div>
              </Field>
              {tcthhSource.items.length > 0 ? (
                <div className="rounded-xl border border-border/70 bg-card-2/40 p-3">
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-fg">Creator Through Human History</h3>
                      <p className="mt-0.5 text-xs text-faint">
                        Add at least one selected TCTHH post to each active planning day.
                      </p>
                    </div>
                    <Switch checked={tcthhDailyEnabled} onChange={setTcthhDailyEnabled} />
                  </div>
                  <div className="mb-3 flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" onClick={() => setSelectedTcthhTopics(tcthhSource.topics.map((topic) => topic.key))}>
                      Select all
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => setSelectedTcthhTopics([])}>
                      Clear
                    </Button>
                    <span className="self-center text-xs text-faint">
                      {selectedTcthhCount} selected · {tcthhSource.items.length} source posts
                    </span>
                  </div>
                  <div className="space-y-2">
                    {tcthhTopicsByGroup.map(({ group, topics: groupTopics }, index) => (
                      <details key={group} open={index === 0} className="rounded-lg border border-border bg-card/60">
                        <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-fg">
                          {group} <span className="text-faint">({groupTopics.length})</span>
                        </summary>
                        <div className="space-y-2 border-t border-border px-3 py-2">
                          {groupTopics.map((topic) => (
                            <div key={topic.key} className="flex items-center gap-2">
                              <Switch checked={selectedTcthhTopics.includes(topic.key)} onChange={(enabled) => setTcthhTopicEnabled(topic.key, enabled)} />
                              <span className="min-w-0 flex-1 text-sm text-fg">{topic.label}</span>
                              <span className="rounded-md bg-card-2 px-1.5 py-0.5 text-xs tabular-nums text-faint">{topic.count}</span>
                            </div>
                          ))}
                        </div>
                      </details>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-border/70 bg-card-2/30 p-3">
                  <h3 className="text-sm font-semibold text-fg">Creator Through Human History</h3>
                  <p className="mt-1 text-xs text-faint">No TCTHH curriculum/content-library rows were found for the planner.</p>
                </div>
              )}
            </div>
          </Card>

          <Card className="p-5">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-fg">Topic weights</h2>
                <p className="mt-0.5 text-xs text-faint">Type values like 40% or 2x, or use the softer sliders.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={zeroAllWeights}>All 0%</Button>
                <Button variant="secondary" size="sm" onClick={distributeAllWeights}>Distribute once</Button>
                <Button variant="secondary" size="sm" onClick={shuffleWeightsAndPosts}>
                  <Shuffle size={13} /> Shuffle
                </Button>
              </div>
            </div>
            <div className="space-y-5">
              {topicsByPillar.groups.map(({ pillar, topics: ts }, index) => (
                <details key={pillar.id} open={index === 0} className="rounded-xl border border-border/70 bg-card-2/40">
                  <summary className="cursor-pointer px-3 py-3">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="h-3 w-3 rounded-full" style={{ background: pillar.color ?? "#7c5cff" }} />
                      <span className="min-w-0 flex-1 text-sm font-semibold text-fg">{pillar.name}</span>
                      <span className="rounded-md bg-card px-2 py-1 text-xs tabular-nums text-accent">{ts.length} topics</span>
                      <span className="rounded-md bg-card px-2 py-1 text-xs tabular-nums text-faint">{formatDialMultiplier(pillar.weight)}</span>
                    </span>
                  </summary>
                  <div className="space-y-3 border-t border-border p-3">
                    <div className="grid gap-3 md:grid-cols-[auto_minmax(160px,260px)] md:items-center">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-card px-2 py-1 text-xs tabular-nums text-accent">Top layer</span>
                        <DialInput value={pillar.weight} mode="multiplier" onCommit={(value) => setPillarWeight(pillar.id, value)} label={`${pillar.name} multiplier`} />
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={PLANNER_DIAL_MAX}
                        step={0.1}
                        value={pillar.weight}
                        onChange={(e) => setPillarWeight(pillar.id, Number(e.target.value))}
                        className="w-full accent-[var(--accent)]"
                        aria-label={`${pillar.name} weight`}
                      />
                    </div>
                    <div className="space-y-2">
                    {ts.map((t) => (
                      <div key={t.id} className="grid grid-cols-[3rem_minmax(0,1fr)_auto] gap-x-3 gap-y-2 md:grid-cols-[3rem_minmax(12rem,1fr)_4rem_5rem_minmax(140px,260px)] md:items-center">
                        <div className="flex h-8 w-12 items-center justify-start">
                          <Switch checked={t.enabled} onChange={(v) => setTopicEnabled(t.id, v)} />
                        </div>
                        <span className={cn("min-w-0 whitespace-normal break-words text-sm leading-snug", t.enabled ? "text-fg" : "text-faint line-through")}>{t.name}</span>
                        <span className="rounded-md bg-card px-1.5 py-0.5 text-right text-xs tabular-nums text-accent">{shareOf(t.id)}%</span>
                        <DialInput value={t.weight} onCommit={(value) => setTopicWeight(t.id, value)} label={`${t.name} weight`} />
                        <input
                          type="range"
                          min={0}
                          max={PLANNER_DIAL_MAX}
                          step={0.1}
                          value={t.weight}
                          disabled={!t.enabled}
                          onChange={(e) => setTopicWeight(t.id, Number(e.target.value))}
                          className="col-span-3 w-full accent-[var(--accent)] disabled:opacity-40 md:col-span-1"
                          aria-label={`${t.name} weight`}
                        />
                      </div>
                    ))}
                    </div>
                  </div>
                </details>
              ))}
              {topicsByPillar.orphans.length > 0 ? (
                <p className="text-[11px] text-faint">
                  {topicsByPillar.orphans.length} topic(s) have no pillar and are excluded from the pool.
                </p>
              ) : null}
            </div>
          </Card>
        </div>
      ) : (
        <div>
          {!slots ? (
            <Card className="p-8">
              <EmptyState
                icon={<Dices size={22} />}
                title="Spin to plan your content"
                description="Choose days, content per day, and up to 4 weeks. Each generated item includes editable hook, CTA, caption, script, and notes."
              />
            </Card>
          ) : slots.length === 0 ? (
            <Card className="p-8">
              <EmptyState
                icon={<Dices size={22} />}
                title="Nothing to schedule"
                description="Enable at least one topic with weight above 0 and pick at least one posting day."
              />
            </Card>
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={onDragStart} onDragEnd={onDragEnd}>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {byDate.map(([date, daySlots]) => {
                  const already = existingByDate.get(date) ?? [];
                  return (
                    <DayDropCard key={date} date={date}>
                      <div className="space-y-2">
                        {daySlots.map((s) => (
                          <DraggableSlotCard
                            key={s.id}
                            slot={s}
                            pillar={s.pillarId ? pillarById[s.pillarId] : undefined}
                            onOpen={() => setSelectedSlotId(s.id)}
                            onPatch={(patch) => patchSlot(s.id, patch)}
                            onReroll={() => rerollOne(s)}
                          />
                        ))}
                        {already.length > 0 ? (
                          <div className="rounded-lg border border-dashed border-border/70 px-2.5 py-1.5 opacity-60">
                            {already.slice(0, 3).map((e) => (
                              <p key={e.id} className="flex items-center gap-1 truncate text-[11px] text-muted">
                                <CalendarClock size={11} className="shrink-0" />
                                {new Date(e.scheduled_at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })} · {e.title}
                              </p>
                            ))}
                            {already.length > 3 ? <p className="text-[11px] text-faint">+{already.length - 3} more already scheduled</p> : null}
                          </div>
                        ) : null}
                      </div>
                    </DayDropCard>
                  );
                })}
              </div>
              <DragOverlay>
                {activeSlot ? (
                  <div className="w-72 rounded-lg border border-accent/50 bg-card px-3 py-2.5 shadow-2xl">
                    <p className="truncate text-sm font-medium text-fg">{activeSlot.title}</p>
                    <p className="text-[11px] text-faint">Drop on another day or content slot</p>
                  </div>
                ) : null}
              </DragOverlay>
            </DndContext>
          )}
          {slots && slots.length > 0 ? (
            <div className="mt-3 flex items-center gap-2 text-xs text-muted">
              <ChevronDown size={13} className="rotate-[-90deg]" />
              {slots.length} posts across {byDate.length} days · seed #{seed}
              {lockedCount > 0 ? ` · ${lockedCount} locked` : ""}. Drag handles move content; click a card to edit details.
            </div>
          ) : null}
        </div>
      )}

      <Modal
        open={Boolean(selectedSlot)}
        onClose={() => setSelectedSlotId(null)}
        title={selectedSlot?.title ?? "Content"}
        description="Edit the generated content before saving it to your calendar."
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => selectedSlot && rerollOne(selectedSlot)} disabled={!selectedSlot || selectedSlot.locked}>
              <WandSparkles size={14} /> Refresh suggestions
            </Button>
            <Button variant="primary" onClick={() => setSelectedSlotId(null)}>
              Done
            </Button>
          </>
        }
      >
        {selectedSlot ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <Field label="Title" className="lg:col-span-2">
              <Input value={selectedSlot.title} onChange={(e) => patchSlot(selectedSlot.id, { title: e.target.value })} />
            </Field>
            <Field label="Hook">
              <Textarea value={selectedSlot.hookText} onChange={(e) => patchSlot(selectedSlot.id, { hookText: e.target.value })} className="min-h-28" />
            </Field>
            <Field label="CTA">
              <Textarea value={selectedSlot.ctaText} onChange={(e) => patchSlot(selectedSlot.id, { ctaText: e.target.value })} className="min-h-28" />
            </Field>
            <Field label="Caption" className="lg:col-span-2">
              <Textarea value={selectedSlot.caption} onChange={(e) => patchSlot(selectedSlot.id, { caption: e.target.value })} className="min-h-28" />
            </Field>
            <Field label="Script / Talking points" className="lg:col-span-2">
              <Textarea value={selectedSlot.script} onChange={(e) => patchSlot(selectedSlot.id, { script: e.target.value })} className="min-h-36" />
            </Field>
            <Field label="Notes" className="lg:col-span-2">
              <Textarea value={selectedSlot.notes} onChange={(e) => patchSlot(selectedSlot.id, { notes: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-3 lg:col-span-2">
              <Field label="Date">
                <Input type="date" value={selectedSlot.date} onChange={(e) => patchSlot(selectedSlot.id, { date: e.target.value })} />
              </Field>
              <Field label="Time">
                <Input type="time" value={selectedSlot.time} onChange={(e) => patchSlot(selectedSlot.id, { time: e.target.value })} />
              </Field>
              <Field label="Platform">
                <Select value={selectedSlot.platform} onChange={(e) => patchSlot(selectedSlot.id, { platform: e.target.value as Platform })}>
                  {PLATFORMS.map((pl) => (
                    <option key={pl} value={pl}>
                      {PLATFORM_META[pl].label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Format">
                <Select value={selectedSlot.format} onChange={(e) => patchSlot(selectedSlot.id, { format: e.target.value as PlatformFormat })}>
                  {PLATFORM_FORMATS.map((f) => (
                    <option key={f} value={f}>
                      {titleCase(f)}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </div>
        ) : null}
      </Modal>
    </PageContainer>
  );
}
