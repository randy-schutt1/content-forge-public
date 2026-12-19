import "server-only";
import { getDataset, saveDataset } from "./store";
import type { ForgeDataset, EntityKey, ActivityLogEntry } from "../types";
import { DEMO_USER_ID, DEMO_WORKSPACE_ID } from "./ids";
import { uid } from "../utils";
import { isSupabaseConfigured } from "../supabase/config";
import { createSupabaseServerClient } from "../supabase/server";
import { getWorkspaceContext } from "../auth";

/**
 * Repository / data-access layer — the single, typed CRUD boundary.
 *
 * Each method branches on `isSupabaseConfigured()`:
 *  - true  → queries the dedicated `content_forge` Postgres schema (the
 *            server client is schema-scoped), stamping user_id/workspace_id
 *            from the session so RLS (`user_id = auth.uid()`) is satisfied.
 *  - false → the local file-backed dev store (zero-setup persistence).
 *
 * Column names map 1:1 to lib/types.ts and supabase/migrations/*.
 */

type AnyRow = {
  id: string;
  created_at?: string;
  updated_at?: string;
  archived_at?: string | null;
  deleted_at?: string | null;
  [k: string]: unknown;
};

/** Entities that do not carry soft-delete / archive columns. */
const NO_SOFT_DELETE = new Set<EntityKey>(["activity_log"]);

// ── local store helpers ──────────────────────────────────────────────
async function mutateLocal<T>(fn: (ds: ForgeDataset) => T): Promise<T> {
  const ds = await getDataset();
  const result = fn(ds);
  await saveDataset(ds);
  return result;
}

async function sb() {
  return createSupabaseServerClient();
}

export interface ListOptions {
  includeArchived?: boolean;
  includeDeleted?: boolean;
}

type RowOf<K extends EntityKey> = ForgeDataset[K][number];

// ── list ──────────────────────────────────────────────────────────────
export async function listRows<K extends EntityKey>(
  entity: K,
  opts: ListOptions = {},
): Promise<RowOf<K>[]> {
  if (isSupabaseConfigured()) {
    const client = await sb();
    let q = client.from(entity as string).select("*");
    if (!NO_SOFT_DELETE.has(entity)) {
      if (!opts.includeDeleted) q = q.is("deleted_at", null);
      if (!opts.includeArchived) q = q.is("archived_at", null);
    }
    q = q.order("created_at", { ascending: false });
    const { data, error } = await q;
    if (error) throw new Error(`listRows(${entity}): ${error.message}`);
    return (data ?? []) as unknown as RowOf<K>[];
  }

  const ds = await getDataset();
  let rows = (ds[entity] as unknown as AnyRow[]).slice();
  if (!opts.includeDeleted) rows = rows.filter((r) => !r.deleted_at);
  if (!opts.includeArchived) rows = rows.filter((r) => !r.archived_at);
  return rows as unknown as RowOf<K>[];
}

export interface PagedListOptions extends ListOptions {
  limit: number;
  offset: number;
  /** Column to order by (default created_at). */
  orderBy?: string;
  ascending?: boolean;
  /** Case-insensitive substring search across the given columns. */
  search?: { columns: string[]; q: string };
  /** Exact-match filters; arrays become IN clauses. */
  filters?: Record<string, string | string[]>;
}

/**
 * Server-paged variant of listRows for large tables (e.g. 2k+ content_ideas):
 * filtering/search/ordering run in Postgres (or in-memory for the local
 * store) and only one page of rows crosses the wire.
 */
export async function listRowsPaged<K extends EntityKey>(
  entity: K,
  opts: PagedListOptions,
): Promise<{ rows: RowOf<K>[]; total: number }> {
  const { limit, offset, orderBy = "created_at", ascending = false } = opts;

  if (isSupabaseConfigured()) {
    const client = await sb();
    let q = client.from(entity as string).select("*", { count: "exact" });
    if (!NO_SOFT_DELETE.has(entity)) {
      if (!opts.includeDeleted) q = q.is("deleted_at", null);
      if (!opts.includeArchived) q = q.is("archived_at", null);
    }
    for (const [col, val] of Object.entries(opts.filters ?? {})) {
      q = Array.isArray(val) ? q.in(col, val) : q.eq(col, val);
    }
    if (opts.search && opts.search.q.trim()) {
      const needle = opts.search.q.trim().replace(/[%_,()]/g, " ");
      q = q.or(opts.search.columns.map((c) => `${c}.ilike.%${needle}%`).join(","));
    }
    q = q.order(orderBy, { ascending }).range(offset, offset + limit - 1);
    const { data, count, error } = await q;
    if (error) throw new Error(`listRowsPaged(${entity}): ${error.message}`);
    return { rows: (data ?? []) as unknown as RowOf<K>[], total: count ?? 0 };
  }

  const ds = await getDataset();
  let rows = (ds[entity] as unknown as AnyRow[]).slice();
  if (!opts.includeDeleted) rows = rows.filter((r) => !r.deleted_at);
  if (!opts.includeArchived) rows = rows.filter((r) => !r.archived_at);
  for (const [col, val] of Object.entries(opts.filters ?? {})) {
    rows = Array.isArray(val) ? rows.filter((r) => val.includes(String(r[col]))) : rows.filter((r) => String(r[col]) === val);
  }
  if (opts.search && opts.search.q.trim()) {
    const needle = opts.search.q.trim().toLowerCase();
    rows = rows.filter((r) => opts.search!.columns.some((c) => String(r[c] ?? "").toLowerCase().includes(needle)));
  }
  rows.sort((a, b) => {
    const av = a[orderBy];
    const bv = b[orderBy];
    const cmp = typeof av === "number" && typeof bv === "number" ? av - bv : String(av ?? "").localeCompare(String(bv ?? ""));
    return ascending ? cmp : -cmp;
  });
  const total = rows.length;
  return { rows: rows.slice(offset, offset + limit) as unknown as RowOf<K>[], total };
}

/**
 * All row ids matching the given filters/search — for "select all N matching"
 * across every page of a server-paged list. Fetches only the `id` column and
 * pages through PostgREST's 1000-row cap so large result sets (2k+ ideas) come
 * back complete, not silently truncated.
 */
export async function listAllIds<K extends EntityKey>(
  entity: K,
  opts: {
    search?: { columns: string[]; q: string };
    filters?: Record<string, string | string[]>;
    includeArchived?: boolean;
    includeDeleted?: boolean;
  } = {},
): Promise<string[]> {
  if (isSupabaseConfigured()) {
    const client = await sb();
    const PAGE = 1000;
    const ids: string[] = [];
    for (let from = 0; ; from += PAGE) {
      let q = client.from(entity as string).select("id");
      if (!NO_SOFT_DELETE.has(entity)) {
        if (!opts.includeDeleted) q = q.is("deleted_at", null);
        if (!opts.includeArchived) q = q.is("archived_at", null);
      }
      for (const [col, val] of Object.entries(opts.filters ?? {})) {
        q = Array.isArray(val) ? q.in(col, val) : q.eq(col, val);
      }
      if (opts.search && opts.search.q.trim()) {
        const needle = opts.search.q.trim().replace(/[%_,()]/g, " ");
        q = q.or(opts.search.columns.map((c) => `${c}.ilike.%${needle}%`).join(","));
      }
      q = q.range(from, from + PAGE - 1);
      const { data, error } = await q;
      if (error) throw new Error(`listAllIds(${entity}): ${error.message}`);
      const batch = (data ?? []) as unknown as { id: string }[];
      ids.push(...batch.map((r) => r.id));
      if (batch.length < PAGE) break;
    }
    return ids;
  }

  const ds = await getDataset();
  let rows = (ds[entity] as unknown as AnyRow[]).slice();
  if (!opts.includeDeleted) rows = rows.filter((r) => !r.deleted_at);
  if (!opts.includeArchived) rows = rows.filter((r) => !r.archived_at);
  for (const [col, val] of Object.entries(opts.filters ?? {})) {
    rows = Array.isArray(val) ? rows.filter((r) => val.includes(String(r[col]))) : rows.filter((r) => String(r[col]) === val);
  }
  if (opts.search && opts.search.q.trim()) {
    const needle = opts.search.q.trim().toLowerCase();
    rows = rows.filter((r) => opts.search!.columns.some((c) => String(r[c] ?? "").toLowerCase().includes(needle)));
  }
  return rows.map((r) => String(r.id));
}

/**
 * Distinct non-empty values for the given columns of an entity — powers filter
 * facets on server-paged lists without shipping every row to the client.
 * Only the named (short) columns are fetched, not full rows.
 */
export async function distinctColumnValues<K extends EntityKey>(
  entity: K,
  columns: string[],
): Promise<Record<string, string[]>> {
  const out: Record<string, Set<string>> = Object.fromEntries(columns.map((c) => [c, new Set<string>()]));

  if (isSupabaseConfigured()) {
    const client = await sb();
    let q = client.from(entity as string).select(columns.join(","));
    if (!NO_SOFT_DELETE.has(entity)) q = q.is("deleted_at", null).is("archived_at", null);
    const { data, error } = await q;
    if (error) throw new Error(`distinctColumnValues(${entity}): ${error.message}`);
    for (const row of (data ?? []) as unknown as Record<string, unknown>[]) {
      for (const c of columns) {
        const v = row[c];
        if (typeof v === "string" && v.trim()) out[c].add(v);
      }
    }
  } else {
    const ds = await getDataset();
    for (const row of ds[entity] as unknown as AnyRow[]) {
      if (row.deleted_at || row.archived_at) continue;
      for (const c of columns) {
        const v = row[c];
        if (typeof v === "string" && v.trim()) out[c].add(v);
      }
    }
  }
  return Object.fromEntries(Object.entries(out).map(([c, set]) => [c, [...set].sort()]));
}

/**
 * Scheduled content items with scheduled_at in [fromIso, toIso). Used by the
 * planner for calendar-collision preview and duplicate-safe saves.
 */
export async function listScheduledContentBetween(
  fromIso: string,
  toIso: string,
): Promise<ForgeDataset["content_items"]> {
  if (isSupabaseConfigured()) {
    const client = await sb();
    const { data, error } = await client
      .from("content_items")
      .select("*")
      .not("scheduled_at", "is", null)
      .gte("scheduled_at", fromIso)
      .lt("scheduled_at", toIso)
      .is("deleted_at", null)
      .is("archived_at", null)
      .order("scheduled_at", { ascending: true });
    if (error) throw new Error(`listScheduledContentBetween: ${error.message}`);
    return (data ?? []) as unknown as ForgeDataset["content_items"];
  }

  const ds = await getDataset();
  return ds.content_items
    .filter((r) => !r.deleted_at && !r.archived_at && r.scheduled_at && r.scheduled_at >= fromIso && r.scheduled_at < toIso)
    .sort((a, b) => (a.scheduled_at ?? "").localeCompare(b.scheduled_at ?? ""));
}

// ── get ─────────────────────────────────────────────────────────────────
export async function getRow<K extends EntityKey>(entity: K, id: string): Promise<RowOf<K> | null> {
  if (isSupabaseConfigured()) {
    const client = await sb();
    const { data, error } = await client.from(entity as string).select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(`getRow(${entity}): ${error.message}`);
    return (data ?? null) as unknown as RowOf<K> | null;
  }
  const ds = await getDataset();
  const row = (ds[entity] as unknown as AnyRow[]).find((r) => r.id === id) ?? null;
  return row as unknown as RowOf<K> | null;
}

// ── create ───────────────────────────────────────────────────────────────
export async function createRow<K extends EntityKey>(
  entity: K,
  data: Partial<RowOf<K>> & Record<string, unknown>,
): Promise<RowOf<K>> {
  if (isSupabaseConfigured()) {
    const { userId, workspaceId } = await getWorkspaceContext();
    const client = await sb();
    // Let Postgres own id/created_at/updated_at; stamp ownership for RLS.
    const { id: _id, created_at: _c, updated_at: _u, ...rest } = data as Record<string, unknown>;
    void _id; void _c; void _u;
    const payload = { ...rest, user_id: userId, workspace_id: workspaceId };
    const { data: row, error } = await client.from(entity as string).insert(payload).select().single();
    if (error) throw new Error(`createRow(${entity}): ${error.message}`);
    return row as unknown as RowOf<K>;
  }

  return mutateLocal((ds) => {
    const nowIso = new Date().toISOString();
    const row: AnyRow = {
      workspace_id: DEMO_WORKSPACE_ID,
      user_id: DEMO_USER_ID,
      created_at: nowIso,
      updated_at: nowIso,
      archived_at: null,
      deleted_at: null,
      ...(data as Record<string, unknown>),
      id: (data.id as string) ?? uid(entity.slice(0, 4)),
    };
    (ds[entity] as unknown as AnyRow[]).unshift(row);
    return row as unknown as RowOf<K>;
  });
}

// ── update ───────────────────────────────────────────────────────────────
export async function updateRow<K extends EntityKey>(
  entity: K,
  id: string,
  patch: Record<string, unknown>,
): Promise<RowOf<K> | null> {
  if (isSupabaseConfigured()) {
    const client = await sb();
    const { data, error } = await client
      .from(entity as string)
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error) throw new Error(`updateRow(${entity}): ${error.message}`);
    return (data ?? null) as unknown as RowOf<K> | null;
  }

  return mutateLocal((ds) => {
    const arr = ds[entity] as unknown as AnyRow[];
    const idx = arr.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    arr[idx] = { ...arr[idx], ...patch, updated_at: new Date().toISOString() };
    return arr[idx] as unknown as RowOf<K>;
  });
}

export async function archiveRow<K extends EntityKey>(entity: K, id: string) {
  return updateRow(entity, id, { archived_at: new Date().toISOString() });
}

export async function restoreRow<K extends EntityKey>(entity: K, id: string) {
  return updateRow(entity, id, { archived_at: null, deleted_at: null });
}

export async function softDeleteRow<K extends EntityKey>(entity: K, id: string) {
  return updateRow(entity, id, { deleted_at: new Date().toISOString() });
}

// ── hard delete ───────────────────────────────────────────────────────────
export async function hardDeleteRow<K extends EntityKey>(entity: K, id: string) {
  if (isSupabaseConfigured()) {
    const client = await sb();
    const { error } = await client.from(entity as string).delete().eq("id", id);
    if (error) throw new Error(`hardDeleteRow(${entity}): ${error.message}`);
    return true;
  }
  return mutateLocal((ds) => {
    const arr = ds[entity] as unknown as AnyRow[];
    const idx = arr.findIndex((r) => r.id === id);
    if (idx === -1) return false;
    arr.splice(idx, 1);
    return true;
  });
}

// ── bulk update ─────────────────────────────────────────────────────────
export async function bulkUpdate<K extends EntityKey>(
  entity: K,
  ids: string[],
  patch: Record<string, unknown>,
): Promise<number> {
  if (!ids.length) return 0;
  if (isSupabaseConfigured()) {
    const client = await sb();
    const stamped = { ...patch, updated_at: new Date().toISOString() };
    // Chunk so "select all N matching" (thousands of ids) never overflows the
    // PostgREST request URL — each id is ~36 chars in the in.(…) filter.
    const CHUNK = 200;
    let count = 0;
    for (let i = 0; i < ids.length; i += CHUNK) {
      const { data, error } = await client
        .from(entity as string)
        .update(stamped)
        .in("id", ids.slice(i, i + CHUNK))
        .select("id");
      if (error) throw new Error(`bulkUpdate(${entity}): ${error.message}`);
      count += data?.length ?? 0;
    }
    return count;
  }

  return mutateLocal((ds) => {
    const arr = ds[entity] as unknown as AnyRow[];
    const set = new Set(ids);
    let count = 0;
    const nowIso = new Date().toISOString();
    for (const row of arr) {
      if (set.has(row.id)) {
        Object.assign(row, patch, { updated_at: nowIso });
        count++;
      }
    }
    return count;
  });
}

// ── activity log ───────────────────────────────────────────────────────────
export async function logActivity(
  action: string,
  entityType: string,
  entityId: string | null,
  entityLabel: string | null,
): Promise<void> {
  if (isSupabaseConfigured()) {
    try {
      const { userId, workspaceId } = await getWorkspaceContext();
      const client = await sb();
      await client.from("activity_log").insert({
        user_id: userId,
        workspace_id: workspaceId,
        action,
        entity_type: entityType,
        entity_id: entityId,
        entity_label: entityLabel,
      });
    } catch {
      // Activity logging is non-critical; never block a mutation on it.
    }
    return;
  }

  await mutateLocal((ds) => {
    const entry: ActivityLogEntry = {
      id: uid("al"),
      workspace_id: DEMO_WORKSPACE_ID,
      user_id: DEMO_USER_ID,
      action,
      entity_type: entityType,
      entity_id: entityId,
      entity_label: entityLabel,
      created_at: new Date().toISOString(),
    };
    ds.activity_log.unshift(entry);
    if (ds.activity_log.length > 100) ds.activity_log.length = 100;
  });
}

/** Full workspace snapshot across all entities (used by export). */
export async function exportSnapshot(): Promise<ForgeDataset> {
  if (!isSupabaseConfigured()) {
    return getDataset();
  }
  const entities: EntityKey[] = [
    "content_items", "content_ideas", "hooks", "pillars", "topics", "pain_points", "objections", "offers", "ctas",
    "swipe_items", "creators", "creator_posts", "trends", "visual_frameworks", "campaigns",
    "campaign_posts", "series", "series_posts", "performance_metrics", "brand_voice_settings",
    "playbooks", "strategy_docs", "activity_log",
  ];
  const out = {} as Record<EntityKey, unknown[]>;
  await Promise.all(
    entities.map(async (e) => {
      out[e] = await listRows(e, { includeArchived: true, includeDeleted: true });
    }),
  );
  return out as unknown as ForgeDataset;
}
