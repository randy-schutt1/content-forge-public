"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/overlay";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea, Select, TagInput, Checkbox, Switch } from "@/components/ui/form";
import { toast } from "@/components/ui/feedback";
import { createRecord, updateRecord } from "@/server/actions/crud";
import {
  HOOK_TYPES,
  EMOTIONAL_DRIVERS,
  PLATFORMS,
  PLATFORM_META,
  type Platform,
} from "@/lib/constants";
import { titleCase } from "@/lib/utils";
import type { Lookups } from "@/server/queries";
import type { Hook } from "@/lib/types";

export function HookFormModal({
  open,
  onClose,
  lookups,
  initial,
  path = "/hooks",
}: {
  open: boolean;
  onClose: () => void;
  lookups: Lookups;
  initial?: Partial<Hook> | null;
  path?: string;
}) {
  const router = useRouter();
  const editing = Boolean(initial?.id);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: initial?.title ?? "",
    hook_type: initial?.hook_type ?? "curiosity",
    emotional_driver: initial?.emotional_driver ?? "",
    platform_fit: initial?.platform_fit ?? ([] as Platform[]),
    description: initial?.description ?? "",
    examples: initial?.examples ?? [],
    variations: initial?.variations ?? [],
    notes: initial?.notes ?? "",
    favorite: initial?.favorite ?? false,
    pillar_id: initial?.pillar_id ?? "",
    tags: initial?.tags ?? [],
    creator_id: initial?.creator_id ?? "",
    example_cta: initial?.example_cta ?? "",
    example_caption: initial?.example_caption ?? "",
    source_url: initial?.source_url ?? "",
  });

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  function togglePlatform(p: Platform) {
    setForm((f) => ({
      ...f,
      platform_fit: f.platform_fit.includes(p)
        ? f.platform_fit.filter((x) => x !== p)
        : [...f.platform_fit, p],
    }));
  }

  async function submit() {
    if (!form.title.trim()) {
      toast("Hook text is required", "error");
      return;
    }
    setSaving(true);
    const payload = {
      ...form,
      emotional_driver: form.emotional_driver || null,
      description: form.description || null,
      notes: form.notes || null,
      pillar_id: form.pillar_id || null,
      creator_id: form.creator_id || null,
      example_cta: form.example_cta || null,
      example_caption: form.example_caption || null,
      source_url: form.source_url || null,
      source: form.creator_id ? "creator_import" : initial?.source ?? "curated",
    };
    try {
      if (editing && initial?.id) {
        await updateRecord("hooks", initial.id, payload, path);
        toast("Hook updated");
      } else {
        await createRecord("hooks", payload, path, form.title);
        toast("Hook created");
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
      title={editing ? "Edit hook" : "New hook"}
      description={editing ? "Refine this reusable hook." : "Add a high-performing hook you can reuse and customize."}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={saving}>
            {saving ? "Saving…" : editing ? "Save changes" : "Create hook"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Hook text">
          <Textarea
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            placeholder="e.g. Most people use AI completely backwards…"
            className="min-h-20"
            autoFocus
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Hook type">
            <Select value={form.hook_type} onChange={(e) => set("hook_type", e.target.value as typeof form.hook_type)}>
              {HOOK_TYPES.map((h) => (
                <option key={h} value={h}>
                  {titleCase(h)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Emotional driver">
            <Select value={form.emotional_driver} onChange={(e) => set("emotional_driver", e.target.value)}>
              <option value="">— None —</option>
              {EMOTIONAL_DRIVERS.map((d) => (
                <option key={d} value={d}>
                  {titleCase(d)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Platform fit">
          <div className="flex flex-wrap gap-x-4 gap-y-2 rounded-lg border border-border bg-card-2 p-3">
            {PLATFORMS.map((p) => (
              <Checkbox
                key={p}
                checked={form.platform_fit.includes(p)}
                onChange={() => togglePlatform(p)}
                label={PLATFORM_META[p].label}
              />
            ))}
          </div>
        </Field>
        <Field label="Description">
          <Textarea
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
            placeholder="When and why this hook works…"
            className="min-h-16"
          />
        </Field>
        <Field label="Examples / how I've used it">
          <TagInput value={form.examples} onChange={(v) => set("examples", v)} placeholder="Add an example and press Enter" />
        </Field>
        <Field label="Variations">
          <TagInput value={form.variations} onChange={(v) => set("variations", v)} placeholder="Add a variation and press Enter" />
        </Field>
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
          <Field label="Tags">
            <TagInput value={form.tags} onChange={(v) => set("tags", v)} />
          </Field>
        </div>
        <Field label="Studied creator" hint="Tag this hook to a creator you're modeling (Cooper, Mariah…) so it can be filtered and inserted while drafting.">
          <Select value={form.creator_id} onChange={(e) => set("creator_id", e.target.value)}>
            <option value="">— None (my own hook) —</option>
            {lookups.creators.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
        {form.creator_id ? (
          <div className="space-y-4 rounded-lg border border-border/60 bg-card-2/40 p-3">
            <Field label="Their CTA">
              <Textarea value={form.example_cta} onChange={(e) => set("example_cta", e.target.value)} placeholder="The full call-to-action they paired with this hook…" className="min-h-14" />
            </Field>
            <Field label="Their caption">
              <Textarea value={form.example_caption} onChange={(e) => set("example_caption", e.target.value)} className="min-h-14" />
            </Field>
            <Field label="Source URL">
              <Input value={form.source_url} onChange={(e) => set("source_url", e.target.value)} placeholder="https://www.instagram.com/p/…" />
            </Field>
          </div>
        ) : null}
        <Field label="Notes">
          <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} className="min-h-16" />
        </Field>
        <div className="flex items-center gap-2.5 pt-1">
          <Switch checked={form.favorite} onChange={(v) => set("favorite", v)} />
          <span className="text-sm text-fg">Mark as favorite</span>
        </div>
      </div>
    </Modal>
  );
}
