"use server";

import { snapshot } from "@/server/queries";
import { createRow, updateRow } from "@/lib/data/repo";
import type { EntityKey, ForgeDataset } from "@/lib/types";

/** The full set of entity arrays in a backup. Order is import order. */
const ENTITY_KEYS: EntityKey[] = [
  "content_items",
  "hooks",
  "pillars",
  "topics",
  "pain_points",
  "objections",
  "offers",
  "ctas",
  "swipe_items",
  "creators",
  "creator_posts",
  "content_ideas",
  "trends",
  "visual_frameworks",
  "campaigns",
  "campaign_posts",
  "series",
  "series_posts",
  "performance_metrics",
  "brand_voice_settings",
  "playbooks",
  "strategy_docs",
  "activity_log",
];

/** Entities that should never be imported from a backup. */
const SKIP_ON_IMPORT: ReadonlySet<EntityKey> = new Set<EntityKey>(["activity_log"]);

/** Export the full workspace as a JSON-serializable dataset. */
export async function exportWorkspace(): Promise<{ filename: string; data: ForgeDataset }> {
  return { filename: "content-forge-backup.json", data: await snapshot() };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Import a backup dataset. Rows are upserted by id (update first, create if missing).
 * Backend-agnostic: relies only on repo functions, which branch Supabase/local.
 */
export async function importWorkspace(
  dataset: unknown,
): Promise<{ ok: boolean; imported: number; skipped: number; error?: string }> {
  if (!isPlainObject(dataset)) {
    return { ok: false, imported: 0, skipped: 0, error: "Unrecognized backup format" };
  }

  // Collect the recognized entity arrays present in the payload.
  const recognized = ENTITY_KEYS.filter(
    (key) => Array.isArray((dataset as Record<string, unknown>)[key]),
  );

  if (recognized.length === 0) {
    return { ok: false, imported: 0, skipped: 0, error: "Unrecognized backup format" };
  }

  let imported = 0;
  let skipped = 0;

  for (const entity of recognized) {
    if (SKIP_ON_IMPORT.has(entity)) continue;
    const rows = (dataset as Record<string, unknown>)[entity] as unknown[];

    for (const raw of rows) {
      try {
        if (!isPlainObject(raw)) {
          skipped += 1;
          continue;
        }
        const id = typeof raw.id === "string" ? raw.id : undefined;
        if (id) {
          const updated = await updateRow(entity, id, raw);
          if (updated === null) {
            await createRow(entity, raw as Record<string, unknown>);
          }
        } else {
          await createRow(entity, raw as Record<string, unknown>);
        }
        imported += 1;
      } catch {
        skipped += 1;
      }
    }
  }

  return { ok: true, imported, skipped };
}
