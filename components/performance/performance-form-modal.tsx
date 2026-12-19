"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/overlay";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea, Select } from "@/components/ui/form";
import { toast } from "@/components/ui/feedback";
import { createRecord, updateRecord } from "@/server/actions/crud";
import {
  PLATFORMS,
  PLATFORM_FORMATS,
  PLATFORM_META,
  type Platform,
  type PlatformFormat,
} from "@/lib/constants";
import { titleCase } from "@/lib/utils";
import type { PerformanceMetric } from "@/lib/types";

const NUMBER_FIELDS = [
  { key: "views", label: "Views" },
  { key: "likes", label: "Likes" },
  { key: "comments", label: "Comments" },
  { key: "shares", label: "Shares" },
  { key: "saves", label: "Saves" },
  { key: "clicks", label: "Clicks" },
  { key: "leads", label: "Leads" },
  { key: "dms", label: "DMs" },
  { key: "followers_gained", label: "Followers gained" },
  { key: "watch_time_seconds", label: "Watch time (sec)" },
] as const;

type NumberKey = (typeof NUMBER_FIELDS)[number]["key"];

export function PerformanceFormModal({
  open,
  onClose,
  initial,
  path = "/performance",
}: {
  open: boolean;
  onClose: () => void;
  initial?: Partial<PerformanceMetric> | null;
  path?: string;
}) {
  const router = useRouter();
  const editing = Boolean(initial?.id);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: initial?.title ?? "",
    platform: (initial?.platform ?? "instagram") as Platform,
    format: (initial?.format ?? "") as PlatformFormat | "",
    post_url: initial?.post_url ?? "",
    posted_at: initial?.posted_at ? initial.posted_at.slice(0, 16) : "",
    hook_text: initial?.hook_text ?? "",
    engagement_rate: initial?.engagement_rate != null ? String(initial.engagement_rate) : "",
  });

  const [numbers, setNumbers] = useState<Record<NumberKey, string>>(() => {
    const seed = {} as Record<NumberKey, string>;
    for (const f of NUMBER_FIELDS) {
      const v = (initial as Partial<PerformanceMetric> | undefined)?.[f.key];
      seed[f.key] = v != null ? String(v) : "";
    }
    return seed;
  });

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }
  function setNum(k: NumberKey, v: string) {
    setNumbers((n) => ({ ...n, [k]: v }));
  }

  async function submit() {
    if (!form.title.trim()) {
      toast("Title is required", "error");
      return;
    }
    setSaving(true);

    const numericPayload: Record<string, number | null> = {};
    for (const f of NUMBER_FIELDS) {
      const raw = numbers[f.key].trim();
      if (f.key === "watch_time_seconds") {
        numericPayload[f.key] = raw ? Number(raw) : null;
      } else {
        numericPayload[f.key] = raw ? Number(raw) : 0;
      }
    }

    const payload = {
      title: form.title,
      platform: form.platform || null,
      format: form.format || null,
      post_url: form.post_url || null,
      posted_at: form.posted_at ? new Date(form.posted_at).toISOString() : null,
      hook_text: form.hook_text || null,
      engagement_rate: form.engagement_rate.trim() ? Number(form.engagement_rate) : null,
      ...numericPayload,
    };

    try {
      if (editing && initial?.id) {
        await updateRecord("performance_metrics", initial.id, payload, path);
        toast("Result updated");
      } else {
        await createRecord("performance_metrics", payload, path, form.title);
        toast("Result added");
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
      title={editing ? "Edit result" : "Add result"}
      description="Manually log how a post performed. No external accounts required."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={saving}>
            {saving ? "Saving…" : editing ? "Save changes" : "Add result"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Title">
          <Input
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            placeholder="e.g. 3 AI mistakes most founders make"
            autoFocus
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Platform">
            <Select value={form.platform} onChange={(e) => set("platform", e.target.value as Platform)}>
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {PLATFORM_META[p].label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Format">
            <Select
              value={form.format}
              onChange={(e) => set("format", e.target.value as PlatformFormat | "")}
            >
              <option value="">— None —</option>
              {PLATFORM_FORMATS.map((f) => (
                <option key={f} value={f}>
                  {titleCase(f)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Post URL">
            <Input
              value={form.post_url}
              onChange={(e) => set("post_url", e.target.value)}
              placeholder="https://…"
            />
          </Field>
          <Field label="Posted at">
            <Input
              type="datetime-local"
              value={form.posted_at}
              onChange={(e) => set("posted_at", e.target.value)}
            />
          </Field>
        </div>
        <Field label="Hook">
          <Textarea
            value={form.hook_text}
            onChange={(e) => set("hook_text", e.target.value)}
            placeholder="The opening line you used…"
            className="min-h-16"
          />
        </Field>

        <div>
          <p className="text-xs font-semibold text-fg uppercase tracking-wide mb-2">Metrics</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {NUMBER_FIELDS.map((f) => (
              <Field key={f.key} label={f.label}>
                <Input
                  type="number"
                  min={0}
                  value={numbers[f.key]}
                  onChange={(e) => setNum(f.key, e.target.value)}
                  placeholder="0"
                />
              </Field>
            ))}
            <Field label="Engagement rate (%)">
              <Input
                type="number"
                min={0}
                step="0.1"
                value={form.engagement_rate}
                onChange={(e) => set("engagement_rate", e.target.value)}
                placeholder="—"
              />
            </Field>
          </div>
        </div>
      </div>
    </Modal>
  );
}
