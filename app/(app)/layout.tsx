import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getSwitchableAccounts } from "@/lib/accounts";
import { AppShell } from "@/components/layout/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const accounts = getSwitchableAccounts();
  return (
    <AppShell user={user} accounts={accounts}>
      {children}
    </AppShell>
  );
}
