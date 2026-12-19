"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/overlay";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea, Select } from "@/components/ui/form";
import { toast } from "@/components/ui/feedback";
import { createRecord, updateRecord } from "@/server/actions/crud";
import { PLATFORMS, PLATFORM_META, type Platform } from "@/lib/constants";
import type { CreatorPost } from "@/lib/types";

export function CreatorPostModal({
  open,
  onClose,
  creatorId,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  creatorId: string;
  initial?: Partial<CreatorPost> | null;
}) {
  const router = useRouter();
  const editing = Boolean(initial?.id);
  const path = `/creators/${creatorId}`;
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: initial?.title ?? "",
    url: initial?.url ?? "",
    platform: (initial?.platform ?? "instagram") as Platform,
    views: initial?.views != null ? String(initial.views) : "",
    likes: initial?.likes != null ? String(initial.likes) : "",
    hook_text: initial?.hook_text ?? "",
    notes: initial?.notes ?? "",
  });

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }
  function num(v: string): number | null {
    const n = Number(v);
    return v.trim() === "" || Number.isNaN(n) ? null : n;
  }

  async function submit() {
    if (!form.title.trim()) {
      toast("Title is required", "error");
      return;
    }
    setSaving(true);
    const payload = {
      creator_id: creatorId,
      title: form.title,
      url: form.url || null,
      platform: form.platform,
      views: num(form.views),
      likes: num(form.likes),
      hook_text: form.hook_text || null,
      notes: form.notes || null,
    };
    try {
      if (editing && initial?.id) {
        await updateRecord("creator_posts", initial.id, payload, path);
        toast("Post updated");
      } else {
        await createRecord("creator_posts", payload, path, form.title);
        toast("Post added");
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
      title={editing ? "Edit post" : "Add post"}
      description="Save a standout post from this creator to study its structure."
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={saving}>
            {saving ? "Saving…" : editing ? "Save changes" : "Add post"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Title">
          <Input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="What the post is about…" autoFocus />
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
          <Field label="URL">
            <Input value={form.url} onChange={(e) => set("url", e.target.value)} placeholder="https://…" />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Views">
            <Input type="number" value={form.views} onChange={(e) => set("views", e.target.value)} placeholder="0" />
          </Field>
          <Field label="Likes">
            <Input type="number" value={form.likes} onChange={(e) => set("likes", e.target.value)} placeholder="0" />
          </Field>
        </div>
        <Field label="Hook">
          <Textarea value={form.hook_text} onChange={(e) => set("hook_text", e.target.value)} placeholder="The opening line that stopped the scroll…" className="min-h-16" />
        </Field>
        <Field label="Notes">
          <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Why it worked…" className="min-h-16" />
        </Field>
      </div>
    </Modal>
  );
}
