"use server";
import { revalidatePath } from "next/cache";
import {
  createRow,
  updateRow,
  archiveRow,
  restoreRow,
  softDeleteRow,
  hardDeleteRow,
  bulkUpdate,
  listAllIds,
  logActivity,
} from "@/lib/data/repo";
import { resetDataset } from "@/lib/data/store";
import { assertEntity, sanitizePayload } from "@/lib/validation";
import type { EntityKey } from "@/lib/types";

/**
 * Generic CRUD server actions shared by every module. Thin wrappers over the
 * repository so each screen gets create/update/archive/restore/delete/bulk
 * without bespoke endpoints. `path` is revalidated when provided.
 */

function revalidate(path?: string) {
  if (path) revalidatePath(path);
}

export async function createRecord(
  entity: EntityKey,
  data: Record<string, unknown>,
  path?: string,
  label?: string,
) {
  assertEntity(entity);
  const row = await createRow(entity, sanitizePayload(data) as never);
  await logActivity("created", entity, (row as { id: string }).id, label ?? null);
  revalidate(path);
  return row;
}

export async function updateRecord(
  entity: EntityKey,
  id: string,
  patch: Record<string, unknown>,
  path?: string,
) {
  assertEntity(entity);
  const row = await updateRow(entity, id, sanitizePayload(patch));
  revalidate(path);
  return row;
}

export async function archiveRecord(entity: EntityKey, id: string, path?: string, label?: string) {
  const row = await archiveRow(entity, id);
  await logActivity("archived", entity, id, label ?? null);
  revalidate(path);
  return row;
}

export async function restoreRecord(entity: EntityKey, id: string, path?: string, label?: string) {
  const row = await restoreRow(entity, id);
  await logActivity("restored", entity, id, label ?? null);
  revalidate(path);
  return row;
}

export async function deleteRecord(entity: EntityKey, id: string, path?: string, hard = false) {
  const ok = hard ? await hardDeleteRow(entity, id) : await softDeleteRow(entity, id);
  await logActivity("deleted", entity, id, null);
  revalidate(path);
  return ok;
}

export async function bulkAction(
  entity: EntityKey,
  ids: string[],
  patch: Record<string, unknown>,
  path?: string,
) {
  assertEntity(entity);
  const count = await bulkUpdate(entity, ids, sanitizePayload(patch));
  await logActivity("bulk_update", entity, null, `${count} records`);
  revalidate(path);
  return count;
}

/**
 * Every id matching the current filters/search — powers "select all N matching"
 * across all pages of a server-paged list (e.g. the Idea Library).
 */
export async function matchingIds(
  entity: EntityKey,
  opts: {
    search?: { columns: string[]; q: string };
    filters?: Record<string, string | string[]>;
  } = {},
): Promise<string[]> {
  assertEntity(entity);
  return listAllIds(entity, opts);
}

/** Calendar drag/drop: move a content item to a new date. */
export async function moveContentToDate(id: string, scheduledAt: string | null, path = "/calendar") {
  // Day-of-year as the default day_number (TRD §12.2).
  let dayNumber: number | null = null;
  if (scheduledAt) {
    const d = new Date(scheduledAt);
    const start = new Date(d.getFullYear(), 0, 0);
    dayNumber = Math.floor((d.getTime() - start.getTime()) / 86_400_000);
  }
  const row = await updateRow("content_items", id, {
    scheduled_at: scheduledAt,
    day_number: dayNumber,
    status: scheduledAt ? "scheduled" : "idea",
  });
  await logActivity("moved", "content_items", id, null);
  revalidatePath(path);
  return row;
}

/** Reorder helper for campaign/series posts (persists new positions). */
export async function reorderPosts(
  entity: "campaign_posts" | "series_posts",
  orderedIds: string[],
  field: "position" | "part_number",
  path?: string,
) {
  for (let i = 0; i < orderedIds.length; i++) {
    await updateRow(entity, orderedIds[i], { [field]: i + 1 });
  }
  revalidate(path);
  return true;
}

export async function resetDemoData(path = "/dashboard") {
  await resetDataset();
  revalidatePath(path);
  revalidatePath("/", "layout");
}
