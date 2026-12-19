import "server-only";
import { isSupabaseConfigured } from "./supabase/config";

export interface SwitchAccount {
  email: string;
  label: string;
}

/**
 * Accounts the owner can hot-swap between without re-entering credentials.
 * Source: CONTENT_FORGE_ACCOUNTS env ("email:Label,email:Label"), falling back
 * to the two provisioned brand accounts. Only available in Supabase mode.
 */
export function getSwitchableAccounts(): SwitchAccount[] {
  if (!isSupabaseConfigured()) return [];
  // No shared switch password configured in production → switching is disabled,
  // so don't surface accounts the user can't actually swap to.
  if (getSwitchPassword() === null) return [];
  const raw = process.env.CONTENT_FORGE_ACCOUNTS;
  if (raw) {
    return raw
      .split(",")
      .map((p) => {
        const [email, ...rest] = p.split(":");
        return { email: (email ?? "").trim(), label: (rest.join(":") || email || "").trim() };
      })
      .filter((a) => a.email);
  }
  // TCTHH was merged into this workspace (scripts/merge-workspaces.mjs,
  // 2026-07-07); second@example.com is dormant pending cleanup.
  return [{ email: "owner@example.com", label: "Deen & the Future" }];
}

/**
 * Shared password used for silent account switching (the owner's own accounts).
 * In production a real secret is required — the dev convenience fallback only
 * applies outside production. Returns null when switching must be disabled.
 */
export function getSwitchPassword(): string | null {
  const configured = process.env.CONTENT_FORGE_SWITCH_PASSWORD;
  if (configured) return configured;
  return process.env.NODE_ENV === "production" ? null : "change-me-dev-password";
}
