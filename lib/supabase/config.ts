/** Shared Supabase configuration helpers (safe to import anywhere). */

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** App-specific Postgres schema (TRD §7). */
export const CONTENT_FORGE_SCHEMA = "content_forge";

export function isSupabaseConfigured(): boolean {
  if (process.env.CONTENT_FORGE_USE_LOCAL_STORE === "true") return false;
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}
