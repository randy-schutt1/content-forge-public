"use client";
import { useState } from "react";
import Link from "next/link";
import { ShieldCheck, Wand2, BookOpen, AlertTriangle, ArrowRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Field } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/components/ui/feedback";
import { generateGuardedDrafts } from "@/server/actions/ai";

export interface PlaybookOpt {
  id: string;
  label: string;
}

/**
 * Copycat generation mode: brand voice + creator playbooks → N original
 * drafts saved straight into the Content Library, every one mirror-checked
 * against the studied corpus (principles, not plagiarism).
 */
export function GuardedDraftsPanel({ playbooks }: { playbooks: PlaybookOpt[] }) {
  const [selected, setSelected] = useState<Set<string>>(new Set(playbooks.map((p) => p.id)));
  const [theme, setTheme] = useState("");
  const [count, setCount] = useState(3);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<{ ids: string[]; flagged: number } | null>(null);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function run() {
    setRunning(true);
    setResult(null);
    try {
      const res = await generateGuardedDrafts({
        n: count,
        theme: theme.trim() || undefined,
        playbookIds: selected.size ? [...selected] : undefined,
      });
      if (res.ok) {
        setResult({ ids: res.data.contentItemIds, flagged: res.data.flagged });
        toast(
          res.data.flagged
            ? `${res.data.contentItemIds.length} drafts saved — ${res.data.flagged} flagged for similarity review`
            : `${res.data.contentItemIds.length} original drafts saved to the Content Library`,
        );
      } else {
        toast(res.error, "error");
      }
    } finally {
      setRunning(false);
    }
  }

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <ShieldCheck size={16} className="text-accent" /> Guarded Drafts
          </h3>
          <p className="text-xs text-muted mt-1 max-w-xl">
            Apply transferable principles from your creator playbooks to YOUR topics, in YOUR brand voice.
            Every draft is checked against the studied corpus — principles transfer, wording never does.
          </p>
        </div>
        <Button variant="primary" onClick={run} disabled={running}>
          <Wand2 size={15} /> {running ? "Generating…" : `Generate ${count} drafts`}
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 mt-4">
        <Field label="Theme for this batch (optional)">
          <Input
            value={theme}
            onChange={(e) => setTheme(e.target.value)}
            placeholder='e.g. "Claude for everyday Muslims", "AI agents demystified"…'
            disabled={running}
          />
        </Field>
        <Field label="Drafts">
          <Select value={String(count)} onChange={(e) => setCount(Number(e.target.value))} disabled={running}>
            {[1, 2, 3, 4, 5, 6, 8].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </Select>
        </Field>
      </div>

      <div className="mt-3">
        <p className="text-xs font-medium text-muted mb-1.5 flex items-center gap-1.5">
          <BookOpen size={13} className="text-faint" /> Playbooks to draw principles from
        </p>
        {playbooks.length === 0 ? (
          <p className="text-xs text-faint">
            No playbooks yet — derive one from a creator&apos;s page (Creators → Playbook → Analyze corpus).
            Generation still works from general best practices.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {playbooks.map((p) => {
              const on = selected.has(p.id);
              return (
                <button
                  key={p.id}
                  onClick={() => toggle(p.id)}
                  disabled={running}
                  className={`rounded-md border px-2.5 py-1.5 text-xs transition-colors ${on ? "border-accent bg-accent/10 text-fg" : "border-border text-muted hover:text-fg"}`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {result ? (
        <div className="mt-4 rounded-lg border border-border bg-card-2 p-3 flex items-center gap-3 flex-wrap cf-fade-in">
          <Badge tone="green">{result.ids.length} drafts saved</Badge>
          {result.flagged ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-amber-400">
              <AlertTriangle size={13} /> {result.flagged} flagged — check integrity notes before posting
            </span>
          ) : (
            <span className="text-xs text-muted">All drafts passed the similarity check.</span>
          )}
          <Link href="/content" className="ml-auto inline-flex items-center gap-1 text-xs text-accent hover:underline">
            Open Content Library <ArrowRight size={13} />
          </Link>
        </div>
      ) : null}
    </Card>
  );
}
