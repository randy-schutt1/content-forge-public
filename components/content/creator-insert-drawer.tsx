"use client";
import * as React from "react";
import { Users, Search, Quote, MessageSquare, MousePointerClick, ExternalLink } from "lucide-react";
import { Drawer } from "@/components/ui/overlay";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckboxFilter } from "@/components/ui/filters";
import { EmptyState } from "@/components/ui/feedback";
import { titleCase } from "@/lib/utils";
import type { CreatorHookItem } from "@/server/queries";

export function CreatorInsertDrawer({
  open,
  onClose,
  bank,
  onUseHook,
  onUseCta,
  onUseCaption,
}: {
  open: boolean;
  onClose: () => void;
  bank: CreatorHookItem[];
  onUseHook: (text: string, creatorId: string) => void;
  onUseCta: (text: string, creatorId: string) => void;
  onUseCaption: (text: string, creatorId: string) => void;
}) {
  const [q, setQ] = React.useState("");
  const [creatorF, setCreatorF] = React.useState<string[]>([]);
  const [categoryF, setCategoryF] = React.useState<string[]>([]);

  const creators = React.useMemo(() => {
    const m = new Map<string, string>();
    bank.forEach((b) => m.set(b.creatorId, b.creatorName));
    return [...m.entries()].map(([value, label]) => ({ value, label }));
  }, [bank]);

  const categories = React.useMemo(() => {
    const s = new Set<string>();
    bank.forEach((b) => b.category && s.add(b.category));
    return [...s].sort().map((c) => ({ value: c, label: titleCase(c) }));
  }, [bank]);

  const filtered = React.useMemo(() => {
    let r = bank;
    if (creatorF.length) r = r.filter((b) => creatorF.includes(b.creatorId));
    if (categoryF.length) r = r.filter((b) => b.category && categoryF.includes(b.category));
    if (q.trim()) {
      const n = q.toLowerCase();
      r = r.filter(
        (b) =>
          b.hook.toLowerCase().includes(n) ||
          (b.cta ?? "").toLowerCase().includes(n) ||
          (b.caption ?? "").toLowerCase().includes(n),
      );
    }
    return r.slice(0, 300);
  }, [bank, creatorF, categoryF, q]);

  return (
    <Drawer open={open} onClose={onClose} title="Insert from creator" width="max-w-2xl">
      <div className="flex flex-col gap-3">
        <p className="text-xs text-muted -mt-1">
          Browse the exact hooks, CTAs, and captions Cooper &amp; Mariah use. Tap a button to drop one into your draft, then tailor it.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {creators.length > 1 ? (
            <CheckboxFilter label="Creator" options={creators} selected={creatorF} onChange={setCreatorF} />
          ) : null}
          {categories.length ? (
            <CheckboxFilter label="Hook type" options={categories} selected={categoryF} onChange={setCategoryF} />
          ) : null}
          <div className="relative flex-1 min-w-40">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search hooks, CTAs, captions…"
              className="w-full h-8 pl-8 pr-3 rounded-lg bg-card-2 border border-border text-sm text-fg placeholder:text-faint focus:outline-none focus:border-accent/60"
            />
          </div>
        </div>
        <p className="text-[11px] text-faint">{filtered.length} results</p>

        {filtered.length === 0 ? (
          <EmptyState icon={<Users size={22} />} title="No creator material" description="Import creator research or adjust the filters above." />
        ) : (
          <div className="space-y-2.5">
            {filtered.map((b) => (
              <div key={b.id} className="rounded-xl border border-border bg-card-2/50 p-3">
                <div className="flex items-center gap-2 mb-2 flex-wrap">
                  <Badge tone="green" dot="#34d399">{b.creatorName}</Badge>
                  {b.category ? <Badge tone="violet">{titleCase(b.category)}</Badge> : null}
                  {b.seriesDay != null ? <Badge tone="neutral">Day {b.seriesDay}</Badge> : null}
                  {b.url ? (
                    <a href={b.url} target="_blank" rel="noreferrer" className="ml-auto text-faint hover:text-accent" title="Open source">
                      <ExternalLink size={14} />
                    </a>
                  ) : null}
                </div>

                <div className="flex items-start gap-2">
                  <Quote size={14} className="text-accent shrink-0 mt-0.5" />
                  <p className="text-sm text-fg leading-snug flex-1">{b.hook}</p>
                </div>
                <div className="mt-2">
                  <Button variant="subtle" size="sm" onClick={() => onUseHook(b.hook, b.creatorId)}>
                    <Quote size={12} /> Use hook
                  </Button>
                </div>

                {b.cta ? (
                  <div className="mt-2.5 border-t border-border/60 pt-2.5">
                    <p className="text-[11px] uppercase tracking-wide text-faint mb-1 flex items-center gap-1">
                      <MousePointerClick size={12} /> CTA
                    </p>
                    <p className="text-sm text-muted leading-relaxed">{b.cta}</p>
                    <Button variant="ghost" size="sm" className="mt-1.5" onClick={() => onUseCta(b.cta!, b.creatorId)}>
                      Use CTA
                    </Button>
                  </div>
                ) : null}

                {b.caption ? (
                  <div className="mt-2.5 border-t border-border/60 pt-2.5">
                    <p className="text-[11px] uppercase tracking-wide text-faint mb-1 flex items-center gap-1">
                      <MessageSquare size={12} /> Caption
                    </p>
                    <p className="text-sm text-muted leading-relaxed line-clamp-4">{b.caption}</p>
                    <Button variant="ghost" size="sm" className="mt-1.5" onClick={() => onUseCaption(b.caption!, b.creatorId)}>
                      Use caption
                    </Button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </Drawer>
  );
}
