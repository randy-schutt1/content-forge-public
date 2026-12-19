"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flame, X } from "lucide-react";
import { NAV_GROUPS, MOBILE_NAV } from "@/lib/nav";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/lib/auth";
import { UserMenu } from "./user-menu";

function active(pathname: string | null, href: string, match?: string) {
  if (!pathname) return false;
  if (match) return pathname === match || pathname.startsWith(match + "/");
  return pathname === href;
}

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-border bg-panel/90 cf-glass flex items-stretch h-14 pb-[env(safe-area-inset-bottom)]">
      {MOBILE_NAV.map((item) => {
        const isActive = active(pathname, item.href, item.match);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium",
              isActive ? "text-accent" : "text-faint",
            )}
          >
            <item.icon size={19} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function MobileDrawer({
  open,
  onClose,
  user,
  accounts = [],
}: {
  open: boolean;
  onClose: () => void;
  user: SessionUser;
  accounts?: { email: string; label: string }[];
}) {
  const pathname = usePathname();
  if (!open) return null;
  return (
    <div className="lg:hidden fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm cf-fade-in" onClick={onClose} />
      <div className="absolute left-0 top-0 h-full w-72 max-w-[82%] bg-panel border-r border-border flex flex-col cf-fade-in">
        <div className="h-16 flex items-center justify-between px-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg cf-accent-grad flex items-center justify-center">
              <Flame size={16} className="text-white" />
            </div>
            <span className="text-sm font-semibold">Content Forge</span>
          </div>
          <button onClick={onClose} className="text-faint hover:text-fg">
            <X size={18} />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
          {NAV_GROUPS.map((group, gi) => (
            <div key={gi}>
              {group.title ? (
                <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-faint">{group.title}</p>
              ) : null}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const isActive = active(pathname, item.href, item.match);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onClose}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg px-2.5 h-10 text-sm font-medium",
                        isActive ? "bg-accent/12 text-fg" : "text-muted hover:text-fg hover:bg-card-2",
                      )}
                    >
                      <item.icon size={17} className={isActive ? "text-accent" : ""} />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        <div className="border-t border-border p-2.5">
          <UserMenu user={user} accounts={accounts} />
        </div>
      </div>
    </div>
  );
}
