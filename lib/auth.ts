import "server-only";
import { cookies } from "next/headers";
import { DEMO_USER, DEMO_USER_ID, DEMO_WORKSPACE_ID } from "./data/ids";
import { isSupabaseConfigured } from "./supabase/config";
import { createSupabaseServerClient } from "./supabase/server";
import { initials as toInitials } from "./utils";

export const SESSION_COOKIE = "cf_session";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: "owner" | "editor" | "viewer";
  initials: string;
  workspace_id: string;
  workspace_name: string;
}

export interface WorkspaceContext {
  userId: string;
  workspaceId: string;
}

/**
 * Returns the current authenticated user, or null.
 *
 * Supabase mode: resolves the real auth user via `supabase.auth.getUser()`,
 * then maps to `content_forge.profiles` + the user's active workspace.
 * Local mode: a signed-in `cf_session` cookie unlocks the demo profile.
 */
export async function getCurrentUser(): Promise<SessionUser | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user) return null;

    // Profile + workspace (best-effort; signup trigger provisions both).
    const [{ data: profile }, { data: workspace }, { data: membership }] = await Promise.all([
      supabase.from("profiles").select("full_name, avatar_url").eq("id", user.id).maybeSingle(),
      supabase.from("workspaces").select("id, name").eq("owner_id", user.id).limit(1).maybeSingle(),
      supabase.from("workspace_members").select("workspace_id, role").eq("user_id", user.id).limit(1).maybeSingle(),
    ]);

    const name =
      profile?.full_name ?? (user.user_metadata?.full_name as string) ?? user.email?.split("@")[0] ?? "User";
    const workspaceId = workspace?.id ?? membership?.workspace_id ?? user.id;

    return {
      id: user.id,
      name,
      email: user.email ?? "",
      role: (membership?.role as SessionUser["role"]) ?? "owner",
      initials: toInitials(name).toUpperCase(),
      workspace_id: workspaceId,
      workspace_name: workspace?.name ?? "My Workspace",
    };
  }

  // Local/dev mode — cookie presence implies signed in as the demo owner.
  const store = await cookies();
  const session = store.get(SESSION_COOKIE)?.value;
  if (!session) return null;
  return { ...DEMO_USER, workspace_id: DEMO_WORKSPACE_ID, workspace_name: "My Workspace" };
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new Error("UNAUTHENTICATED");
  return user;
}

/**
 * Resolves { userId, workspaceId } for stamping inserts so RLS
 * (`user_id = auth.uid()`) is satisfied. Falls back to demo ids locally.
 */
export async function getWorkspaceContext(): Promise<WorkspaceContext> {
  if (isSupabaseConfigured()) {
    const user = await getCurrentUser();
    if (user) return { userId: user.id, workspaceId: user.workspace_id };
  }
  return { userId: DEMO_USER_ID, workspaceId: DEMO_WORKSPACE_ID };
}
