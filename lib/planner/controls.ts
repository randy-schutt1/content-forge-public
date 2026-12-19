export const PLANNER_DIAL_MAX = 5;

export type PlannerDialPillar = {
  id: string;
  weight: number;
};

export type PlannerDialTopic = {
  id: string;
  pillar_id: string | null;
  weight: number;
  enabled: boolean;
};

export type PlannerDialState<P extends PlannerDialPillar, T extends PlannerDialTopic> = {
  pillars: P[];
  topics: T[];
};

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function roundDial(n: number) {
  return Math.round(n * 10) / 10;
}

export function parsePlannerDial(raw: string, fallback: number, max = PLANNER_DIAL_MAX) {
  const trimmed = raw.trim().toLowerCase();
  const parsed = Number.parseFloat(trimmed.replace(/[%x]/g, ""));
  if (!Number.isFinite(parsed)) return fallback;

  const value = trimmed.includes("%") ? (parsed / 100) * max : parsed;
  return roundDial(clamp(value, 0, max));
}

export function formatDialMultiplier(weight: number) {
  return `${roundDial(weight).toLocaleString(undefined, { maximumFractionDigits: 1 })}x`;
}

export function formatDialPercent(weight: number, max = PLANNER_DIAL_MAX) {
  return `${Math.round((clamp(weight, 0, max) / max) * 100)}%`;
}

export function setPillarDial<P extends PlannerDialPillar, T extends PlannerDialTopic>(
  pillars: P[],
  topics: T[],
  pillarId: string,
  weight: number,
): PlannerDialState<P, T> {
  const nextWeight = roundDial(clamp(weight, 0, PLANNER_DIAL_MAX));
  return {
    pillars: pillars.map((p) => (p.id === pillarId ? { ...p, weight: nextWeight } : p)),
    topics:
      nextWeight === 0
        ? topics.map((t) => (t.pillar_id === pillarId ? { ...t, weight: 0 } : t))
        : topics,
  };
}

export function zeroPlannerDials<P extends PlannerDialPillar, T extends PlannerDialTopic>(
  pillars: P[],
  topics: T[],
): PlannerDialState<P, T> {
  return {
    pillars: pillars.map((p) => ({ ...p, weight: 0 })),
    topics: topics.map((t) => ({ ...t, weight: 0 })),
  };
}

export function distributePlannerDials<P extends PlannerDialPillar, T extends PlannerDialTopic>(
  pillars: P[],
  topics: T[],
): PlannerDialState<P, T> {
  return {
    pillars: pillars.map((p) => ({ ...p, weight: 1 })),
    topics: topics.map((t) => ({ ...t, weight: 1, enabled: true })),
  };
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

function randomDial(rand: () => number) {
  return roundDial(0.5 + rand() * 4.5);
}

export function shufflePlannerDials<P extends PlannerDialPillar, T extends PlannerDialTopic>(
  pillars: P[],
  topics: T[],
  seed: number,
  maxPostsPerDay = 10,
): PlannerDialState<P, T> & { postsPerDay: number } {
  const rand = seededRandom(seed);
  return {
    pillars: pillars.map((p) => ({ ...p, weight: randomDial(rand) })),
    topics: topics.map((t) => ({ ...t, weight: randomDial(rand), enabled: true })),
    postsPerDay: clamp(Math.floor(rand() * maxPostsPerDay) + 1, 1, maxPostsPerDay),
  };
}

function isTime(value: string | undefined): value is string {
  return Boolean(value && /^\d{2}:\d{2}$/.test(value));
}

function addHours(time: string, hours: number) {
  const [h = "9", m = "0"] = time.split(":");
  const hour = (Number(h) + hours + 24) % 24;
  return `${String(hour).padStart(2, "0")}:${String(Number(m)).padStart(2, "0")}`;
}

export function buildPostTimeSlots(postsPerDay: number, current: string[], fallback = "09:00") {
  const count = clamp(Math.floor(postsPerDay), 1, 10);
  const base = isTime(current[0]) ? current[0] : isTime(fallback) ? fallback : "09:00";
  return Array.from({ length: count }, (_, i) => (isTime(current[i]) ? current[i] : addHours(base, i * 2)));
}
