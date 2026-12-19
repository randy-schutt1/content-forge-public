"use client";
import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_ANON_KEY, SUPABASE_URL, CONTENT_FORGE_SCHEMA } from "./config";

/** Browser Supabase client scoped to the content_forge schema. */
export function createSupabaseBrowserClient() {
  return createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    db: { schema: CONTENT_FORGE_SCHEMA },
  });
}
