"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Search, CornerDownLeft, Loader2 } from "lucide-react";

type Item = { id: string; title: string; subtitle: string; group: string; href: string };
type GroupResult = { group: string; items: Item[] };

/**
 * Global ⌘K command palette — searches every entity via /api/search and
 * deep-links to the matching record. Self-contained: owns its open state and
 * the global keyboard shortcut. Rendered once from the Topbar.
 */
export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const [q, setQ] = React.useState("");
  const [groups, setGroups] = React.useState<GroupResult[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);

  // Flat list of items for keyboard navigation.
  const flat = React.useMemo(() => groups.flatMap((g) => g.items), [groups]);

  // Global shortcut: ⌘K / Ctrl+K toggles; "/" opens when not typing in a field.
  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && k === "k") {
        e.preventDefault();
        onOpenChange(!open);
      } else if (k === "escape" && open) {
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onOpenChange]);

  // Reset + focus on open.
  React.useEffect(() => {
    if (open) {
      setActive(0);
      const t = setTimeout(() => inputRef.current?.focus(), 20);
      return () => clearTimeout(t);
    }
  }, [open]);

  // Lock body scroll while open.
  React.useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  // Debounced fetch.
  React.useEffect(() => {
    if (!open) return;
    const needle = q.trim();
    if (needle.length < 2) { setGroups([]); setLoading(false); return; }
    setLoading(true);
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(needle)}`, { signal: ctrl.signal });
        const data = await res.json();
        setGroups(data.groups ?? []);
        setActive(0);
      } catch {
        /* aborted or failed */
      } finally {
        setLoading(false);
      }
    }, 160);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q, open]);

  const go = React.useCallback((item: Item) => {
    onOpenChange(false);
    setQ("");
    router.push(item.href);
  }, [onOpenChange, router]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, Math.max(flat.length - 1, 0))); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter" && flat[active]) { e.preventDefault(); go(flat[active]); }
  }

  // Keep the active row in view.
  React.useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (!open) return null;

  let runningIdx = -1;
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center pt-[12vh] px-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm cf-fade-in" onClick={() => onOpenChange(false)} />
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 w-full max-w-xl bg-card border border-border-strong rounded-2xl shadow-2xl cf-fade-in flex flex-col max-h-[70vh] overflow-hidden"
      >
        {/* Search field */}
        <div className="flex items-center gap-2.5 px-4 h-14 border-b border-border shrink-0">
          <Search size={17} className="text-faint shrink-0" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search content, hooks, creators, campaigns…"
            className="flex-1 bg-transparent text-sm text-fg placeholder:text-faint focus:outline-none"
          />
          {loading ? <Loader2 size={15} className="text-faint animate-spin" /> : null}
          <kbd className="hidden sm:flex items-center rounded-md border border-border bg-card-2 px-1.5 py-0.5 text-[10px] text-faint">esc</kbd>
        </div>

        {/* Results */}
        <div ref={listRef} className="overflow-y-auto flex-1 py-2">
          {q.trim().length < 2 ? (
            <p className="px-4 py-8 text-center text-xs text-faint">Type at least 2 characters to search across everything.</p>
          ) : !loading && flat.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-faint">No matches for “{q.trim()}”.</p>
          ) : (
            groups.map((g) => (
              <div key={g.group} className="mb-1">
                <div className="px-4 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-faint">{g.group}</div>
                {g.items.map((item) => {
                  runningIdx++;
                  const idx = runningIdx;
                  return (
                    <button
                      key={item.id}
                      data-idx={idx}
                      onMouseEnter={() => setActive(idx)}
                      onClick={() => go(item)}
                      className={`w-full flex items-center gap-3 px-4 py-2 text-left transition-colors ${idx === active ? "bg-accent/15" : "hover:bg-card-2"}`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-sm text-fg truncate">{item.title}</div>
                        {item.subtitle ? <div className="text-xs text-muted truncate">{item.subtitle}</div> : null}
                      </div>
                      {idx === active ? <CornerDownLeft size={14} className="text-faint shrink-0" /> : null}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer hint */}
        <div className="flex items-center gap-4 px-4 h-9 border-t border-border text-[10px] text-faint shrink-0">
          <span className="flex items-center gap-1"><kbd className="rounded border border-border bg-card-2 px-1">↑</kbd><kbd className="rounded border border-border bg-card-2 px-1">↓</kbd> navigate</span>
          <span className="flex items-center gap-1"><kbd className="rounded border border-border bg-card-2 px-1">↵</kbd> open</span>
          <span className="ml-auto flex items-center gap-1"><kbd className="rounded border border-border bg-card-2 px-1">⌘K</kbd> toggle</span>
        </div>
      </div>
    </div>
  );
}
