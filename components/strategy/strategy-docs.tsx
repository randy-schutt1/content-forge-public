"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Map, Pin, ChevronDown, ChevronUp, Users } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { Markdown } from "@/components/ui/markdown";
import type { StrategyDoc } from "@/lib/types";

const DOC_TYPE_META: Record<StrategyDoc["doc_type"], { label: string; tone: "violet" | "green" | "amber" | "neutral" }> = {
  brand_strategy: { label: "Brand Strategy", tone: "violet" },
  success_plan: { label: "Success Plan", tone: "green" },
  creator_findings: { label: "Findings", tone: "amber" },
  overlay: { label: "Strategy Overlay", tone: "amber" },
  best_practices: { label: "Best Practices", tone: "neutral" },
  note: { label: "Note", tone: "neutral" },
};

const FILTERS: Array<{ value: string; label: string }> = [
  { value: "all", label: "All" },
  { value: "brand_strategy", label: "Brand" },
  { value: "success_plan", label: "Success Plans" },
  { value: "creator_findings", label: "Findings" },
  { value: "overlay", label: "Overlays" },
  { value: "best_practices", label: "Best Practices" },
];

function DocCard({ doc, creatorName }: { doc: StrategyDoc; creatorName: string | null }) {
  // Pinned brand docs open by default — they're the ones you act from.
  const [open, setOpen] = useState(doc.pinned);
  const meta = DOC_TYPE_META[doc.doc_type] ?? DOC_TYPE_META.note;
  return (
    <Card>
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full p-3 flex items-center gap-2 flex-wrap text-left hover:bg-card-2/40 transition-colors rounded-t-lg"
      >
        <Map size={15} className="text-accent shrink-0" />
        <p className="text-sm font-medium text-fg flex-1 min-w-0">{doc.title}</p>
        <Badge tone={meta.tone}>{meta.label}</Badge>
        {doc.pinned ? (
          <span className="inline-flex items-center gap-1 text-[11px] text-amber-400">
            <Pin size={12} /> Pinned
          </span>
        ) : null}
        {creatorName && doc.creator_id ? (
          <Link
            href={`/creators/${doc.creator_id}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 text-[11px] text-muted hover:text-fg transition-colors"
          >
            <Users size={12} /> {creatorName}
          </Link>
        ) : null}
        {open ? <ChevronUp size={15} className="text-faint" /> : <ChevronDown size={15} className="text-faint" />}
      </button>
      {open ? (
        <CardContent className="p-5 border-t border-border">
          <Markdown source={doc.content_md} />
        </CardContent>
      ) : null}
    </Card>
  );
}

export function StrategyDocs({
  docs,
  creatorNames,
}: {
  docs: StrategyDoc[];
  creatorNames: Record<string, string>;
}) {
  const [filter, setFilter] = useState("all");
  const filtered = useMemo(
    () => (filter === "all" ? docs : docs.filter((d) => d.doc_type === filter)),
    [docs, filter],
  );

  return (
    <PageContainer>
      <PageHeader
        title="Strategy"
        subtitle="The brand strategy, creator success plans, and best practices behind everything you post."
        icon={<Map size={18} />}
      />
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Button
            key={f.value}
            size="sm"
            variant={filter === f.value ? "primary" : "secondary"}
            onClick={() => setFilter(f.value)}
          >
            {f.label}
          </Button>
        ))}
      </div>
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="p-5">
            <EmptyState
              icon={<Map size={24} />}
              title="No strategy docs yet"
              description="Import research or add strategy docs — they'll feed brand context into guarded draft generation."
            />
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((d) => (
            <DocCard key={d.id} doc={d} creatorName={d.creator_id ? creatorNames[d.creator_id] ?? null : null} />
          ))}
        </div>
      )}
    </PageContainer>
  );
}
