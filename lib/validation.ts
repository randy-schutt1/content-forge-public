import { z } from "zod";
import { PLATFORMS, PLATFORM_FORMATS } from "@/lib/constants";
import type { EntityKey } from "@/lib/types";

/**
 * Canonical entity whitelist for the generic CRUD boundary. Any mutation must
 * name one of these; an unknown table string is rejected before it reaches the
 * repo (defense-in-depth alongside RLS).
 */
export const ENTITY_KEYS = [
  "content_items", "content_ideas", "hooks", "pillars", "topics", "pain_points",
  "objections", "offers", "ctas", "swipe_items", "creators", "creator_posts",
  "trends", "visual_frameworks", "campaigns", "campaign_posts", "series",
  "series_posts", "performance_metrics", "brand_voice_settings", "playbooks",
  "strategy_docs", "activity_log",
] as const satisfies readonly EntityKey[];

const ENTITY_SET = new Set<string>(ENTITY_KEYS);

/** Keys a screen must never set — ownership/identity is server-stamped. */
const RESERVED_KEYS = new Set(["id", "user_id", "workspace_id", "created_at"]);

/** Throw if the entity isn't a known table. */
export function assertEntity(entity: string): asserts entity is EntityKey {
  if (!ENTITY_SET.has(entity)) throw new Error(`Unknown entity: ${entity}`);
}

/**
 * Drop server-owned keys from a client-supplied create/update payload so a
 * screen can't reassign ownership or overwrite identity/timestamps.
 */
export function sanitizePayload(data: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) if (!RESERVED_KEYS.has(k)) out[k] = v;
  return out;
}

/**
 * Zod schemas for the server-action boundary. Only the highest-risk inputs
 * are validated here — full per-entity schemas would duplicate lib/types.ts
 * for little gain in a single-user tool.
 */

export const planSlotSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be yyyy-mm-dd"),
  slot: z.number().int().min(0).max(23),
  title: z.string().trim().min(1).max(300),
  pillarId: z.string().nullable(),
  topicId: z.string().nullable(),
  platform: z.enum(PLATFORMS),
  format: z.enum(PLATFORM_FORMATS),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "time must be HH:mm"),
  hookId: z.string().nullable().optional(),
  ctaId: z.string().nullable().optional(),
  hookText: z.string().trim().max(1000).nullable().optional(),
  ctaText: z.string().trim().max(1000).nullable().optional(),
  caption: z.string().trim().max(5000).nullable().optional(),
  script: z.string().trim().max(10000).nullable().optional(),
  notes: z.string().trim().max(5000).nullable().optional(),
  sourceKind: z.enum(["content_idea", "content_item"]).nullable().optional(),
  sourceId: z.string().nullable().optional(),
  sourceTopicLabel: z.string().trim().max(300).nullable().optional(),
});

export const savePlanInputSchema = z.object({
  weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "weekStart must be yyyy-mm-dd"),
  slots: z.array(planSlotSchema).min(1).max(280),
});

export type PlanSlotInput = z.infer<typeof planSlotSchema>;
export type SavePlanInput = z.infer<typeof savePlanInputSchema>;
