"use client";
import { useState } from "react";
import Link from "next/link";
import { Menu, Search, Bell, Plus, FileText, Anchor, Bookmark, Users, Sparkles, Flame } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dropdown, MenuItem } from "@/components/ui/overlay";
import { CommandPalette } from "@/components/search/command-palette";

export function Topbar({ onOpenMobileNav }: { onOpenMobileNav: () => void }) {
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <header className="h-16 shrink-0 border-b border-border bg-panel/70 cf-glass sticky top-0 z-30 flex items-center gap-3 px-3 sm:px-5">
      {/* Mobile menu + brand */}
      <button
        onClick={onOpenMobileNav}
        className="lg:hidden h-9 w-9 rounded-lg border border-border bg-card-2 flex items-center justify-center text-muted"
        aria-label="Open menu"
      >
        <Menu size={18} />
      </button>
      <Link href="/dashboard" className="lg:hidden flex items-center gap-2">
        <div className="h-7 w-7 rounded-lg cf-accent-grad flex items-center justify-center">
          <Flame size={14} className="text-white" />
        </div>
      </Link>

      {/* Global search — opens the ⌘K command palette */}
      <button
        type="button"
        onClick={() => setSearchOpen(true)}
        aria-label="Search everything"
        className="relative flex-1 max-w-xl h-9 bg-card-2 border border-border rounded-lg pl-9 pr-12 text-sm text-faint flex items-center hover:border-accent/60 transition-colors"
      >
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint pointer-events-none" />
        <span className="truncate">Search content, hooks, creators, trends…</span>
        <kbd className="hidden sm:flex absolute right-2.5 top-1/2 -translate-y-1/2 items-center gap-0.5 rounded-md border border-border bg-card px-1.5 py-0.5 text-[10px] text-faint">
          ⌘K
        </kbd>
      </button>
      <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />

      <div className="flex items-center gap-2 ml-auto">
        <button className="relative h-9 w-9 rounded-lg border border-border bg-card-2 flex items-center justify-center text-muted hover:text-fg">
          <Bell size={17} />
          <span className="absolute top-2 right-2.5 h-1.5 w-1.5 rounded-full bg-accent" />
        </button>

        <Dropdown
          trigger={
            <Button variant="primary" size="md" className="hidden sm:inline-flex">
              <Plus size={16} />
              New
            </Button>
          }
        >
          {(close) => (
            <div onClick={close}>
              <Link href="/content?new=1">
                <MenuItem icon={<FileText size={15} />}>New content</MenuItem>
              </Link>
              <Link href="/hooks?new=1">
                <MenuItem icon={<Anchor size={15} />}>Add hook</MenuItem>
              </Link>
              <Link href="/swipe-file?new=1">
                <MenuItem icon={<Bookmark size={15} />}>Save link</MenuItem>
              </Link>
              <Link href="/creators?new=1">
                <MenuItem icon={<Users size={15} />}>Add creator</MenuItem>
              </Link>
              <Link href="/mashup">
                <MenuItem icon={<Sparkles size={15} />}>Mashup idea</MenuItem>
              </Link>
            </div>
          )}
        </Dropdown>

        <Link href="/content?new=1" className="sm:hidden">
          <Button variant="primary" size="icon">
            <Plus size={18} />
          </Button>
        </Link>
      </div>
    </header>
  );
}
