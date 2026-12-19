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
  PLATFORMS,
  PLATFORM_META,
  PRIORITY_LEVELS,
  MODELING_STATUSES,
  MODELING_STATUS_META,
  type Platform,
  type Priority,
  type ModelingStatus,
} from "@/lib/constants";
import { titleCase } from "@/lib/utils";
import type { Creator, CreatorPlatformLink } from "@/lib/types";

const STATUSES = ["watching", "favorite", "high_priority", "archived"] as const;
type CreatorStatus = (typeof STATUSES)[number];

export function CreatorFormModal({
  open,
  onClose,
  initial,
  path = "/creators",
}: {
  open: boolean;
  onClose: () => void;
  initial?: Partial<Creator> | null;
  path?: string;
}) {
  const router = useRouter();
  const editing = Boolean(initial?.id);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: initial?.name ?? "",
    handle: initial?.handle ?? "",
    niche: initial?.niche ?? "",
    primary_platform: (initial?.primary_platform ?? "instagram") as Platform,
    status: (initial?.status ?? "watching") as CreatorStatus,
    modeling_status: (initial?.modeling_status ?? "inspiration") as ModelingStatus,
    priority: (initial?.priority ?? "medium") as Priority,
    followers: initial?.followers != null ? String(initial.followers) : "",
    avg_views: initial?.avg_views != null ? String(initial.avg_views) : "",
    engagement_rate: initial?.engagement_rate != null ? String(initial.engagement_rate) : "",
    bio: initial?.bio ?? "",
    notes: initial?.notes ?? "",
    tags: initial?.tags ?? [],
    common_hooks: initial?.common_hooks ?? [],
    common_formats: initial?.common_formats ?? [],
    content_pillars: initial?.content_pillars ?? [],
    platforms: (initial?.platforms ?? []).map((p) => p.platform) as Platform[],
    avatar_url: initial?.avatar_url ?? null,
  });

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  function togglePlatform(p: Platform, on: boolean) {
    setForm((f) => ({
      ...f,
      platforms: on ? [...new Set([...f.platforms, p])] : f.platforms.filter((x) => x !== p),
    }));
  }

  function num(v: string): number | null {
    const n = Number(v);
    return v.trim() === "" || Number.isNaN(n) ? null : n;
  }

  async function submit() {
    if (!form.name.trim()) {
      toast("Name is required", "error");
      return;
    }
    setSaving(true);
    const platforms: CreatorPlatformLink[] = form.platforms.map((platform) => ({ platform }));
    const payload = {
      name: form.name,
      handle: form.handle || null,
      niche: form.niche || null,
      primary_platform: form.primary_platform,
      status: form.status,
      modeling_status: form.modeling_status,
      priority: form.priority,
      followers: num(form.followers),
      avg_views: num(form.avg_views),
      engagement_rate: num(form.engagement_rate),
      bio: form.bio || null,
      notes: form.notes || null,
      tags: form.tags,
      common_hooks: form.common_hooks,
      common_formats: form.common_formats,
      content_pillars: form.content_pillars,
      platforms,
      avatar_url: form.avatar_url,
    };
    try {
      if (editing && initial?.id) {
        await updateRecord("creators", initial.id, payload, path);
        toast("Creator updated");
      } else {
        await createRecord("creators", payload, path, form.name);
        toast("Creator added");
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
      title={editing ? "Edit creator" : "Add creator"}
      description={
        editing ? "Update this creator's details and strategy notes." : "Track a new creator and the patterns that make their content work."
      }
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={saving}>
            {saving ? "Saving…" : editing ? "Save changes" : "Add creator"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-4">
          <FileUploader
            label="Avatar"
            value={form.avatar_url}
            onChange={(url) => set("avatar_url", url)}
            bucket="content-forge-assets"
            shape="avatar"
          />
          <div className="grid grid-cols-2 gap-3 flex-1">
            <Field label="Name">
              <Input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Alex Hormozi" autoFocus />
            </Field>
            <Field label="Handle">
              <Input value={form.handle} onChange={(e) => set("handle", e.target.value)} placeholder="@handle" />
            </Field>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Niche">
            <Input value={form.niche} onChange={(e) => set("niche", e.target.value)} placeholder="e.g. Business" />
          </Field>
          <Field label="Primary platform">
            <Select value={form.primary_platform} onChange={(e) => set("primary_platform", e.target.value as Platform)}>
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {PLATFORM_META[p].label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={form.status} onChange={(e) => set("status", e.target.value as CreatorStatus)}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {titleCase(s)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Modeling" hint="Actively modeling their style, or just inspiration?">
            <Select value={form.modeling_status} onChange={(e) => set("modeling_status", e.target.value as ModelingStatus)}>
              {MODELING_STATUSES.map((m) => (
                <option key={m} value={m}>
                  {MODELING_STATUS_META[m].label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-4 gap-3">
          <Field label="Priority">
            <Select value={form.priority} onChange={(e) => set("priority", e.target.value as Priority)}>
              {PRIORITY_LEVELS.map((p) => (
                <option key={p} value={p}>
                  {titleCase(p)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Followers">
            <Input type="number" value={form.followers} onChange={(e) => set("followers", e.target.value)} placeholder="0" />
          </Field>
          <Field label="Avg views">
            <Input type="number" value={form.avg_views} onChange={(e) => set("avg_views", e.target.value)} placeholder="0" />
          </Field>
          <Field label="Engagement %">
            <Input type="number" value={form.engagement_rate} onChange={(e) => set("engagement_rate", e.target.value)} placeholder="0" />
          </Field>
        </div>
        <Field label="Platforms" hint="Where this creator publishes.">
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {PLATFORMS.map((p) => (
              <Checkbox
                key={p}
                checked={form.platforms.includes(p)}
                onChange={(v) => togglePlatform(p, v)}
                label={PLATFORM_META[p].label}
              />
            ))}
          </div>
        </Field>
        <Field label="Bio">
          <Textarea value={form.bio} onChange={(e) => set("bio", e.target.value)} placeholder="Who they are and what they're known for…" className="min-h-16" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Content pillars">
            <TagInput value={form.content_pillars} onChange={(v) => set("content_pillars", v)} />
          </Field>
          <Field label="Common formats">
            <TagInput value={form.common_formats} onChange={(v) => set("common_formats", v)} />
          </Field>
        </div>
        <Field label="Common hooks">
          <TagInput value={form.common_hooks} onChange={(v) => set("common_hooks", v)} />
        </Field>
        <Field label="Tags">
          <TagInput value={form.tags} onChange={(v) => set("tags", v)} />
        </Field>
        <Field label="Notes">
          <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Strategy observations, why they inspire you…" className="min-h-16" />
        </Field>
      </div>
    </Modal>
  );
}
