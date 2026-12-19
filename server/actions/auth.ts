"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSwitchableAccounts, getSwitchPassword } from "@/lib/accounts";

/**
 * Sign in.
 * - Supabase mode: `signInWithPassword` (the SSR client writes the sb-* cookies).
 * - Local mode: sets a session cookie (any credentials — private single-user app).
 */
export async function signInAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/dashboard");
  const target = next.startsWith("/") ? next : "/dashboard";

  if (!email || !password) {
    return { error: "Enter your email and password." };
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    redirect(target);
  }

  const store = await cookies();
  store.set(SESSION_COOKIE, email || "owner", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  redirect(target);
}

export async function signUpAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signUp({ email, password });
    if (error) return { error: error.message };
    redirect("/dashboard");
  }
  // Local mode: sign-up == sign-in.
  return signInAction(undefined, formData);
}

/**
 * Hot-swap to another owned account without re-entering a password.
 * Validates the target against the allowed account list, then silently
 * re-authenticates (replacing the current Supabase session cookies).
 */
export async function switchAccountAction(formData: FormData): Promise<void> {
  const email = String(formData.get("email") ?? "").trim();
  const target = getSwitchableAccounts().find((a) => a.email === email);
  if (!target) return;

  const switchPassword = getSwitchPassword();
  if (isSupabaseConfigured()) {
    // No shared secret configured in production → refuse silent switching.
    if (switchPassword === null) throw new Error("Account switching is disabled (set CONTENT_FORGE_SWITCH_PASSWORD).");
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut().catch(() => {});
    const { error } = await supabase.auth.signInWithPassword({
      email: target.email,
      password: switchPassword,
    });
    if (error) throw new Error(error.message);
  }
  redirect("/dashboard");
}

export async function signOutAction(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  redirect("/login");
}
