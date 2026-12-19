"use client";
import * as React from "react";
import { Plus, Check, X, Wrench } from "lucide-react";
import { Dropdown, MenuItem } from "@/components/ui/overlay";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/form";
import { toast } from "@/components/ui/feedback";
import { KNOWN_TOOLS, toolTone } from "@/lib/constants";
import { updateRecord } from "@/server/actions/crud";
import { cn } from "@/lib/utils";

type ToolEntity = "content_items" | "content_ideas";

/**
 * Inline, auto-saving "which AI tool is this for" picker. Presets = KNOWN_TOOLS
 * plus any tool values already present in the dataset (`extras`); a free-text
 * "+ Add tool" input commits a custom value. Stored as free text.
 *
 * - variant="cell"  → compact pill trigger for table rows; auto-saves via updateRecord.
 * - variant="field" → full-width control for form modals; controlled-only (parent persists).
 */
export function ToolSelect({
  entity,
  id,
  value,
  path,
  extras = [],
  variant = "cell",
  autoSave = variant === "cell",
  onChange,
}: {
  entity: ToolEntity;
  id?: string;
  value: string | null;
  path?: string;
  extras?: string[];
  variant?: "cell" | "field";
  autoSave?: boolean;
  onChange?: (tool: string | null) => void;
}) {
  const [custom, setCustom] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const options = React.useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const t of [...KNOWN_TOOLS, ...extras]) {
      const v = (t ?? "").trim();
      if (v && !seen.has(v.toLowerCase())) {
        seen.add(v.toLowerCase());
        out.push(v);
      }
    }
    return out;
  }, [extras]);

  async function commit(next: string | null, close: () => void) {
    close();
    setCustom("");
    if ((next ?? null) === (value ?? null)) return;
    onChange?.(next);
    if (!autoSave) return;
    if (!id) return;
    setSaving(true);
    try {
      await updateRecord(entity, id, { tool: next }, path);
    } catch {
      onChange?.(value ?? null); // roll back
      toast("Could not save tool", "error");
    } finally {
      setSaving(false);
    }
  }

  const trigger =
    variant === "cell" ? (
      <button
        type="button"
        className={cn(
          "inline-flex items-center gap-1 transition-opacity",
          saving && "opacity-50",
        )}
        title={value ? `Tool: ${value}` : "Set tool"}
      >
        {value ? (
          <Badge tone={toolTone(value)}>{value}</Badge>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-border px-2 py-0.5 text-[11px] text-faint hover:text-muted hover:border-faint">
            <Wrench size={11} /> Tool
          </span>
        )}
      </button>
    ) : (
      <button
        type="button"
        className="w-full h-9 px-3 rounded-lg border border-border bg-card-2 text-sm text-left flex items-center justify-between hover:border-faint transition-colors"
      >
        <span className={value ? "text-fg" : "text-faint"}>{value || "Select tool…"}</span>
        <Wrench size={13} className="text-faint" />
      </button>
    );

  return (
    <Dropdown trigger={trigger} align="left" className="min-w-48">
      {(close) => (
        <>
          {options.map((t) => (
            <MenuItem
              key={t}
              icon={value === t ? <Check size={14} /> : <span className="w-3.5" />}
              onClick={() => commit(t, close)}
            >
              {t}
            </MenuItem>
          ))}
          {value ? (
            <MenuItem tone="danger" icon={<X size={14} />} onClick={() => commit(null, close)}>
              Clear
            </MenuItem>
          ) : null}
          <div className="mt-1 border-t border-border pt-1 px-1.5 pb-1">
            <div className="flex items-center gap-1">
              <Input
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && custom.trim()) {
                    e.preventDefault();
                    commit(custom.trim(), close);
                  }
                }}
                placeholder="Add tool…"
                className="h-8 text-xs"
              />
              <button
                type="button"
                disabled={!custom.trim()}
                onClick={() => custom.trim() && commit(custom.trim(), close)}
                className="shrink-0 h-8 w-8 rounded-lg border border-border bg-card-2 text-muted hover:text-fg hover:border-faint disabled:opacity-40 flex items-center justify-center"
              >
                <Plus size={14} />
              </button>
            </div>
          </div>
        </>
      )}
    </Dropdown>
  );
}
