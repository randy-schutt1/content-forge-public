"use server";
import { revalidatePath } from "next/cache";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Update the signed-in user's display name and workspace name.
 * Persists to content_forge.profiles + workspaces (RLS-scoped to the user),
 * and mirrors the name into auth user metadata. Revalidates the whole app
 * so the sidebar + dashboard greeting reflect the change immediately.
 */
export async function updateAccountAction(
  _prev: { ok?: boolean; error?: string } | undefined,
  formData: FormData,
): Promise<{ ok?: boolean; error?: string }> {
  const fullName = String(formData.get("full_name") ?? "").trim();
  const workspaceName = String(formData.get("workspace_name") ?? "").trim();

  if (!fullName) return { error: "Name can't be empty." };

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { error: "You're not signed in." };

    const { error: profileErr } = await supabase
      .from("profiles")
      .update({ full_name: fullName })
      .eq("id", user.id);
    if (profileErr) return { error: profileErr.message };

    if (workspaceName) {
      await supabase.from("workspaces").update({ name: workspaceName }).eq("owner_id", user.id);
    }
    // Keep auth metadata in sync (non-blocking).
    await supabase.auth.updateUser({ data: { full_name: fullName } }).catch(() => {});
  }

  revalidatePath("/", "layout");
  return { ok: true };
}
