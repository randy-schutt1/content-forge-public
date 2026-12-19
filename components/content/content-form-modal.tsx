"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/overlay";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea, Select, TagInput } from "@/components/ui/form";
import { toast } from "@/components/ui/feedback";
import { createRecord, updateRecord } from "@/server/actions/crud";
import { ToolSelect } from "@/components/ui/tool-select";
import {
  UNIFIED_STATUSES,
  PRIORITY_LEVELS,
  PLATFORMS,
  PLATFORM_FORMATS,
  PLATFORM_META,
  type Platform,
  type PlatformFormat,
} from "@/lib/constants";
import { titleCase } from "@/lib/utils";
import type { Lookups } from "@/server/queries";
import type { ContentItem } from "@/lib/types";

export function ContentFormModal({
  open,
  onClose,
  lookups,
  initial,
  path = "/content",
}: {
  open: boolean;
  onClose: () => void;
  lookups: Lookups;
  initial?: Partial<ContentItem> | null;
  path?: string;
}) {
  const router = useRouter();
  const editing = Boolean(initial?.id);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: initial?.title ?? "",
    status: initial?.status ?? "idea",
    priority: initial?.priority ?? "medium",
    tool: initial?.tool ?? "",
    primary_platform: initial?.primary_platform ?? "instagram",
    format: initial?.format ?? "instagram_reel",
    pillar_id: initial?.pillar_id ?? "",
    hook_id: initial?.hook_id ?? "",
    creator_id: initial?.creator_id ?? "",
    scheduled_at: initial?.scheduled_at ? initial.scheduled_at.slice(0, 16) : "",
    hook_text: initial?.hook_text ?? "",
    summary: initial?.summary ?? "",
    tags: initial?.tags ?? [],
  });

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function submit() {
    if (!form.title.trim()) {
      toast("Title is required", "error");
      return;
    }
    setSaving(true);
    const payload = {
      ...form,
      tool: form.tool || null,
      scheduled_at: form.scheduled_at ? new Date(form.scheduled_at).toISOString() : null,
      pillar_id: form.pillar_id || null,
      hook_id: form.hook_id || null,
      creator_id: form.creator_id || null,
      platforms: [{ platform: form.primary_platform as Platform, format: form.format as PlatformFormat }],
    };
    try {
      if (editing && initial?.id) {
        await updateRecord("content_items", initial.id, payload, path);
        toast("Content updated");
      } else {
        await createRecord("content_items", payload, path, form.title);
        toast("Content created");
      }
      router.refresh();
      onClose();
    } catch {
      toast("Something went wrong", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Edit content" : "New content"}
      description={editing ? "Update the core details." : "Capture a new content idea — refine it later in the detail view."}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={saving}>
            {saving ? "Saving…" : editing ? "Save changes" : "Create content"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Title">
          <Input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Most businesses use AI backwards" autoFocus />
        </Field>
        <Field label="Hook / first line">
          <Textarea value={form.hook_text} onChange={(e) => set("hook_text", e.target.value)} placeholder="The scroll-stopping opening line…" className="min-h-16" />
        </Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Status">
            <Select value={form.status} onChange={(e) => set("status", e.target.value as typeof form.status)}>
              {UNIFIED_STATUSES.filter((s) => s !== "archived").map((s) => (
                <option key={s} value={s}>
                  {titleCase(s)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Priority">
            <Select value={form.priority} onChange={(e) => set("priority", e.target.value as typeof form.priority)}>
              {PRIORITY_LEVELS.map((p) => (
                <option key={p} value={p}>
                  {titleCase(p)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Tool">
            <ToolSelect
              entity="content_items"
              variant="field"
              autoSave={false}
              value={form.tool || null}
              onChange={(t) => set("tool", t ?? "")}
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Platform">
            <Select value={form.primary_platform} onChange={(e) => set("primary_platform", e.target.value as Platform)}>
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {PLATFORM_META[p].label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Format">
            <Select value={form.format} onChange={(e) => set("format", e.target.value as PlatformFormat)}>
              {PLATFORM_FORMATS.map((f) => (
                <option key={f} value={f}>
                  {titleCase(f)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Pillar">
            <Select value={form.pillar_id} onChange={(e) => set("pillar_id", e.target.value)}>
              <option value="">— None —</option>
              {lookups.pillars.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Schedule for">
            <Input type="datetime-local" value={form.scheduled_at} onChange={(e) => set("scheduled_at", e.target.value)} />
          </Field>
        </div>
        <Field label="Modeled after" hint="Which creator inspired this piece?">
          <Select value={form.creator_id} onChange={(e) => set("creator_id", e.target.value)}>
            <option value="">— None —</option>
            {lookups.creators.some((c) => c.modeling_status === "modeling") ? (
              <optgroup label="Actively modeling">
                {lookups.creators.filter((c) => c.modeling_status === "modeling").map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}{c.handle ? ` (${c.handle})` : ""}
                  </option>
                ))}
              </optgroup>
            ) : null}
            <optgroup label="Inspiration">
              {lookups.creators.filter((c) => c.modeling_status !== "modeling").map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}{c.handle ? ` (${c.handle})` : ""}
                </option>
              ))}
            </optgroup>
          </Select>
        </Field>
        <Field label="Tags">
          <TagInput value={form.tags} onChange={(v) => set("tags", v)} />
        </Field>
      </div>
    </Modal>
  );
}
