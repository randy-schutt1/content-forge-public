"use client";
import { useState } from "react";
import type { SessionUser } from "@/lib/auth";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { BottomNav, MobileDrawer } from "./mobile-nav";

type Account = { email: string; label: string };

export function AppShell({
  user,
  accounts = [],
  children,
}: {
  user: SessionUser;
  accounts?: Account[];
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden cf-ambient">
      <Sidebar user={user} accounts={accounts} collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />
      <MobileDrawer open={mobileOpen} onClose={() => setMobileOpen(false)} user={user} accounts={accounts} />

      <div className="flex-1 flex flex-col min-w-0">
        <Topbar onOpenMobileNav={() => setMobileOpen(true)} />
        <main className="flex-1 overflow-y-auto pb-20 lg:pb-0">{children}</main>
        <BottomNav />
      </div>
    </div>
  );
}
