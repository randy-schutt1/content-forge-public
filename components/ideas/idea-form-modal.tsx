"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/overlay";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea, Select, TagInput } from "@/components/ui/form";
import { toast } from "@/components/ui/feedback";
import { createRecord, updateRecord } from "@/server/actions/crud";
import { ToolSelect } from "@/components/ui/tool-select";
import { UNIFIED_STATUSES, CONTENT_STATUS_META, SERIES_LANES } from "@/lib/constants";
import type { Lookups } from "@/server/queries";
import type { ContentIdea } from "@/lib/types";

export function IdeaFormModal({
  open,
  onClose,
  lookups,
  initial,
  path = "/ideas",
}: {
  open: boolean;
  onClose: () => void;
  lookups: Lookups;
  initial?: Partial<ContentIdea> | null;
  path?: string;
}) {
  const router = useRouter();
  const editing = Boolean(initial?.id);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: initial?.title ?? "",
    angle: initial?.angle ?? "",
    talking_points: initial?.talking_points ?? "",
    season: initial?.season ?? "",
    series_lane: initial?.series_lane ?? "",
    subtopic_type: initial?.subtopic_type ?? "",
    quran_anchors: initial?.quran_anchors ?? "",
    hadith_anchors: initial?.hadith_anchors ?? "",
    suggested_format: initial?.suggested_format ?? "",
    status: initial?.status ?? "backlog",
    tool: initial?.tool ?? "",
    pillar_id: initial?.pillar_id ?? "",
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
      pillar_id: form.pillar_id || null,
      series_lane: form.series_lane || null,
    };
    try {
      if (editing && initial?.id) {
        await updateRecord("content_ideas", initial.id, payload, path);
        toast("Idea updated");
      } else {
        await createRecord("content_ideas", { ...payload, source: "manual" }, path, form.title);
        toast("Idea added");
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
      title={editing ? "Edit idea" : "New idea"}
      description={editing ? "Update this idea." : "Add a video idea to your library."}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={submit} disabled={saving}>
            {saving ? "Saving…" : editing ? "Save changes" : "Add idea"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Title">
          <Input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. What Are Angels?" autoFocus />
        </Field>
        <Field label="Angle / description">
          <Textarea value={form.angle} onChange={(e) => set("angle", e.target.value)} placeholder="The specific angle for this video…" className="min-h-16" />
        </Field>
        <Field label="Key talking points">
          <Textarea value={form.talking_points} onChange={(e) => set("talking_points", e.target.value)} className="min-h-16" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Season / grouping">
            <Input value={form.season} onChange={(e) => set("season", e.target.value)} placeholder="e.g. 03 Angels" />
          </Field>
          <Field label="Series lane">
            <Select value={form.series_lane} onChange={(e) => set("series_lane", e.target.value)}>
              <option value="">— None —</option>
              {SERIES_LANES.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Subtopic type">
            <Input value={form.subtopic_type} onChange={(e) => set("subtopic_type", e.target.value)} placeholder="e.g. Foundation" />
          </Field>
          <Field label="Suggested format">
            <Input value={form.suggested_format} onChange={(e) => set("suggested_format", e.target.value)} placeholder="e.g. Short teaching" />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Qur'an anchors">
            <Input value={form.quran_anchors} onChange={(e) => set("quran_anchors", e.target.value)} placeholder="e.g. Q66:6; Q21:26-27" />
          </Field>
          <Field label="Hadith / Seerah anchors">
            <Input value={form.hadith_anchors} onChange={(e) => set("hadith_anchors", e.target.value)} />
          </Field>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Status">
            <Select value={form.status} onChange={(e) => set("status", e.target.value as typeof form.status)}>
              {UNIFIED_STATUSES.map((s) => (
                <option key={s} value={s}>{CONTENT_STATUS_META[s].label}</option>
              ))}
            </Select>
          </Field>
          <Field label="Tool">
            <ToolSelect
              entity="content_ideas"
              variant="field"
              autoSave={false}
              value={form.tool || null}
              onChange={(t) => set("tool", t ?? "")}
            />
          </Field>
          <Field label="Pillar">
            <Select value={form.pillar_id} onChange={(e) => set("pillar_id", e.target.value)}>
              <option value="">— None —</option>
              {lookups.pillars.map((p) => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Tags">
          <TagInput value={form.tags} onChange={(v) => set("tags", v)} />
        </Field>
      </div>
    </Modal>
  );
}
