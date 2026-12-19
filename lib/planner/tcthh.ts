export type TcthhIdeaLike = {
  id: string;
  title: string;
  source?: string | null;
  series_lane?: string | null;
  subtopic_type?: string | null;
  suggested_format?: string | null;
  angle?: string | null;
  talking_points?: string | null;
  episode_code?: string | null;
  season?: string | null;
  sequence?: number | null;
  status?: string | null;
  tags?: string[] | null;
  pillar_id?: string | null;
  topic_id?: string | null;
};

export type TcthhContentLike = {
  id: string;
  title: string;
  content_type?: string | null;
  hook_text?: string | null;
  script?: string | null;
  caption?: string | null;
  notes?: string | null;
  primary_platform?: string | null;
  format?: string | null;
  tags?: string[] | null;
  pillar_id?: string | null;
  topic_id?: string | null;
};

export type TcthhPlannerItem = {
  id: string;
  sourceKind: "content_idea" | "content_item";
  title: string;
  topicKeys: string[];
  topicLabels: string[];
  groupLabel: string;
  angle: string | null;
  talkingPoints: string | null;
  hookText: string | null;
  script: string | null;
  caption: string | null;
  notes: string | null;
  platform: string | null;
  format: string | null;
  pillarId: string | null;
  topicId: string | null;
  metadata: Record<string, string | number | null>;
};

export type TcthhPlannerTopic = {
  key: string;
  label: string;
  group: string;
  count: number;
};

export type TcthhPlannerSource = {
  topics: TcthhPlannerTopic[];
  items: TcthhPlannerItem[];
};

export type PlannerDate = {
  date: string;
  dow: number;
};

export type TcthhGeneratedSlot = PlannerDate & {
  slot: number;
  item: TcthhPlannerItem;
};

function clean(value: string | null | undefined) {
  return value?.trim() || null;
}

function tagKey(tag: string) {
  return `tag:${tag.trim().toLowerCase()}`;
}

function isTcthhTags(tags: string[] | null | undefined) {
  return (tags ?? []).some((tag) => {
    const t = tag.toLowerCase();
    return t === "curriculum" || t === "tcthh" || t.includes("human history");
  });
}

function isTcthhIdea(row: TcthhIdeaLike) {
  const source = row.source?.toLowerCase() ?? "";
  return source.includes("curriculum") || Boolean(row.episode_code) || isTcthhTags(row.tags);
}

function isTcthhContent(row: TcthhContentLike) {
  return isTcthhTags(row.tags);
}

function addFacet(facets: Map<string, string>, key: string, label: string) {
  const cleanLabel = clean(label);
  if (cleanLabel) facets.set(key, cleanLabel);
}

function buildTopicKeys(row: {
  series_lane?: string | null;
  subtopic_type?: string | null;
  suggested_format?: string | null;
  content_type?: string | null;
  tags?: string[] | null;
}) {
  const facets = new Map<string, string>();
  if (row.series_lane) addFacet(facets, `lane:${row.series_lane}`, row.series_lane);
  if (row.subtopic_type) addFacet(facets, `subtopic:${row.subtopic_type}`, row.subtopic_type);
  if (row.content_type) addFacet(facets, `type:${row.content_type}`, row.content_type);
  if (row.suggested_format) addFacet(facets, `format:${row.suggested_format}`, row.suggested_format);
  for (const tag of row.tags ?? []) {
    if (tag.toLowerCase() === "curriculum" || tag.toLowerCase() === "tcthh") continue;
    addFacet(facets, tagKey(tag), tag);
  }
  return facets;
}

function groupFor(item: { series_lane?: string | null; content_type?: string | null; tags?: string[] | null }) {
  return clean(item.series_lane) ?? clean(item.content_type) ?? clean(item.tags?.find((tag) => !["curriculum", "tcthh"].includes(tag.toLowerCase()))) ?? "TCTHH";
}

function toIdeaItem(row: TcthhIdeaLike): TcthhPlannerItem | null {
  if (!isTcthhIdea(row)) return null;
  const facets = buildTopicKeys(row);
  if (facets.size === 0) facets.set("source:curriculum", "Curriculum");
  return {
    id: row.id,
    sourceKind: "content_idea",
    title: row.title,
    topicKeys: [...facets.keys()],
    topicLabels: [...facets.values()],
    groupLabel: groupFor(row),
    angle: clean(row.angle),
    talkingPoints: clean(row.talking_points),
    hookText: clean(row.angle),
    script: clean(row.talking_points),
    caption: null,
    notes: clean(row.season),
    platform: null,
    format: null,
    pillarId: row.pillar_id ?? null,
    topicId: row.topic_id ?? null,
    metadata: {
      source: row.source ?? "curriculum",
      episode_code: row.episode_code ?? null,
      season: row.season ?? null,
      sequence: row.sequence ?? null,
    },
  };
}

function toContentItem(row: TcthhContentLike): TcthhPlannerItem | null {
  if (!isTcthhContent(row)) return null;
  const facets = buildTopicKeys(row);
  if (facets.size === 0) facets.set("source:tcthh", "TCTHH");
  return {
    id: row.id,
    sourceKind: "content_item",
    title: row.title,
    topicKeys: [...facets.keys()],
    topicLabels: [...facets.values()],
    groupLabel: groupFor(row),
    angle: clean(row.notes),
    talkingPoints: clean(row.script),
    hookText: clean(row.hook_text),
    script: clean(row.script),
    caption: clean(row.caption),
    notes: clean(row.notes),
    platform: row.primary_platform ?? null,
    format: row.format ?? null,
    pillarId: row.pillar_id ?? null,
    topicId: row.topic_id ?? null,
    metadata: { source: "content_library" },
  };
}

export function deriveTcthhPlannerSource(ideas: TcthhIdeaLike[], contentItems: TcthhContentLike[]): TcthhPlannerSource {
  const items = [
    ...ideas.map(toIdeaItem).filter((item): item is TcthhPlannerItem => Boolean(item)),
    ...contentItems.map(toContentItem).filter((item): item is TcthhPlannerItem => Boolean(item)),
  ];
  const counts = new Map<string, TcthhPlannerTopic>();
  for (const item of items) {
    item.topicKeys.forEach((key, index) => {
      const label = item.topicLabels[index] ?? key.split(":").slice(1).join(":");
      const group = key.startsWith("lane:")
        ? "Series lanes"
        : key.startsWith("subtopic:")
          ? "Subtopics"
          : key.startsWith("tag:")
            ? "Tags"
            : key.startsWith("type:")
              ? "Content types"
              : key.startsWith("format:")
                ? "Formats"
                : "Sources";
      const current = counts.get(key);
      counts.set(key, { key, label, group, count: (current?.count ?? 0) + 1 });
    });
  }
  const topics = [...counts.values()].sort((a, b) => a.group.localeCompare(b.group) || a.label.localeCompare(b.label));
  return { topics, items };
}

function isoDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function buildPlannerDates(startDate: string, activeDays: number[], weekCount: number): PlannerDate[] {
  const active = new Set(activeDays);
  const out: PlannerDate[] = [];
  const start = new Date(`${startDate}T00:00:00`);
  for (let week = 0; week < Math.max(1, weekCount); week++) {
    for (let i = 0; i < 7; i++) {
      const day = new Date(start);
      day.setDate(day.getDate() + week * 7 + i);
      const dow = day.getDay();
      if (active.has(dow)) out.push({ date: isoDate(day), dow });
    }
  }
  return out;
}

function seededRandom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateDailyTcthhSlots({
  dates,
  items,
  selectedTopicKeys,
  seed,
}: {
  dates: PlannerDate[];
  items: TcthhPlannerItem[];
  selectedTopicKeys: string[];
  seed: number;
}): TcthhGeneratedSlot[] {
  const selected = new Set(selectedTopicKeys);
  if (selected.size === 0) return [];
  const pool = items.filter((item) => item.topicKeys.some((key) => selected.has(key)));
  if (pool.length === 0) return [];
  const rand = seededRandom(seed);
  const shuffled = [...pool].sort(() => rand() - 0.5);
  return dates.map((date, index) => ({
    ...date,
    slot: 0,
    item: shuffled[index % shuffled.length],
  }));
}
