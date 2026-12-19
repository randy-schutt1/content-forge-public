"use client";
import * as React from "react";
import { FileText, Lightbulb, Loader2 } from "lucide-react";
import { Drawer } from "@/components/ui/overlay";
import { SearchInput } from "@/components/ui/search";
import { Checkbox } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/components/ui/feedback";
import { bulkAction } from "@/server/actions/crud";
import { campaignPickerSearch } from "@/server/actions/campaign";
import { CONTENT_STATUS_META, toolTone } from "@/lib/constants";
import type { ContentItem, ContentIdea } from "@/lib/types";

type Entity = "content_items" | "content_ideas";
type Row = ContentItem | ContentIdea;

/**
 * Search-and-multi-select drawer to pull existing content or ideas into a
 * campaign. Adds by setting `campaign_id` via the generic bulk action, so it
 * reuses the same mutation path as the libraries.
 */
export function AddToCampaignDrawer({
  open,
  onClose,
  entity,
  campaignId,
  path,
  onAdded,
}: {
  open: boolean;
  onClose: () => void;
  entity: Entity;
  campaignId: string;
  path: string;
  onAdded: (rows: Row[]) => void;
}) {
  const [q, setQ] = React.useState("");
  const [rows, setRows] = React.useState<Row[]>([]);
  const [sel, setSel] = React.useState<Set<string>>(new Set());
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const isIdeas = entity === "content_ideas";

  const load = React.useCallback(
    async (query: string) => {
      setLoading(true);
      try {
        setRows(await campaignPickerSearch(entity, { q: query, limit: 40 }));
      } catch {
        toast("Search failed", "error");
      } finally {
        setLoading(false);
      }
    },
    [entity],
  );

  // Reset + load a fresh page each time the drawer opens.
  React.useEffect(() => {
    if (!open) return;
    setQ("");
    setSel(new Set());
    load("");
  }, [open, load]);

  function onSearch(v: string) {
    setQ(v);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => load(v), 300);
  }

  function toggle(id: string) {
    setSel((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function add() {
    const ids = [...sel];
    if (!ids.length) return;
    setSaving(true);
    const added = rows.filter((r) => sel.has(r.id)).map((r) => ({ ...r, campaign_id: campaignId }));
    try {
      await bulkAction(entity, ids, { campaign_id: campaignId }, path);
      toast(`Added ${ids.length} to campaign`);
      onAdded(added);
      onClose();
    } catch {
      toast("Could not add to campaign", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Drawer open={open} onClose={onClose} title={isIdeas ? "Add ideas to campaign" : "Add content to campaign"}>
      <div className="p-4 flex flex-col gap-3 h-full">
        <SearchInput
          value={q}
          onChange={onSearch}
          placeholder={isIdeas ? "Search ideas…" : "Search content…"}
          className="w-full"
        />
        <div className="flex-1 overflow-y-auto -mx-1 px-1 space-y-1.5 min-h-0">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-muted text-sm">
              <Loader2 size={16} className="animate-spin" /> Searching…
            </div>
          ) : rows.length === 0 ? (
            <p className="text-center text-sm text-faint py-10">No matches.</p>
          ) : (
            rows.map((r) => {
              const already = r.campaign_id === campaignId;
              const checked = sel.has(r.id) || already;
              const meta = CONTENT_STATUS_META[r.status as keyof typeof CONTENT_STATUS_META];
              return (
                <button
                  key={r.id}
                  type="button"
                  disabled={already}
                  onClick={() => toggle(r.id)}
                  className={`w-full text-left flex items-start gap-3 rounded-lg border px-3 py-2 transition-colors ${
                    already
                      ? "border-border bg-card-2/50 opacity-60 cursor-default"
                      : sel.has(r.id)
                        ? "border-accent/40 bg-accent/8"
                        : "border-border hover:border-faint hover:bg-card-2/50"
                  }`}
                >
                  <div className="pt-0.5">
                    <Checkbox checked={checked} onChange={() => !already && toggle(r.id)} />
                  </div>
                  <span className="text-faint pt-0.5">
                    {isIdeas ? <Lightbulb size={14} /> : <FileText size={14} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-fg font-medium line-clamp-2">{r.title}</p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      {r.tool ? <Badge tone={toolTone(r.tool)}>{r.tool}</Badge> : null}
                      {meta ? <Badge tone={meta.tone}>{meta.label}</Badge> : null}
                      {isIdeas && (r as ContentIdea).season ? (
                        <span className="text-[11px] text-faint">{(r as ContentIdea).season}</span>
                      ) : null}
                      {already ? <span className="text-[11px] text-accent">Already in campaign</span> : null}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
          <span className="text-xs text-muted">{sel.size} selected</span>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
            <Button variant="primary" size="sm" onClick={add} disabled={saving || sel.size === 0}>
              {saving ? "Adding…" : `Add ${sel.size || ""}`.trim()}
            </Button>
          </div>
        </div>
      </div>
    </Drawer>
  );
}
