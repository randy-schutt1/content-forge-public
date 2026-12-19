"use server";
import { revalidatePath } from "next/cache";
import { createRow, listScheduledContentBetween, logActivity } from "@/lib/data/repo";
import { savePlanInputSchema, type PlanSlotInput } from "@/lib/validation";

export type { PlanSlotInput };

export type SavePlanResult = { created: number; skipped: number };

/**
 * Persist a generated week onto the Calendar as scheduled content_items.
 * Mirrors moveContentToDate's day-of-year day_number convention (TRD §12.2).
 *
 * Duplicate-safe: each item is stamped with metadata.planner_key
 * (`${weekStart}:${date}:${slot}`); slots whose key already exists in that
 * week are skipped, so re-saving the same spin never doubles up the calendar.
 */
export async function savePlanToCalendar(
  weekStart: string,
  slots: PlanSlotInput[],
  path = "/planner",
): Promise<SavePlanResult> {
  const parsed = savePlanInputSchema.safeParse({ weekStart, slots });
  if (!parsed.success) {
    throw new Error(`Invalid planner input: ${parsed.error.issues[0]?.message ?? "bad payload"}`);
  }

  // Existing planner keys within the saved week (+1 day of slack for late slots).
  const from = new Date(`${parsed.data.weekStart}T00:00:00`);
  const to = new Date(from);
  to.setDate(to.getDate() + 8);
  const existing = await listScheduledContentBetween(from.toISOString(), to.toISOString());
  const existingKeys = new Set(
    existing
      .map((r) => (r.metadata as Record<string, unknown> | null)?.planner_key)
      .filter((k): k is string => typeof k === "string"),
  );

  let created = 0;
  let skipped = 0;
  for (const s of parsed.data.slots) {
    const plannerKey = `${parsed.data.weekStart}:${s.date}:${s.slot}`;
    if (existingKeys.has(plannerKey)) {
      skipped++;
      continue;
    }
    const scheduledAt = new Date(`${s.date}T${s.time}:00`).toISOString();
    const d = new Date(scheduledAt);
    const start = new Date(d.getFullYear(), 0, 0);
    const dayNumber = Math.floor((d.getTime() - start.getTime()) / 86_400_000);
    const row = await createRow("content_items", {
      title: s.title,
      status: "scheduled",
      priority: "medium",
      scheduled_at: scheduledAt,
      day_number: dayNumber,
      pillar_id: s.pillarId,
      topic_id: s.topicId,
      hook_id: s.hookId ?? null,
      cta_id: s.ctaId ?? null,
      hook_text: s.hookText ?? null,
      cta_text: s.ctaText ?? null,
      caption: s.caption ?? null,
      script: s.script ?? null,
      notes: s.notes ?? null,
      primary_platform: s.platform,
      format: s.format,
      platforms: [{ platform: s.platform, format: s.format }],
      tags: ["planner"],
      metadata: {
        source: "weekly-planner",
        planner_key: plannerKey,
        planner_source_kind: s.sourceKind ?? null,
        planner_source_id: s.sourceId ?? null,
        planner_source_topic: s.sourceTopicLabel ?? null,
      },
    });
    await logActivity("scheduled", "content_items", (row as { id: string }).id, s.title);
    existingKeys.add(plannerKey);
    created++;
  }
  revalidatePath(path);
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  return { created, skipped };
}
