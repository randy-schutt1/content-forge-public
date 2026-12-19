"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/overlay";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea, Select, TagInput, Checkbox } from "@/components/ui/form";
import { toast } from "@/components/ui/feedback";
import { FileUploader } from "@/components/ui/file-uploader";
import { createRecord, updateRecord } from "@/server/actions/crud";
import {
  VISUAL_FRAMEWORK_TYPES,
  PRIORITY_LEVELS,
  PLATFORMS,
  PLATFORM_META,
  type Platform,
  type VisualFrameworkType,
  type Priority,
} from "@/lib/constants";
import { titleCase } from "@/lib/utils";
import type { VisualFramework } from "@/lib/types";

const DIFFICULTIES = ["easy", "medium", "hard"] as const;
type Difficulty = (typeof DIFFICULTIES)[number];

export function FrameworkFormModal({
  open,
  onClose,
  initial,
  path = "/frameworks",
}: {
  open: boolean;
  onClose: () => void;
  initial?: Partial<VisualFramework> | null;
  path?: string;
}) {
  const router = useRouter();
  const editing = Boolean(initial?.id);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: initial?.name ?? "",
    framework_type: (initial?.framework_type ?? "talking_head") as VisualFrameworkType,
    difficulty: (initial?.difficulty ?? "medium") as Difficulty,
    effort: (initial?.effort ?? "medium") as Priority,
    description: initial?.description ?? "",
    best_for: initial?.best_for ?? "",
    steps: initial?.steps ?? [],
    platform_fit: initial?.platform_fit ?? [],
    example_urls: initial?.example_urls ?? [],
    performance_score:
      initial?.performance_score != null ? String(initial.performance_score) : "",
    tags: initial?.tags ?? [],
    thumbnail_url: initial?.thumbnail_url ?? null,
  });

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  function togglePlatform(p: Platform, checked: boolean) {
    setForm((f) => ({
      ...f,
      platform_fit: checked ? [...f.platform_fit, p] : f.platform_fit.filter((x) => x !== p),
    }));
  }

  async function submit() {
    if (!form.name.trim()) {
      toast("Name is required", "error");
      return;
    }
    setSaving(true);
    const payload = {
      name: form.name,
      framework_type: form.framework_type,
      difficulty: form.difficulty,
      effort: form.effort,
      description: form.description || null,
      best_for: form.best_for || null,
      steps: form.steps,
      platform_fit: form.platform_fit,
      example_urls: form.example_urls,
      performance_score: form.performance_score.trim() ? Number(form.performance_score) : null,
      tags: form.tags,
      thumbnail_url: form.thumbnail_url,
    };
    try {
      if (editing && initial?.id) {
        await updateRecord("visual_frameworks", initial.id, payload, path);
        toast("Framework updated");
      } else {
        await createRecord("visual_frameworks", payload, path, form.name);
        toast("Framework created");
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
      title={editing ? "Edit framework" : "New framework"}
      description={
        editing
          ? "Update this reusable content format."
          : "Capture a reusable visual format you can mix into content."
      }
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={saving}>
            {saving ? "Saving…" : editing ? "Save changes" : "Create framework"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Name">
          <Input
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            placeholder="e.g. Green screen reaction"
            autoFocus
          />
        </Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Type">
            <Select
              value={form.framework_type}
              onChange={(e) => set("framework_type", e.target.value as VisualFrameworkType)}
            >
              {VISUAL_FRAMEWORK_TYPES.map((t) => (
                <option key={t} value={t}>
                  {titleCase(t)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Difficulty">
            <Select
              value={form.difficulty}
              onChange={(e) => set("difficulty", e.target.value as Difficulty)}
            >
              {DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {titleCase(d)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Effort">
            <Select value={form.effort} onChange={(e) => set("effort", e.target.value as Priority)}>
              {PRIORITY_LEVELS.map((p) => (
                <option key={p} value={p}>
                  {titleCase(p)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Description">
          <Textarea
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
            placeholder="What this format is and how it works…"
            className="min-h-20"
          />
        </Field>
        <Field label="Best for" hint="When to reach for this format.">
          <Input
            value={form.best_for}
            onChange={(e) => set("best_for", e.target.value)}
            placeholder="e.g. Reacting to news in your niche"
          />
        </Field>
        <Field label="Steps" hint="Add each step — press Enter after each.">
          <TagInput value={form.steps} onChange={(v) => set("steps", v)} />
        </Field>
        <Field label="Platform fit">
          <div className="grid grid-cols-3 gap-2">
            {PLATFORMS.map((p) => (
              <Checkbox
                key={p}
                checked={form.platform_fit.includes(p)}
                onChange={(b) => togglePlatform(p, b)}
                label={PLATFORM_META[p].label}
              />
            ))}
          </div>
        </Field>
        <Field label="Example URLs">
          <TagInput value={form.example_urls} onChange={(v) => set("example_urls", v)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Performance score" hint="0–100, optional.">
            <Input
              type="number"
              min={0}
              max={100}
              value={form.performance_score}
              onChange={(e) => set("performance_score", e.target.value)}
              placeholder="—"
            />
          </Field>
        </div>
        <Field label="Tags">
          <TagInput value={form.tags} onChange={(v) => set("tags", v)} />
        </Field>
        <FileUploader
          label="Thumbnail"
          value={form.thumbnail_url}
          onChange={(url) => set("thumbnail_url", url)}
          bucket="content-forge-assets"
          shape="wide"
        />
      </div>
    </Modal>
  );
}
