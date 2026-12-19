import "server-only";
import { promises as fs } from "fs";
import path from "path";
import type { ForgeDataset } from "../types";
import { buildSeedDataset } from "./seed";

/**
 * Local dev persistence layer.
 *
 * Primary store is an in-memory module cache; changes are persisted
 * best-effort to `.data/forge.json` so they survive dev server restarts.
 * On read-only/ephemeral filesystems (e.g. Vercel) writes fail silently and
 * the app falls back to the seed dataset on each cold start — production
 * should be backed by Supabase (see lib/data/repo.ts).
 */

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "forge.json");

// Persist the cache across HMR reloads in dev.
const globalForStore = globalThis as unknown as {
  __forgeDataset?: ForgeDataset;
  __forgeLoaded?: boolean;
};

async function loadFromDisk(): Promise<ForgeDataset | null> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    const parsed = JSON.parse(raw) as Partial<ForgeDataset>;
    // A forge.json written before a new entity existed lacks that key; fill
    // missing arrays (empty, never seed rows) so ds[entity] is always present.
    for (const key of Object.keys(buildSeedDataset()) as (keyof ForgeDataset)[]) {
      if (!Array.isArray(parsed[key])) {
        (parsed as Record<string, unknown>)[key] = [];
      }
    }
    // Additive-column defaults for datasets written before the field existed.
    for (const c of parsed.creators ?? []) {
      c.modeling_status ??= c.tags?.includes("copycat-study") ? "modeling" : "inspiration";
    }
    return parsed as ForgeDataset;
  } catch {
    return null;
  }
}

async function persist(ds: ForgeDataset): Promise<void> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(DATA_FILE, JSON.stringify(ds, null, 2), "utf-8");
  } catch {
    // Read-only FS (serverless) — keep in-memory only.
  }
}

export async function getDataset(): Promise<ForgeDataset> {
  if (globalForStore.__forgeDataset && globalForStore.__forgeLoaded) {
    return globalForStore.__forgeDataset;
  }
  const fromDisk = await loadFromDisk();
  const ds = fromDisk ?? buildSeedDataset();
  globalForStore.__forgeDataset = ds;
  globalForStore.__forgeLoaded = true;
  if (!fromDisk) await persist(ds);
  return ds;
}

export async function saveDataset(ds: ForgeDataset): Promise<void> {
  globalForStore.__forgeDataset = ds;
  globalForStore.__forgeLoaded = true;
  await persist(ds);
}

/** Reset the dev store back to the seed dataset. */
export async function resetDataset(): Promise<ForgeDataset> {
  const ds = buildSeedDataset();
  await saveDataset(ds);
  return ds;
}
