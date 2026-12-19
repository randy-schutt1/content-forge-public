"use client";
import { LogOut, Settings, User, ChevronDown, Check, Repeat } from "lucide-react";
import Link from "next/link";
import type { SessionUser } from "@/lib/auth";
import { Avatar } from "@/components/ui/avatar";
import { Dropdown, MenuItem } from "@/components/ui/overlay";
import { signOutAction, switchAccountAction } from "@/server/actions/auth";
import { cn } from "@/lib/utils";

type Account = { email: string; label: string };

export function UserMenu({
  user,
  collapsed,
  accounts = [],
}: {
  user: SessionUser;
  collapsed?: boolean;
  accounts?: Account[];
}) {
  const canSwitch = accounts.length > 1;

  return (
    <Dropdown
      align="left"
      className="bottom-full mb-2 min-w-56"
      trigger={
        <button
          className={cn(
            "w-full flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 hover:bg-card-2 transition-colors",
            collapsed && "justify-center px-0",
          )}
        >
          <Avatar name={user.name} size={30} />
          {!collapsed ? (
            <>
              <div className="min-w-0 flex-1 text-left">
                <p className="text-xs font-medium text-fg truncate">{user.name}</p>
                <p className="text-[10px] text-faint truncate capitalize">{user.role}</p>
              </div>
              <ChevronDown size={14} className="text-faint" />
            </>
          ) : null}
        </button>
      }
    >
      <div className="px-2.5 py-2 border-b border-border mb-1">
        <p className="text-xs font-medium text-fg">{user.name}</p>
        <p className="text-[11px] text-faint">{user.email}</p>
      </div>
      <Link href="/settings">
        <MenuItem icon={<User size={15} />}>Profile</MenuItem>
      </Link>
      <Link href="/settings">
        <MenuItem icon={<Settings size={15} />}>Settings</MenuItem>
      </Link>

      {canSwitch ? (
        <>
          <div className="my-1 border-t border-border" />
          <p className="px-2.5 pt-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-faint flex items-center gap-1.5">
            <Repeat size={11} /> Switch account
          </p>
          {accounts.map((a) => {
            const current = a.email === user.email;
            if (current) {
              return (
                <div
                  key={a.email}
                  className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-muted"
                >
                  <Avatar name={a.label} size={18} />
                  <span className="flex-1 truncate">{a.label}</span>
                  <Check size={14} className="text-accent" />
                </div>
              );
            }
            return (
              <form key={a.email} action={switchAccountAction}>
                <input type="hidden" name="email" value={a.email} />
                <button type="submit" className="w-full">
                  <MenuItem icon={<Avatar name={a.label} size={18} />}>{a.label}</MenuItem>
                </button>
              </form>
            );
          })}
          <div className="my-1 border-t border-border" />
        </>
      ) : null}

      <form action={signOutAction}>
        <button type="submit" className="w-full">
          <MenuItem icon={<LogOut size={15} />} tone="danger">
            Sign out
          </MenuItem>
        </button>
      </form>
    </Dropdown>
  );
}
