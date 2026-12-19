import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { SettingsPanel } from "@/components/settings/settings-panel";

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <SettingsPanel user={user} usingSupabase={isSupabaseConfigured()} />;
}
