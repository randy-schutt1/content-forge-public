"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flame, ChevronsLeft } from "lucide-react";
import { NAV_GROUPS } from "@/lib/nav";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/lib/auth";
import { UserMenu } from "./user-menu";

function isActive(pathname: string | null, href: string, match?: string) {
  if (!pathname) return false;
  if (match) return pathname === match || pathname.startsWith(match + "/");
  return pathname === href;
}

export function Sidebar({
  user,
  accounts = [],
  collapsed,
  onToggle,
}: {
  user: SessionUser;
  accounts?: { email: string; label: string }[];
  collapsed: boolean;
  onToggle: () => void;
}) {
  const pathname = usePathname();
  return (
    <aside
      className={cn(
        "hidden lg:flex flex-col border-r border-border bg-panel shrink-0 transition-[width] duration-200",
        collapsed ? "w-[68px]" : "w-60",
      )}
    >
      {/* Brand */}
      <div className="h-16 flex items-center gap-2.5 px-4 shrink-0">
        <div className="h-8 w-8 rounded-lg cf-accent-grad flex items-center justify-center shrink-0">
          <Flame size={16} className="text-white" />
        </div>
        {!collapsed ? (
          <div className="min-w-0">
            <p className="text-sm font-semibold tracking-tight leading-none">Content Forge</p>
            <p className="text-[10px] text-faint mt-0.5">Plan · Create · Grow</p>
          </div>
        ) : null}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto no-scrollbar px-2.5 py-2 space-y-4">
        {NAV_GROUPS.map((group, gi) => (
          <div key={gi}>
            {group.title && !collapsed ? (
              <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-faint">
                {group.title}
              </p>
            ) : null}
            {group.title && collapsed ? <div className="h-px bg-border mx-2 mb-2" /> : null}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(pathname, item.href, item.match);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "group relative flex items-center gap-2.5 rounded-lg px-2.5 h-9 text-sm font-medium transition-colors",
                      active ? "bg-accent/12 text-fg" : "text-muted hover:text-fg hover:bg-card-2",
                      collapsed && "justify-center px-0",
                    )}
                  >
                    {active ? (
                      <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full bg-accent" />
                    ) : null}
                    <item.icon size={17} className={cn("shrink-0", active ? "text-accent" : "")} />
                    {!collapsed ? <span className="truncate">{item.label}</span> : null}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User */}
      <div className="border-t border-border p-2.5">
        <UserMenu user={user} accounts={accounts} collapsed={collapsed} />
        {!collapsed ? (
          <button
            onClick={onToggle}
            className="mt-2 w-full flex items-center gap-2 px-2.5 h-7 text-[11px] text-faint hover:text-muted rounded-md"
          >
            <ChevronsLeft size={13} />
            Collapse
          </button>
        ) : (
          <button
            onClick={onToggle}
            className="mt-2 w-full flex items-center justify-center h-7 text-faint hover:text-muted rounded-md rotate-180"
          >
            <ChevronsLeft size={13} />
          </button>
        )}
      </div>
    </aside>
  );
}
