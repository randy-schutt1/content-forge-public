"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Plus,
  Pencil,
  MoreHorizontal,
  Megaphone,
  CalendarRange,
  Tag,
  ListChecks,
  Target,
  CheckCircle2,
  Circle,
  Layers,
  Hash,
  Clapperboard,
  FileText,
  Lightbulb,
  X,
} from "lucide-react";
import { PageContainer } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PlatformRow } from "@/components/ui/platform";
import { ContentStatusPill } from "@/components/ui/status";
import { ToolSelect } from "@/components/ui/tool-select";
import { Dropdown, MenuItem, Modal } from "@/components/ui/overlay";
import { EmptyState, Progress, toast } from "@/components/ui/feedback";
import { Field, Input, Textarea, Select, Checkbox } from "@/components/ui/form";
import { AddToCampaignDrawer } from "./add-to-campaign-drawer";
import { createRecord, updateRecord } from "@/server/actions/crud";
import {
  CAMPAIGN_STATUSES,
  PLATFORMS,
  PLATFORM_META,
  CONTENT_STATUS_META,
  toolTone,
  type CampaignStatus,
  type ContentStatus,
  type Platform,
  type BadgeTone,
} from "@/lib/constants";
import { titleCase } from "@/lib/utils";
import { format } from "date-fns";
import type { Campaign, ContentItem, ContentIdea } from "@/lib/types";
import type { Lookups } from "@/server/queries";

const STATUS_TONE: Record<CampaignStatus, BadgeTone> = {
  planning: "violet",
  active: "green",
  paused: "amber",
  completed: "blue",
  archived: "neutral",
};

const POSTED_STATUSES: ContentStatus[] = ["posted", "reviewed", "repurposed"];

const CHECKLIST = [
  "Define the campaign goal and offer",
  "Plan the content + ideas in the campaign",
  "Write hooks for each post",
  "Schedule posts across the timeline",
  "Prepare the lead-capture mechanism",
  "Review for brand voice & integrity",
];

function fmt(d: string | null) {
  return d ? format(new Date(d), "MMM d, yyyy") : null;
}

/** Status label/tone with a safe fallback for any legacy value. */
function statusMeta(s: string) {
  return CONTENT_STATUS_META[s as keyof typeof CONTENT_STATUS_META] ?? { label: titleCase(s), tone: "neutral" as const, dot: "#7c5cff" };
}

/** Build draft notes from an idea's fields (mirrors the Idea Library promote). */
function ideaNotes(idea: ContentIdea) {
  return [
    idea.talking_points,
    idea.quran_anchors ? `Qur'an anchors: ${idea.quran_anchors}` : "",
    idea.hadith_anchors ? `Hadith / Seerah anchors: ${idea.hadith_anchors}` : "",
    idea.source_priority ? `Source priority: ${idea.source_priority}` : "",
    idea.authenticity_note ? `Authenticity / caution: ${idea.authenticity_note}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function CampaignBuilder({
  campaign: initialCampaign,
  items: initialItems,
  ideas: initialIdeas,
  lookups,
}: {
  campaign: Campaign;
  items: ContentItem[];
  ideas: ContentIdea[];
  lookups: Lookups;
}) {
  const router = useRouter();
  const path = `/campaigns/${initialCampaign.id}`;
  const [campaign, setCampaign] = useState(initialCampaign);
  const [items, setItems] = useState(initialItems);
  const [ideas, setIdeas] = useState(initialIdeas);
  const [editOpen, setEditOpen] = useState(false);
  const [drawer, setDrawer] = useState<{ open: boolean; entity: "content_items" | "content_ideas" }>({
    open: false,
    entity: "content_items",
  });

  const offerName = campaign.offer_id ? lookups.offers.find((o) => o.id === campaign.offer_id)?.label ?? null : null;
  const pillarName = campaign.pillar_id ? lookups.pillars.find((p) => p.id === campaign.pillar_id)?.label ?? null : null;
  const topicName = campaign.topic_id ? lookups.topics.find((t) => t.id === campaign.topic_id)?.label ?? null : null;
  const frameworkName = campaign.visual_framework_id
    ? lookups.frameworks.find((f) => f.id === campaign.visual_framework_id)?.label ?? null
    : null;

  const memberCount = items.length + ideas.length;
  const postedCount = items.filter((i) => POSTED_STATUSES.includes(i.status)).length;

  const statusMix = useMemo(() => {
    const c: Record<string, number> = {};
    for (const r of [...items, ...ideas]) c[r.status] = (c[r.status] ?? 0) + 1;
    return Object.entries(c).sort((a, b) => b[1] - a[1]);
  }, [items, ideas]);

  const toolMix = useMemo(() => {
    const c: Record<string, number> = {};
    for (const r of [...items, ...ideas]) if (r.tool) c[r.tool] = (c[r.tool] ?? 0) + 1;
    return Object.entries(c).sort((a, b) => b[1] - a[1]);
  }, [items, ideas]);

  async function removeFromCampaign(entity: "content_items" | "content_ideas", id: string) {
    if (entity === "content_items") setItems((prev) => prev.filter((r) => r.id !== id));
    else setIdeas((prev) => prev.filter((r) => r.id !== id));
    try {
      await updateRecord(entity, id, { campaign_id: null }, path);
      toast("Removed from campaign");
      router.refresh();
    } catch {
      toast("Could not remove — refresh", "error");
    }
  }

  async function promoteIdea(idea: ContentIdea) {
    setIdeas((prev) => prev.filter((r) => r.id !== idea.id));
    try {
      const row = (await createRecord(
        "content_items",
        {
          title: idea.title,
          status: "drafting",
          priority: "medium",
          primary_platform: "instagram",
          format: "instagram_reel",
          platforms: [{ platform: "instagram", format: "instagram_reel" }],
          pillar_id: idea.pillar_id,
          creator_id: idea.creator_id,
          tool: idea.tool,
          campaign_id: campaign.id,
          summary: idea.angle,
          notes: ideaNotes(idea),
          tags: ["from-idea"],
          metadata: { idea_id: idea.id, episode_code: idea.episode_code },
        },
        path,
        idea.title,
      )) as ContentItem;
      // Hand campaign membership to the new item so it doesn't show as both.
      await updateRecord("content_ideas", idea.id, { status: "drafting", campaign_id: null }, path);
      setItems((prev) => [row, ...prev]);
      toast("Promoted to draft");
      router.refresh();
    } catch {
      setIdeas((prev) => [idea, ...prev]); // roll back
      toast("Could not promote idea", "error");
    }
  }

  function onAdded(rows: (ContentItem | ContentIdea)[]) {
    if (drawer.entity === "content_items") {
      const ids = new Set(items.map((i) => i.id));
      setItems((prev) => [...(rows as ContentItem[]).filter((r) => !ids.has(r.id)), ...prev]);
    } else {
      const ids = new Set(ideas.map((i) => i.id));
      setIdeas((prev) => [...(rows as ContentIdea[]).filter((r) => !ids.has(r.id)), ...prev]);
    }
    router.refresh();
  }

  const range = [fmt(campaign.start_date), fmt(campaign.end_date)].filter(Boolean).join(" – ");
  const target = campaign.target_posts ?? 0;
  const postsProgress = target > 0 ? (items.length / target) * 100 : 0;

  return (
    <PageContainer>
      <Link href="/campaigns" className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-fg">
        <ArrowLeft size={14} /> Back to campaigns
      </Link>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-4">
        {/* Left + Center */}
        <div className="space-y-4 min-w-0">
          {/* Header card */}
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <Megaphone size={16} className="text-accent" />
                  <h1 className="text-lg font-semibold text-fg truncate">{campaign.name}</h1>
                  <Badge tone={STATUS_TONE[campaign.status]}>{titleCase(campaign.status)}</Badge>
                </div>
                {campaign.goal ? <p className="text-sm text-muted">{campaign.goal}</p> : null}
              </div>
              <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
                <Pencil size={14} /> Edit
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-4 text-xs text-muted">
              {range ? <span className="flex items-center gap-1.5"><CalendarRange size={13} /> {range}</span> : null}
              {offerName ? <span className="flex items-center gap-1.5"><Tag size={13} /> {offerName}</span> : null}
              {pillarName ? <span className="flex items-center gap-1.5"><Layers size={13} /> {pillarName}</span> : null}
              {topicName ? <span className="flex items-center gap-1.5"><Hash size={13} /> {topicName}</span> : null}
              {campaign.target_posts != null ? <span className="flex items-center gap-1.5"><ListChecks size={13} /> {campaign.target_posts} posts</span> : null}
              {campaign.target_leads != null ? <span className="flex items-center gap-1.5"><Target size={13} /> {campaign.target_leads} leads</span> : null}
            </div>
            {campaign.platforms.length ? (
              <div className="mt-3"><PlatformRow platforms={campaign.platforms} size={18} max={6} /></div>
            ) : null}
            {frameworkName ? (
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-accent/30 bg-accent/10 px-3 py-2 text-xs">
                <Clapperboard size={14} className="text-accent shrink-0" />
                <span className="text-faint">Visual framework</span>
                <span className="font-medium text-fg">{frameworkName}</span>
              </div>
            ) : null}
          </Card>

          {/* Content in production */}
          <Card>
            <CardHeader>
              <CardTitle>Content in production <span className="text-faint font-normal">· {items.length}</span></CardTitle>
              <Button variant="secondary" size="sm" onClick={() => setDrawer({ open: true, entity: "content_items" })}>
                <Plus size={14} /> Add content
              </Button>
            </CardHeader>
            <CardContent>
              {items.length === 0 ? (
                <EmptyState
                  icon={<FileText size={22} />}
                  title="No content yet"
                  description="Add existing content, or promote an idea below into a draft."
                  action={<Button variant="primary" size="sm" onClick={() => setDrawer({ open: true, entity: "content_items" })}><Plus size={14} /> Add content</Button>}
                />
              ) : (
                <div className="space-y-2">
                  {items.map((c) => (
                    <div key={c.id} className="flex items-center gap-3 rounded-lg border border-border px-3 py-2 hover:bg-card-2/50 transition-colors">
                      <FileText size={15} className="text-faint shrink-0" />
                      <Link href={`/content/${c.id}`} className="text-sm text-fg font-medium truncate flex-1 hover:text-accent hover:underline">
                        {c.title}
                      </Link>
                      <div onClick={(e) => e.stopPropagation()}><ToolSelect entity="content_items" id={c.id} value={c.tool} path={path} onChange={(tool) => setItems((prev) => prev.map((i) => (i.id === c.id ? { ...i, tool } : i)))} /></div>
                      <ContentStatusPill status={c.status} />
                      <div className="hidden sm:block"><PlatformRow platforms={c.platforms.map((p) => p.platform as Platform)} size={16} max={3} /></div>
                      <span className="text-[11px] text-faint w-20 text-right hidden md:block">{c.scheduled_at ? format(new Date(c.scheduled_at), "MMM d") : "—"}</span>
                      <Dropdown align="right" trigger={<button className="h-7 w-7 rounded-md flex items-center justify-center text-faint hover:text-fg hover:bg-card-2"><MoreHorizontal size={16} /></button>}>
                        {(close) => (
                          <div onClick={close}>
                            <MenuItem icon={<Pencil size={14} />} onClick={() => router.push(`/content/${c.id}`)}>Open</MenuItem>
                            <MenuItem icon={<X size={14} />} tone="danger" onClick={() => removeFromCampaign("content_items", c.id)}>Remove from campaign</MenuItem>
                          </div>
                        )}
                      </Dropdown>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Ideas (planned) */}
          <Card>
            <CardHeader>
              <CardTitle>Ideas planned <span className="text-faint font-normal">· {ideas.length}</span></CardTitle>
              <Button variant="secondary" size="sm" onClick={() => setDrawer({ open: true, entity: "content_ideas" })}>
                <Plus size={14} /> Add from ideas
              </Button>
            </CardHeader>
            <CardContent>
              {ideas.length === 0 ? (
                <EmptyState
                  icon={<Lightbulb size={22} />}
                  title="No ideas planned"
                  description="Pull ideas from your library to plan this campaign before producing."
                  action={<Button variant="primary" size="sm" onClick={() => setDrawer({ open: true, entity: "content_ideas" })}><Plus size={14} /> Add from ideas</Button>}
                />
              ) : (
                <div className="space-y-2">
                  {ideas.map((idea) => (
                    <div key={idea.id} className="flex items-center gap-3 rounded-lg border border-border px-3 py-2 hover:bg-card-2/50 transition-colors">
                      <Lightbulb size={15} className="text-faint shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-fg font-medium truncate">{idea.title}</p>
                        {idea.season ? <p className="text-[11px] text-faint">{idea.season}{idea.sequence != null ? ` · #${idea.sequence}` : ""}</p> : null}
                      </div>
                      <div onClick={(e) => e.stopPropagation()}><ToolSelect entity="content_ideas" id={idea.id} value={idea.tool} path={path} onChange={(tool) => setIdeas((prev) => prev.map((i) => (i.id === idea.id ? { ...i, tool } : i)))} /></div>
                      <Badge tone={statusMeta(idea.status).tone}>{statusMeta(idea.status).label}</Badge>
                      <Button variant="secondary" size="sm" onClick={() => promoteIdea(idea)} title="Promote to a content draft">
                        <Clapperboard size={14} /> Promote
                      </Button>
                      <Dropdown align="right" trigger={<button className="h-7 w-7 rounded-md flex items-center justify-center text-faint hover:text-fg hover:bg-card-2"><MoreHorizontal size={16} /></button>}>
                        {(close) => (
                          <div onClick={close}>
                            <MenuItem icon={<X size={14} />} tone="danger" onClick={() => removeFromCampaign("content_ideas", idea.id)}>Remove from campaign</MenuItem>
                          </div>
                        )}
                      </Dropdown>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right column */}
        <div className="space-y-4">
          <Card className="p-4">
            <h3 className="text-sm font-semibold text-fg mb-3">Campaign Summary</h3>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg bg-card-2 border border-border p-3">
                <p className="text-[11px] text-faint">Content</p>
                <p className="text-xl font-semibold tabular-nums">{items.length}</p>
              </div>
              <div className="rounded-lg bg-card-2 border border-border p-3">
                <p className="text-[11px] text-faint">Ideas</p>
                <p className="text-xl font-semibold tabular-nums">{ideas.length}</p>
              </div>
              <div className="rounded-lg bg-card-2 border border-border p-3">
                <p className="text-[11px] text-faint">Posted</p>
                <p className="text-xl font-semibold tabular-nums">{postedCount}</p>
              </div>
            </div>
            {statusMix.length ? (
              <div className="mt-4 space-y-2.5">
                <p className="text-[11px] text-faint uppercase tracking-wider">Status mix</p>
                {statusMix.map(([status, n]) => (
                  <div key={status}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="flex items-center gap-1.5 text-muted">
                        <span className="h-2 w-2 rounded-full" style={{ background: statusMeta(status).dot ?? "#7c5cff" }} />
                        {statusMeta(status).label}
                      </span>
                      <span className="tabular-nums text-faint">{n}</span>
                    </div>
                    <Progress value={memberCount ? (n / memberCount) * 100 : 0} />
                  </div>
                ))}
              </div>
            ) : null}
            {toolMix.length ? (
              <div className="mt-4">
                <p className="text-[11px] text-faint uppercase tracking-wider mb-2">By tool</p>
                <div className="flex flex-wrap gap-1.5">
                  {toolMix.map(([tool, n]) => (
                    <Badge key={tool} tone={toolTone(tool)}>{tool} · {n}</Badge>
                  ))}
                </div>
              </div>
            ) : null}
          </Card>

          <Card className="p-4">
            <h3 className="text-sm font-semibold text-fg mb-3">Performance Targets</h3>
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-muted">Posts</span>
                  <span className="tabular-nums text-faint">{items.length}{target > 0 ? ` / ${target}` : ""}</span>
                </div>
                <Progress value={postsProgress} tone="success" />
              </div>
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-muted">Leads goal</span>
                  <span className="tabular-nums text-faint">{campaign.target_leads ?? "—"}</span>
                </div>
                <Progress value={0} tone="amber" />
              </div>
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="text-sm font-semibold text-fg mb-3">Suggested checklist</h3>
            <ul className="space-y-2">
              {CHECKLIST.map((item, i) => {
                const done = i < postedCount;
                return (
                  <li key={item} className="flex items-start gap-2 text-xs">
                    {done ? <CheckCircle2 size={14} className="text-success mt-0.5 shrink-0" /> : <Circle size={14} className="text-faint mt-0.5 shrink-0" />}
                    <span className={done ? "text-muted line-through" : "text-muted"}>{item}</span>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      </div>

      <CampaignEditModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        campaign={campaign}
        lookups={lookups}
        path={path}
        onSaved={(patch) => setCampaign((c) => ({ ...c, ...patch }))}
      />
      <AddToCampaignDrawer
        open={drawer.open}
        onClose={() => setDrawer((d) => ({ ...d, open: false }))}
        entity={drawer.entity}
        campaignId={campaign.id}
        path={path}
        onAdded={onAdded}
      />
    </PageContainer>
  );
}

function CampaignEditModal({
  open,
  onClose,
  campaign,
  lookups,
  path,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  campaign: Campaign;
  lookups: Lookups;
  path: string;
  onSaved: (patch: Partial<Campaign>) => void;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: campaign.name,
    goal: campaign.goal ?? "",
    status: campaign.status,
    start_date: campaign.start_date ?? "",
    end_date: campaign.end_date ?? "",
    platforms: campaign.platforms,
    target_posts: campaign.target_posts?.toString() ?? "",
    target_leads: campaign.target_leads?.toString() ?? "",
    offer_id: campaign.offer_id ?? "",
    pillar_id: campaign.pillar_id ?? "",
    topic_id: campaign.topic_id ?? "",
    visual_framework_id: campaign.visual_framework_id ?? "",
    description: campaign.description ?? "",
  });

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }
  const topicOptions = form.pillar_id
    ? lookups.topics.filter((t) => t.pillar_id === form.pillar_id)
    : lookups.topics;
  function togglePlatform(p: Platform, on: boolean) {
    setForm((f) => ({
      ...f,
      platforms: on ? [...f.platforms, p] : f.platforms.filter((x) => x !== p),
    }));
  }

  async function submit() {
    if (!form.name.trim()) {
      toast("Name is required", "error");
      return;
    }
    setSaving(true);
    const patch: Partial<Campaign> = {
      name: form.name,
      goal: form.goal || null,
      status: form.status,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      platforms: form.platforms,
      target_posts: form.target_posts ? Number(form.target_posts) : null,
      target_leads: form.target_leads ? Number(form.target_leads) : null,
      offer_id: form.offer_id || null,
      pillar_id: form.pillar_id || null,
      topic_id: form.topic_id || null,
      visual_framework_id: form.visual_framework_id || null,
      description: form.description || null,
    };
    try {
      await updateRecord("campaigns", campaign.id, patch, path);
      onSaved(patch);
      toast("Campaign updated");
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
      title="Edit campaign"
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={saving}>
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Name">
          <Input value={form.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label="Goal">
          <Input value={form.goal} onChange={(e) => set("goal", e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Status">
            <Select
              value={form.status}
              onChange={(e) => set("status", e.target.value as CampaignStatus)}
            >
              {CAMPAIGN_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {titleCase(s)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Offer">
            <Select value={form.offer_id} onChange={(e) => set("offer_id", e.target.value)}>
              <option value="">— None —</option>
              {lookups.offers.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start date">
            <Input
              type="date"
              value={form.start_date}
              onChange={(e) => set("start_date", e.target.value)}
            />
          </Field>
          <Field label="End date">
            <Input
              type="date"
              value={form.end_date}
              onChange={(e) => set("end_date", e.target.value)}
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Target posts">
            <Input
              type="number"
              value={form.target_posts}
              onChange={(e) => set("target_posts", e.target.value)}
            />
          </Field>
          <Field label="Target leads">
            <Input
              type="number"
              value={form.target_leads}
              onChange={(e) => set("target_leads", e.target.value)}
            />
          </Field>
        </div>
        <Field label="Platforms">
          <div className="flex flex-wrap gap-2 pt-1">
            {PLATFORMS.map((p) => (
              <Checkbox
                key={p}
                checked={form.platforms.includes(p)}
                onChange={(on) => togglePlatform(p, on)}
                label={PLATFORM_META[p].label}
              />
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Pillar">
            <Select
              value={form.pillar_id}
              onChange={(e) => {
                set("pillar_id", e.target.value);
                set("topic_id", "");
              }}
            >
              <option value="">— None —</option>
              {lookups.pillars.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Topic">
            <Select value={form.topic_id} onChange={(e) => set("topic_id", e.target.value)}>
              <option value="">— None —</option>
              {topicOptions.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field
          label="Visual framework"
          hint="Pick the format you'll use — a reminder when you produce posts."
        >
          <Select
            value={form.visual_framework_id}
            onChange={(e) => set("visual_framework_id", e.target.value)}
          >
            <option value="">— None —</option>
            {lookups.frameworks.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Description">
          <Textarea
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
            className="min-h-20"
          />
        </Field>
      </div>
    </Modal>
  );
}
