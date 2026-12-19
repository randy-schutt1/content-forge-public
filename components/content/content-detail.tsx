"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Copy,
  Save,
  Anchor,
  FileText,
  Type,
  MessageSquare,
  Hash,
  MousePointerClick,
  ShieldCheck,
  Sparkles,
  Link2,
  Trash2,
  Archive,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Textarea, Select, TagInput } from "@/components/ui/form";
import { ScoreRing } from "@/components/ui/score-ring";
import { IntegrityPill } from "@/components/ui/status";
import { PlatformBadge } from "@/components/ui/platform";
import { AutosaveIndicator, toast } from "@/components/ui/feedback";
import { FileUploader } from "@/components/ui/file-uploader";
import { Modal } from "@/components/ui/overlay";
import { Wand2, Users, Gift } from "lucide-react";
import { CreatorInsertDrawer } from "./creator-insert-drawer";
import { useAutosave } from "@/lib/hooks/use-autosave";
import { updateRecord, archiveRecord, deleteRecord, createRecord } from "@/server/actions/crud";
import { generateScript, improveHook, generateFreebie } from "@/server/actions/ai";
import {
  CONTENT_STATUSES,
  PRIORITY_LEVELS,
  PLATFORMS,
  PLATFORM_FORMATS,
  PLATFORM_META,
  INTEGRITY_STATUSES,
  FUNNEL_STATUSES,
  FUNNEL_STATUS_META,
  type Platform,
  type PlatformFormat,
} from "@/lib/constants";
import { titleCase } from "@/lib/utils";
import type { ContentItem } from "@/lib/types";
import type { Lookups, CreatorHookItem } from "@/server/queries";

type Editable = Pick<
  ContentItem,
  | "title" | "status" | "priority" | "primary_platform" | "format" | "pillar_id" | "topic_id"
  | "hook_id" | "trend_id" | "creator_id" | "visual_framework_id" | "hook_text" | "script"
  | "on_screen_text" | "caption" | "hashtags" | "cta_text" | "notes" | "integrity_status"
  | "integrity_notes" | "quality_score" | "tags" | "summary" | "thumbnail_url"
  | "cta_keyword" | "freebie_title" | "freebie_url" | "funnel_status"
>;

function fieldsFrom(item: ContentItem): Editable {
  return {
    title: item.title,
    status: item.status,
    priority: item.priority,
    primary_platform: item.primary_platform,
    format: item.format,
    pillar_id: item.pillar_id,
    topic_id: item.topic_id,
    hook_id: item.hook_id,
    trend_id: item.trend_id,
    creator_id: item.creator_id,
    visual_framework_id: item.visual_framework_id,
    hook_text: item.hook_text,
    script: item.script,
    on_screen_text: item.on_screen_text,
    caption: item.caption,
    hashtags: item.hashtags,
    cta_text: item.cta_text,
    notes: item.notes,
    integrity_status: item.integrity_status,
    integrity_notes: item.integrity_notes,
    quality_score: item.quality_score,
    tags: item.tags,
    summary: item.summary,
    thumbnail_url: item.thumbnail_url,
    cta_keyword: item.cta_keyword ?? null,
    freebie_title: item.freebie_title ?? null,
    freebie_url: item.freebie_url ?? null,
    funnel_status: item.funnel_status ?? "none",
  };
}

export function ContentDetail({
  item,
  lookups,
  creatorBank = [],
}: {
  item: ContentItem;
  lookups: Lookups;
  creatorBank?: CreatorHookItem[];
}) {
  const router = useRouter();
  const { value, update, state, flush } = useAutosave<Editable>(
    fieldsFrom(item),
    async (val) => {
      await updateRecord("content_items", item.id, val as unknown as Record<string, unknown>);
    },
    { delay: 900 },
  );

  function set<K extends keyof Editable>(k: K, v: Editable[K]) {
    update({ [k]: v } as Partial<Editable>);
  }

  const [aiBusy, setAiBusy] = useState<null | "script" | "hook" | "freebie">(null);
  const [hookVariations, setHookVariations] = useState<string[] | null>(null);
  const [insertOpen, setInsertOpen] = useState(false);
  const [freebieBody, setFreebieBody] = useState<string | null>(null);

  async function aiDraftFreebie() {
    setAiBusy("freebie");
    const res = await generateFreebie({
      title: value.title ?? "",
      hook: value.hook_text ?? undefined,
      script: value.script ?? undefined,
      notes: value.notes ?? undefined,
    });
    setAiBusy(null);
    if (res.ok) {
      update({
        freebie_title: res.data.freebieTitle,
        cta_keyword: value.cta_keyword || res.data.keyword,
        funnel_status: value.funnel_status === "none" || !value.funnel_status ? "freebie_ready" : value.funnel_status,
      } as Partial<Editable>);
      setFreebieBody(res.data.body);
      flush();
      toast("Freebie drafted");
    } else {
      toast(res.error, "error");
    }
  }

  // Every creator-drawer insert is recorded in metadata.attribution_history,
  // and sets "modeled after" when the item isn't attributed yet.
  const attributionRef = useRef<Array<Record<string, unknown>>>(
    Array.isArray(item.metadata?.attribution_history) ? [...(item.metadata.attribution_history as Array<Record<string, unknown>>)] : [],
  );
  function recordInsert(creatorId: string, inserted: "hook" | "cta" | "caption") {
    attributionRef.current = [...attributionRef.current, { creator_id: creatorId, inserted, at: new Date().toISOString() }];
    void updateRecord("content_items", item.id, {
      metadata: { ...item.metadata, attribution_history: attributionRef.current },
    });
    if (!value.creator_id) set("creator_id", creatorId);
  }

  async function aiGenerateScript() {
    setAiBusy("script");
    const res = await generateScript({
      title: value.title ?? "",
      hook: value.hook_text ?? undefined,
      notes: value.notes ?? undefined,
      platform: value.primary_platform ?? undefined,
      framework: value.visual_framework_id ? lookups.map.framework[value.visual_framework_id] : undefined,
    });
    setAiBusy(null);
    if (res.ok) {
      set("script", res.data);
      flush();
      toast("Script generated");
    } else {
      toast(res.error, "error");
    }
  }

  async function aiImproveHook() {
    if (!value.hook_text?.trim()) {
      toast("Add a hook first", "error");
      return;
    }
    setAiBusy("hook");
    const res = await improveHook({ hook: value.hook_text, context: value.title ?? undefined });
    setAiBusy(null);
    if (res.ok) setHookVariations(res.data);
    else toast(res.error, "error");
  }

  async function duplicate() {
    const { id, created_at, updated_at, ...rest } = item;
    void id; void created_at; void updated_at;
    const copy = await createRecord("content_items", { ...rest, title: `${value.title} (copy)`, status: "idea", scheduled_at: null, posted_at: null }, "/content");
    toast("Duplicated");
    router.push(`/content/${(copy as { id: string }).id}`);
  }
  async function archive() {
    await archiveRecord("content_items", item.id, "/content", value.title ?? undefined);
    toast("Archived");
    router.push("/content");
  }
  async function remove() {
    await deleteRecord("content_items", item.id, "/content");
    toast("Deleted");
    router.push("/content");
  }

  const platforms = item.platforms.map((p) => p.platform as Platform);

  return (
    <div className="flex flex-col h-full">
      {/* Sticky header */}
      <div className="sticky top-0 z-20 bg-panel/80 cf-glass border-b border-border px-4 sm:px-6 py-3">
        <div className="flex items-center gap-3 flex-wrap">
          <Link href="/content" className="h-8 w-8 rounded-lg border border-border bg-card-2 flex items-center justify-center text-muted hover:text-fg shrink-0">
            <ArrowLeft size={16} />
          </Link>
          <div className="flex items-center gap-1.5">
            {platforms.map((p) => (
              <PlatformBadge key={p} platform={p} size={22} />
            ))}
          </div>
          <span className="text-xs text-muted">Content Detail</span>
          <div className="ml-auto flex items-center gap-2">
            <AutosaveIndicator state={state} />
            {creatorBank.length > 0 ? (
              <Button variant="secondary" size="sm" onClick={() => setInsertOpen(true)}><Users size={14} /> Insert from creator</Button>
            ) : null}
            <Button variant="ghost" size="sm" onClick={duplicate}><Copy size={14} /> Duplicate</Button>
            <Button variant="primary" size="sm" onClick={() => { flush(); toast("Saved"); }}><Save size={14} /> Save</Button>
          </div>
        </div>
        <input
          value={value.title ?? ""}
          onChange={(e) => set("title", e.target.value)}
          onBlur={flush}
          className="mt-3 w-full bg-transparent text-2xl font-semibold tracking-tight text-fg placeholder:text-faint focus:outline-none"
          placeholder="Untitled content"
        />
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 max-w-[1500px] mx-auto">
          {/* Main editor */}
          <div className="xl:col-span-2 space-y-4">
            <EditorBlock
              icon={<Anchor size={15} />}
              label="Hook"
              hint="The scroll-stopping first line"
              action={
                <Button variant="subtle" size="sm" onClick={aiImproveHook} disabled={aiBusy === "hook"}>
                  <Wand2 size={13} /> {aiBusy === "hook" ? "Thinking…" : "Improve Hook"}
                </Button>
              }
            >
              <Textarea value={value.hook_text ?? ""} onChange={(e) => set("hook_text", e.target.value)} onBlur={flush} placeholder="Most businesses use AI completely backwards…" className="min-h-16" />
            </EditorBlock>

            <EditorBlock
              icon={<FileText size={15} />}
              label="Script"
              action={
                <Button variant="subtle" size="sm" onClick={aiGenerateScript} disabled={aiBusy === "script"}>
                  <Wand2 size={13} /> {aiBusy === "script" ? "Generating…" : "Generate Script"}
                </Button>
              }
            >
              <Textarea value={value.script ?? ""} onChange={(e) => set("script", e.target.value)} onBlur={flush} placeholder="Write your full script or outline…" className="min-h-48 font-mono text-[13px]" />
            </EditorBlock>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <EditorBlock icon={<Type size={15} />} label="On-Screen Text">
                <Textarea value={value.on_screen_text ?? ""} onChange={(e) => set("on_screen_text", e.target.value)} onBlur={flush} placeholder="Text overlays, captions on screen…" className="min-h-28" />
              </EditorBlock>
              <EditorBlock icon={<MessageSquare size={15} />} label="Caption">
                <Textarea value={value.caption ?? ""} onChange={(e) => set("caption", e.target.value)} onBlur={flush} placeholder="The post caption…" className="min-h-28" />
              </EditorBlock>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <EditorBlock icon={<Hash size={15} />} label="Hashtags">
                <Textarea value={value.hashtags ?? ""} onChange={(e) => set("hashtags", e.target.value)} onBlur={flush} placeholder="#ai #automation #productivity" className="min-h-20" />
              </EditorBlock>
              <EditorBlock icon={<MousePointerClick size={15} />} label="Call to Action">
                <Textarea value={value.cta_text ?? ""} onChange={(e) => set("cta_text", e.target.value)} onBlur={flush} placeholder='Comment "AGENT" and I&apos;ll send you the workflow' className="min-h-20" />
              </EditorBlock>
            </div>

            <EditorBlock icon={<FileText size={15} />} label="Notes">
              <Textarea value={value.notes ?? ""} onChange={(e) => set("notes", e.target.value)} onBlur={flush} placeholder="Private notes, reminders, ideas…" className="min-h-20" />
            </EditorBlock>
          </div>

          {/* Right rail */}
          <div className="space-y-4">
            {/* Score */}
            <Card className="p-4 flex items-center gap-4">
              <ScoreRing value={value.quality_score} size={72} label="Score" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-fg">Content Score</p>
                <p className="text-xs text-muted mt-0.5">Rate this content 0–100 based on hook strength, clarity, and fit.</p>
                <input
                  type="range" min={0} max={100} value={value.quality_score ?? 0}
                  onChange={(e) => set("quality_score", Number(e.target.value))}
                  onMouseUp={flush}
                  className="w-full mt-2 accent-[#7c5cff]"
                />
              </div>
            </Card>

            {/* Integrity */}
            <Card className="p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-semibold flex items-center gap-2"><ShieldCheck size={15} className="text-success" /> Integrity Review</p>
                <IntegrityPill status={value.integrity_status} />
              </div>
              <Field label="Status">
                <Select value={value.integrity_status} onChange={(e) => { set("integrity_status", e.target.value as typeof value.integrity_status); }}>
                  {INTEGRITY_STATUSES.map((s) => (
                    <option key={s} value={s}>{titleCase(s)}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Notes" className="mt-3">
                <Textarea value={value.integrity_notes ?? ""} onChange={(e) => set("integrity_notes", e.target.value)} onBlur={flush} placeholder="Any claims to verify? Sources needed?" className="min-h-16" />
              </Field>
            </Card>

            {/* Meta */}
            <Card className="p-4 space-y-3">
              <p className="text-sm font-semibold mb-1">Details</p>
              <FileUploader
                label="Thumbnail"
                value={value.thumbnail_url}
                onChange={(url) => {
                  set("thumbnail_url", url);
                  flush();
                }}
                bucket="content-forge-thumbnails"
                shape="wide"
              />
              <div className="grid grid-cols-2 gap-3">
                <Field label="Status">
                  <Select value={value.status} onChange={(e) => set("status", e.target.value as typeof value.status)}>
                    {CONTENT_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
                  </Select>
                </Field>
                <Field label="Priority">
                  <Select value={value.priority} onChange={(e) => set("priority", e.target.value as typeof value.priority)}>
                    {PRIORITY_LEVELS.map((p) => <option key={p} value={p}>{titleCase(p)}</option>)}
                  </Select>
                </Field>
                <Field label="Platform">
                  <Select value={value.primary_platform ?? ""} onChange={(e) => set("primary_platform", e.target.value as Platform)}>
                    {PLATFORMS.map((p) => <option key={p} value={p}>{PLATFORM_META[p].label}</option>)}
                  </Select>
                </Field>
                <Field label="Format">
                  <Select value={value.format ?? ""} onChange={(e) => set("format", e.target.value as PlatformFormat)}>
                    {PLATFORM_FORMATS.map((f) => <option key={f} value={f}>{titleCase(f)}</option>)}
                  </Select>
                </Field>
              </div>
              <Field label="Tags">
                <TagInput value={value.tags} onChange={(v) => { set("tags", v); }} />
              </Field>
            </Card>

            {/* Related */}
            <Card className="p-4 space-y-3">
              <p className="text-sm font-semibold mb-1 flex items-center gap-2"><Link2 size={15} className="text-accent" /> Related</p>
              <RelatedSelect label="Pillar" value={value.pillar_id} options={lookups.pillars} onChange={(v) => set("pillar_id", v)} />
              <RelatedSelect label="Hook" value={value.hook_id} options={lookups.hooks} onChange={(v) => set("hook_id", v)} />
              <RelatedSelect label="Trend" value={value.trend_id} options={lookups.trends} onChange={(v) => set("trend_id", v)} />
              <RelatedSelect label="Modeled after" value={value.creator_id} options={lookups.creators} onChange={(v) => set("creator_id", v)} />
              <RelatedSelect label="Visual framework" value={value.visual_framework_id} options={lookups.frameworks} onChange={(v) => set("visual_framework_id", v)} />
            </Card>

            {/* Funnel Kit — the keyword → freebie → delivery loop for this video */}
            <Card className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold flex items-center gap-2"><Gift size={15} className="text-accent" /> Funnel Kit</p>
                <span className={"text-[11px] rounded-full px-2 py-0.5 " + funnelTone(value.funnel_status)}>
                  {FUNNEL_STATUS_META[value.funnel_status ?? "none"].label}
                </span>
              </div>
              <p className="text-xs text-muted -mt-1">The one keyword people comment and the free thing it delivers. Keep it here so DMs never 404.</p>

              <Field label="Comment keyword" hint="One word, e.g. AGENT">
                <Input
                  value={value.cta_keyword ?? ""}
                  onChange={(e) => set("cta_keyword", e.target.value.replace(/\s+/g, "").toUpperCase().slice(0, 20))}
                  onBlur={flush}
                  placeholder="AGENT"
                />
              </Field>
              <Field label="Freebie">
                <Input value={value.freebie_title ?? ""} onChange={(e) => set("freebie_title", e.target.value)} onBlur={flush} placeholder="e.g. The 5-prompt AI audit checklist" />
              </Field>
              <Field label="Freebie link" hint="What the auto-DM / GoHighLevel sends">
                <Input value={value.freebie_url ?? ""} onChange={(e) => set("freebie_url", e.target.value)} onBlur={flush} placeholder="https://…" />
              </Field>
              <div className="flex items-center gap-2">
                <Button variant="subtle" size="sm" onClick={aiDraftFreebie} disabled={aiBusy === "freebie"}>
                  <Wand2 size={13} /> {aiBusy === "freebie" ? "Drafting…" : "Draft freebie"}
                </Button>
                {freebieBody ? (
                  <Button variant="ghost" size="sm" onClick={() => setFreebieBody(freebieBody)}>View draft</Button>
                ) : null}
              </div>
              <Field label="Funnel status">
                <Select value={value.funnel_status ?? "none"} onChange={(e) => { set("funnel_status", e.target.value as typeof value.funnel_status); flush(); }}>
                  {FUNNEL_STATUSES.map((s) => <option key={s} value={s}>{FUNNEL_STATUS_META[s].label}</option>)}
                </Select>
              </Field>
              <div className="space-y-1 pt-1 border-t border-border">
                <FunnelCheck done={Boolean(value.cta_keyword)} label="Keyword set" />
                <FunnelCheck done={Boolean(value.freebie_title)} label="Freebie created" />
                <FunnelCheck done={Boolean(value.freebie_url)} label="Delivery link ready" />
                <FunnelCheck done={/\bcomment\b/i.test((value.cta_text ?? "") + (value.caption ?? "")) || Boolean(value.cta_keyword && (value.script ?? "").toUpperCase().includes((value.cta_keyword ?? "").toUpperCase()))} label="CTA in script/caption" />
              </div>
            </Card>

            {/* Danger / quick actions */}
            <Card className="p-4">
              <p className="text-sm font-semibold mb-3 flex items-center gap-2"><Sparkles size={15} className="text-accent" /> Quick Actions</p>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" size="sm" onClick={archive}><Archive size={14} /> Archive</Button>
                <Button variant="danger" size="sm" onClick={remove}><Trash2 size={14} /> Delete</Button>
              </div>
            </Card>
          </div>
        </div>
      </div>

      <Modal
        open={hookVariations !== null}
        onClose={() => setHookVariations(null)}
        title="Improved hook variations"
        description="Pick one to replace your current hook."
        size="md"
      >
        <div className="space-y-2">
          {(hookVariations ?? []).map((v, i) => (
            <button
              key={i}
              onClick={() => { set("hook_text", v); flush(); setHookVariations(null); toast("Hook updated"); }}
              className="w-full text-left rounded-lg border border-border bg-card-2 px-3 py-2.5 text-sm text-fg hover:border-accent/40 transition-colors"
            >
              {v}
            </button>
          ))}
          {hookVariations?.length === 0 ? <p className="text-sm text-faint">No variations returned.</p> : null}
        </div>
      </Modal>

      <Modal
        open={freebieBody !== null}
        onClose={() => setFreebieBody(null)}
        title={value.freebie_title ?? "Freebie draft"}
        description="Copy this into your resource, then paste the link above so the auto-DM can deliver it."
        size="lg"
      >
        <div className="space-y-3">
          <div className="rounded-lg bg-card-2 border border-border p-3 text-sm text-fg whitespace-pre-wrap max-h-[50vh] overflow-y-auto leading-relaxed">
            {freebieBody}
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => { navigator.clipboard?.writeText(freebieBody ?? ""); toast("Copied"); }}
          >
            <Copy size={14} /> Copy freebie
          </Button>
        </div>
      </Modal>

      <CreatorInsertDrawer
        open={insertOpen}
        onClose={() => setInsertOpen(false)}
        bank={creatorBank}
        onUseHook={(t, cid) => { set("hook_text", t); recordInsert(cid, "hook"); flush(); toast("Hook inserted"); }}
        onUseCta={(t, cid) => { set("cta_text", t); recordInsert(cid, "cta"); flush(); toast("CTA inserted"); }}
        onUseCaption={(t, cid) => { set("caption", t); recordInsert(cid, "caption"); flush(); toast("Caption inserted"); }}
      />
    </div>
  );
}

function funnelTone(status: string | null | undefined): string {
  switch (status) {
    case "live": return "bg-success/15 text-success";
    case "automation_wired": return "bg-info/15 text-info";
    case "freebie_ready": return "bg-warning/15 text-warning";
    default: return "bg-card-2 text-faint";
  }
}

function FunnelCheck({ done, label }: { done: boolean; label: string }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className={"h-4 w-4 rounded-full flex items-center justify-center shrink-0 " + (done ? "bg-success/20 text-success" : "bg-card-2 text-faint border border-border")}>
        {done ? "✓" : ""}
      </span>
      <span className={done ? "text-fg" : "text-faint"}>{label}</span>
    </div>
  );
}

function EditorBlock({ icon, label, hint, children, action }: { icon: React.ReactNode; label: string; hint?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2 mb-2.5">
        <span className="text-faint">{icon}</span>
        <span className="text-sm font-semibold text-fg">{label}</span>
        {hint ? <span className="text-xs text-faint">· {hint}</span> : null}
        {action ? <span className="ml-auto">{action}</span> : null}
      </div>
      {children}
    </Card>
  );
}

function RelatedSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string | null;
  options: { id: string; label: string }[];
  onChange: (v: string | null) => void;
}) {
  return (
    <Field label={label}>
      <Select value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">— None —</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </Select>
    </Field>
  );
}
