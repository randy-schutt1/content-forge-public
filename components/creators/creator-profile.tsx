"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Pencil,
  Plus,
  Archive,
  ArchiveRestore,
  Users,
  Sparkles,
  Lightbulb,
  Eye,
  Heart,
  Quote,
  Layers,
  Palette,
  ExternalLink,
  BookOpen,
  Map,
  Download,
} from "lucide-react";
import { PageContainer } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent, MetricCard } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { PlatformBadge } from "@/components/ui/platform";
import { PriorityPill } from "@/components/ui/status";
import { UnderlineTabs } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/form";
import { EmptyState, toast } from "@/components/ui/feedback";
import { CreatorFormModal } from "./creator-form-modal";
import { CreatorPostModal } from "./creator-post-modal";
import { Markdown } from "@/components/ui/markdown";
import { Input } from "@/components/ui/form";
import { createRecord, updateRecord, archiveRecord, restoreRecord } from "@/server/actions/crud";
import { analyzeCreatorCorpus } from "@/server/actions/pipeline";
import { compactNumber, pct, titleCase } from "@/lib/utils";
import type { Creator, CreatorPost, Playbook, StrategyDoc } from "@/lib/types";
import type { Lookups } from "@/server/queries";

/** Minimum transcript/caption-bearing posts before a playbook is worth deriving. */
const ANALYZE_MIN = 10;

const DOC_TYPE_LABEL: Record<StrategyDoc["doc_type"], string> = {
  brand_strategy: "Brand Strategy",
  success_plan: "Success Plan",
  creator_findings: "Findings",
  overlay: "Strategy Overlay",
  best_practices: "Best Practices",
  note: "Note",
};

const STATUS_TONE: Record<string, "neutral" | "violet" | "amber" | "green"> = {
  watching: "neutral",
  favorite: "violet",
  high_priority: "amber",
  archived: "neutral",
};

function ChipList({ items, empty }: { items: string[]; empty: string }) {
  if (!items.length) return <p className="text-xs text-faint">{empty}</p>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((t) => (
        <span key={t} className="rounded-md bg-card-2 border border-border px-2 py-1 text-xs text-muted">
          {t}
        </span>
      ))}
    </div>
  );
}

function BulletList({ items, empty }: { items: string[]; empty: string }) {
  if (!items.length) return <p className="text-xs text-faint">{empty}</p>;
  return (
    <ul className="space-y-2">
      {items.map((t, i) => (
        <li key={i} className="flex gap-2 text-sm text-muted">
          <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-accent shrink-0" />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}

/** A creator list-field (string[]) that toggles between a read view and an inline,
 *  one-item-per-line editor with its own Save/Cancel that persists to the backend. */
function EditableListCard({
  title,
  field,
  initial,
  variant,
  creatorId,
  className,
}: {
  title: string;
  field: "content_pillars" | "common_hooks" | "common_formats" | "visual_patterns" | "related_ideas";
  initial: string[];
  variant: "chips" | "bullets";
  creatorId: string;
  className?: string;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);

  function startEdit() {
    setDraft(items.join("\n"));
    setEditing(true);
  }

  async function save() {
    const next = draft.split("\n").map((s) => s.trim()).filter(Boolean);
    setSaving(true);
    try {
      await updateRecord("creators", creatorId, { [field]: next }, `/creators/${creatorId}`);
      setItems(next);
      setEditing(false);
      toast(`${title} saved`);
      router.refresh();
    } catch {
      toast(`Could not save ${title.toLowerCase()}`, "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {!editing ? (
          <Button size="sm" variant="ghost" onClick={startEdit}>
            <Pencil size={13} /> Edit
          </Button>
        ) : null}
      </CardHeader>
      <CardContent>
        {editing ? (
          <div className="flex flex-col gap-2">
            <Textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="One item per line…"
              className="min-h-32"
              autoFocus
            />
            <div className="flex items-center gap-2">
              <Button size="sm" variant="primary" onClick={save} disabled={saving}>
                {saving ? "Saving…" : "Save"}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setEditing(false)} disabled={saving}>
                Cancel
              </Button>
              <span className="text-[11px] text-faint ml-auto">One item per line</span>
            </div>
          </div>
        ) : variant === "chips" ? (
          <ChipList items={items} empty={`No ${title.toLowerCase()} recorded.`} />
        ) : (
          <BulletList items={items} empty={`No ${title.toLowerCase()} recorded.`} />
        )}
      </CardContent>
    </Card>
  );
}

export function CreatorProfile({
  creator,
  posts: initialPosts,
  playbooks = [],
  strategyDocs = [],
  lookups,
}: {
  creator: Creator;
  posts: CreatorPost[];
  playbooks?: Playbook[];
  strategyDocs?: StrategyDoc[];
  lookups: Lookups;
}) {
  void lookups;
  const router = useRouter();
  const [tab, setTab] = useState("overview");
  const [analyzing, setAnalyzing] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importUrl, setImportUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [playbookIdx, setPlaybookIdx] = useState(0);
  const [editOpen, setEditOpen] = useState(false);
  const [postModal, setPostModal] = useState<{ open: boolean; item?: CreatorPost | null }>({ open: false });
  const [archived, setArchived] = useState(Boolean(creator.archived_at));
  const [notes, setNotes] = useState(creator.notes ?? "");
  const [savingNotes, setSavingNotes] = useState(false);
  const [createdIdeas, setCreatedIdeas] = useState<Set<string>>(new Set());
  const [relatedIdeas, setRelatedIdeas] = useState<string[]>(creator.related_ideas);
  const [editingRelated, setEditingRelated] = useState(false);
  const [relatedDraft, setRelatedDraft] = useState("");
  const [savingRelated, setSavingRelated] = useState(false);
  const posts = initialPosts;

  async function saveRelated() {
    const next = relatedDraft.split("\n").map((s) => s.trim()).filter(Boolean);
    setSavingRelated(true);
    try {
      await updateRecord("creators", creator.id, { related_ideas: next }, `/creators/${creator.id}`);
      setRelatedIdeas(next);
      setEditingRelated(false);
      toast("Related ideas saved");
      router.refresh();
    } catch {
      toast("Could not save related ideas", "error");
    } finally {
      setSavingRelated(false);
    }
  }

  async function toggleArchive() {
    const next = !archived;
    setArchived(next);
    if (next) await archiveRecord("creators", creator.id, `/creators/${creator.id}`);
    else await restoreRecord("creators", creator.id, `/creators/${creator.id}`);
    toast(next ? "Archived" : "Restored");
    router.refresh();
  }

  async function saveNotes() {
    if (notes === (creator.notes ?? "")) return;
    setSavingNotes(true);
    try {
      await updateRecord("creators", creator.id, { notes: notes || null }, `/creators/${creator.id}`);
      toast("Notes saved");
      router.refresh();
    } catch {
      toast("Could not save notes", "error");
    } finally {
      setSavingNotes(false);
    }
  }

  async function createIdea(idea: string) {
    try {
      await createRecord(
        "content_items",
        { title: idea, creator_id: creator.id, status: "idea" },
        "/content",
        idea,
      );
      setCreatedIdeas((prev) => new Set(prev).add(idea));
      toast("Content idea created");
      router.refresh();
    } catch {
      toast("Could not create idea", "error");
    }
  }

  const firstIdea = relatedIdeas[0];
  const corpusCount = posts.filter((p) => p.transcript || p.caption || p.hook_text).length;
  const activePlaybook = playbooks[playbookIdx] ?? playbooks[0] ?? null;

  async function runAnalyze() {
    setAnalyzing(true);
    try {
      const res = await analyzeCreatorCorpus(creator.id);
      if (res.ok) {
        toast(res.data.thin ? `Playbook derived from a thin sample (${res.data.postCount} posts)` : "Playbook derived");
        setPlaybookIdx(0);
        router.refresh();
      } else {
        toast(res.error, "error");
      }
    } finally {
      setAnalyzing(false);
    }
  }

  async function runImport() {
    if (!importUrl.trim()) return;
    setImporting(true);
    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: importUrl.trim() }),
      });
      const json = await res.json();
      if (json.ok) {
        toast(`Imported ${json.data.added} new posts (${json.data.source})`);
        setImportOpen(false);
        setImportUrl("");
        router.refresh();
      } else {
        toast(json.error ?? "Import failed", "error");
      }
    } catch {
      toast("Import failed", "error");
    } finally {
      setImporting(false);
    }
  }

  return (
    <PageContainer>
      <Link href="/creators" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg transition-colors w-fit">
        <ArrowLeft size={15} /> Back to creators
      </Link>

      {/* Header card */}
      <Card>
        <CardContent className="p-5 flex flex-col gap-5">
          <div className="flex flex-col sm:flex-row sm:items-start gap-4">
            <Avatar name={creator.name} src={creator.avatar_url} size={72} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold text-fg">{creator.name}</h1>
                {creator.niche ? <Badge tone="violet" dot="#7c5cff">{creator.niche}</Badge> : null}
                <Badge tone={STATUS_TONE[creator.status] ?? "neutral"}>{titleCase(creator.status)}</Badge>
                <PriorityPill priority={creator.priority} />
              </div>
              {creator.handle ? <p className="text-sm text-faint mt-0.5">{creator.handle}</p> : null}
              {creator.bio ? <p className="text-sm text-muted mt-2 max-w-2xl">{creator.bio}</p> : null}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
                <Pencil size={14} /> Edit
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => firstIdea && createIdea(firstIdea)}
                disabled={!firstIdea}
                title={firstIdea ? `Create content idea from "${firstIdea}"` : "No related ideas yet"}
              >
                <Lightbulb size={14} /> Add Content Idea
              </Button>
              <Button variant={archived ? "primary" : "ghost"} size="sm" onClick={toggleArchive}>
                {archived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                {archived ? "Restore" : "Archive"}
              </Button>
            </div>
          </div>

          {/* Audience overview */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-3">
            <MetricCard label="Followers" value={creator.followers != null ? compactNumber(creator.followers) : "—"} icon={<Users size={15} />} />
            <MetricCard label="Avg Views" value={creator.avg_views != null ? compactNumber(creator.avg_views) : "—"} icon={<Eye size={15} />} />
            <MetricCard label="Engagement" value={creator.engagement_rate != null ? pct(creator.engagement_rate) : "—"} icon={<Sparkles size={15} />} />
          </div>

          {/* Per-platform mini stats — click a card to open that page in a new tab */}
          {creator.platforms.length ? (
            <div className="flex flex-wrap gap-2">
              {creator.platforms.map((p) => {
                const inner = (
                  <>
                    <PlatformBadge platform={p.platform} size={22} />
                    <div className="leading-tight min-w-0">
                      <p className="text-xs font-medium text-fg">{titleCase(p.platform)}</p>
                      <p className="text-[11px] text-faint tabular-nums truncate max-w-[10rem]">
                        {p.followers != null ? `${compactNumber(p.followers)} followers` : p.handle ?? "—"}
                      </p>
                    </div>
                    {p.url ? <ExternalLink size={13} className="text-muted ml-0.5 shrink-0" /> : null}
                  </>
                );
                return p.url ? (
                  <a
                    key={p.platform}
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`Open ${p.handle ? `${p.handle} on ` : ""}${titleCase(p.platform)}`}
                    className="flex items-center gap-2 rounded-lg bg-card-2 border border-border px-3 py-2 transition-colors hover:border-accent hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70"
                  >
                    {inner}
                  </a>
                ) : (
                  <div key={p.platform} className="flex items-center gap-2 rounded-lg bg-card-2 border border-border px-3 py-2">
                    {inner}
                  </div>
                );
              })}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <UnderlineTabs
        tabs={[
          { value: "overview", label: "Overview" },
          { value: "posts", label: `Top Posts${posts.length ? ` (${posts.length})` : ""}` },
          { value: "patterns", label: "Patterns" },
          { value: "playbook", label: `Playbook${playbooks.length ? ` (${playbooks.length})` : ""}` },
          { value: "plan", label: `Plan${strategyDocs.length ? ` (${strategyDocs.length})` : ""}` },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "overview" ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <CardTitle>About</CardTitle>
            </CardHeader>
            <CardContent>
              {creator.bio ? <p className="text-sm text-muted">{creator.bio}</p> : <p className="text-xs text-faint">No bio yet.</p>}
            </CardContent>
          </Card>

          <EditableListCard title="Content Pillars" field="content_pillars" initial={creator.content_pillars} variant="chips" creatorId={creator.id} />

          <EditableListCard title="Common Hooks" field="common_hooks" initial={creator.common_hooks} variant="bullets" creatorId={creator.id} />

          <EditableListCard title="Common Formats" field="common_formats" initial={creator.common_formats} variant="chips" creatorId={creator.id} />

          <EditableListCard title="Visual Patterns" field="visual_patterns" initial={creator.visual_patterns} variant="bullets" creatorId={creator.id} />

          <Card>
            <CardHeader>
              <CardTitle>Tags</CardTitle>
            </CardHeader>
            <CardContent>
              <ChipList items={creator.tags} empty="No tags." />
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Related Content Ideas</CardTitle>
              {!editingRelated ? (
                <Button size="sm" variant="ghost" onClick={() => { setRelatedDraft(relatedIdeas.join("\n")); setEditingRelated(true); }}>
                  <Pencil size={13} /> Edit
                </Button>
              ) : null}
            </CardHeader>
            <CardContent>
              {editingRelated ? (
                <div className="flex flex-col gap-2">
                  <Textarea
                    value={relatedDraft}
                    onChange={(e) => setRelatedDraft(e.target.value)}
                    placeholder="One content idea per line…"
                    className="min-h-32"
                    autoFocus
                  />
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="primary" onClick={saveRelated} disabled={savingRelated}>
                      {savingRelated ? "Saving…" : "Save"}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditingRelated(false)} disabled={savingRelated}>
                      Cancel
                    </Button>
                    <span className="text-[11px] text-faint ml-auto">One idea per line</span>
                  </div>
                </div>
              ) : relatedIdeas.length ? (
                <ul className="space-y-2">
                  {relatedIdeas.map((idea, i) => {
                    const done = createdIdeas.has(idea);
                    return (
                      <li key={i} className="flex items-center gap-3 rounded-lg bg-card-2 border border-border px-3 py-2">
                        <Lightbulb size={15} className="text-accent shrink-0" />
                        <span className="text-sm text-muted flex-1 min-w-0">{idea}</span>
                        <Button size="sm" variant={done ? "ghost" : "secondary"} disabled={done} onClick={() => createIdea(idea)}>
                          {done ? "Created" : (<><Plus size={13} /> Create</>)}
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-xs text-faint">No related ideas yet.</p>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Notes</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                onBlur={saveNotes}
                placeholder="Strategy observations — autosaves when you click away…"
                className="min-h-28"
              />
              {savingNotes ? <p className="text-[11px] text-faint mt-1">Saving…</p> : null}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {tab === "posts" ? (
        <Card>
          <div className="p-3 border-b border-border flex items-center justify-between gap-2 flex-wrap">
            <p className="text-sm font-medium text-fg">Top Posts</p>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" onClick={() => setImportOpen((v) => !v)}>
                <Download size={14} /> Import from URL
              </Button>
              <Button size="sm" variant="primary" onClick={() => setPostModal({ open: true, item: null })}>
                <Plus size={14} /> Add Post
              </Button>
            </div>
          </div>
          {importOpen ? (
            <div className="p-3 border-b border-border flex items-center gap-2 flex-wrap bg-card-2/50">
              <Input
                value={importUrl}
                onChange={(e) => setImportUrl(e.target.value)}
                placeholder="https://www.instagram.com/handle — pulls recent posts via the extraction pipeline"
                className="flex-1 min-w-64"
                disabled={importing}
              />
              <Button size="sm" variant="primary" onClick={runImport} disabled={importing || !importUrl.trim()}>
                {importing ? "Importing…" : "Extract"}
              </Button>
            </div>
          ) : null}
          <CardContent className="p-4">
            {posts.length === 0 ? (
              <EmptyState
                icon={<Quote size={24} />}
                title="No posts saved yet"
                description="Save standout posts from this creator to study what works."
                action={
                  <Button size="sm" variant="primary" onClick={() => setPostModal({ open: true, item: null })}>
                    <Plus size={14} /> Add Post
                  </Button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {posts.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setPostModal({ open: true, item: p })}
                    className="text-left cf-card overflow-hidden hover:border-border-strong transition-colors flex flex-col"
                  >
                    <div className="aspect-video bg-gradient-to-br from-accent/25 to-card-2 flex items-center justify-center">
                      {p.thumbnail_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.thumbnail_url} alt={p.title} className="h-full w-full object-cover" />
                      ) : (
                        p.platform ? <PlatformBadge platform={p.platform} size={32} /> : <Quote size={24} className="text-faint" />
                      )}
                    </div>
                    <div className="p-3 flex flex-col gap-2 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-fg line-clamp-2">{p.title}</p>
                        {p.platform ? <PlatformBadge platform={p.platform} size={20} /> : null}
                      </div>
                      {p.hook_text ? <p className="text-xs text-muted line-clamp-2">{p.hook_text}</p> : null}
                      {p.transcript ? <Badge tone="green">Transcript</Badge> : null}
                      <div className="mt-auto flex items-center gap-3 text-xs text-faint tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Eye size={13} /> {p.views != null ? compactNumber(p.views) : "—"}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Heart size={13} /> {p.likes != null ? compactNumber(p.likes) : "—"}
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {tab === "patterns" ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Palette size={15} className="text-accent" /> Visual Patterns
              </CardTitle>
            </CardHeader>
            <CardContent>
              <BulletList items={creator.visual_patterns} empty="No visual patterns recorded." />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Layers size={15} className="text-accent" /> Common Formats
              </CardTitle>
            </CardHeader>
            <CardContent>
              <BulletList items={creator.common_formats} empty="No formats recorded." />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Quote size={15} className="text-accent" /> Common Hooks
              </CardTitle>
            </CardHeader>
            <CardContent>
              <BulletList items={creator.common_hooks} empty="No hooks recorded." />
            </CardContent>
          </Card>
        </div>
      ) : null}

      {tab === "playbook" ? (
        <Card>
          <div className="p-3 border-b border-border flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <BookOpen size={15} className="text-accent shrink-0" />
              <p className="text-sm font-medium text-fg truncate">
                {activePlaybook ? activePlaybook.title : "No playbook yet"}
              </p>
              {activePlaybook ? (
                <span className="text-[11px] text-faint whitespace-nowrap">
                  {activePlaybook.source === "imported" ? "imported" : activePlaybook.model ?? "generated"}
                  {activePlaybook.post_count ? ` · ${activePlaybook.post_count} posts` : ""}
                  {` · ${new Date(activePlaybook.created_at).toLocaleDateString()}`}
                </span>
              ) : null}
            </div>
            <Button
              size="sm"
              variant="primary"
              onClick={runAnalyze}
              disabled={analyzing || corpusCount < ANALYZE_MIN}
              title={
                corpusCount < ANALYZE_MIN
                  ? `Needs at least ${ANALYZE_MIN} posts with captions/transcripts (have ${corpusCount}). Import posts first.`
                  : `Derive a fresh playbook from ${corpusCount} posts`
              }
            >
              <Sparkles size={14} /> {analyzing ? "Analyzing…" : "Analyze corpus"}
            </Button>
          </div>
          <CardContent className="p-5">
            {activePlaybook ? (
              <Markdown source={activePlaybook.content_md} />
            ) : (
              <EmptyState
                icon={<BookOpen size={24} />}
                title="No playbook derived yet"
                description={`A playbook distils this creator's corpus into transferable principles — structure and strategy only, never their wording. ${corpusCount < ANALYZE_MIN ? `Import at least ${ANALYZE_MIN} posts with captions or transcripts first (currently ${corpusCount}).` : "Ready to analyze."}`}
              />
            )}
            {playbooks.length > 1 ? (
              <div className="mt-5 pt-4 border-t border-border">
                <p className="text-xs font-medium text-faint mb-2">History</p>
                <div className="flex flex-wrap gap-2">
                  {playbooks.map((p, i) => (
                    <button
                      key={p.id}
                      onClick={() => setPlaybookIdx(i)}
                      className={`rounded-md border px-2 py-1 text-xs transition-colors ${i === playbookIdx ? "border-accent text-fg bg-card-2" : "border-border text-muted hover:text-fg"}`}
                    >
                      {new Date(p.created_at).toLocaleDateString()}
                      {p.post_count ? ` · ${p.post_count}p` : ""}
                      {p.source === "imported" ? " · imported" : ""}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {tab === "plan" ? (
        strategyDocs.length === 0 ? (
          <Card>
            <CardContent className="p-5">
              <EmptyState
                icon={<Map size={24} />}
                title="No plan on file"
                description="Strategy docs attached to this creator (findings, success plans, overlays) appear here."
              />
            </CardContent>
          </Card>
        ) : (
          <div className="flex flex-col gap-4">
            {strategyDocs.map((doc) => (
              <Card key={doc.id}>
                <div className="p-3 border-b border-border flex items-center gap-2 flex-wrap">
                  <Map size={15} className="text-accent shrink-0" />
                  <p className="text-sm font-medium text-fg">{doc.title}</p>
                  <Badge tone="violet">{DOC_TYPE_LABEL[doc.doc_type] ?? doc.doc_type}</Badge>
                  {doc.pinned ? <Badge tone="amber">Pinned</Badge> : null}
                </div>
                <CardContent className="p-5">
                  <Markdown source={doc.content_md} />
                </CardContent>
              </Card>
            ))}
          </div>
        )
      ) : null}

      <CreatorFormModal open={editOpen} onClose={() => setEditOpen(false)} initial={creator} path={`/creators/${creator.id}`} />
      <CreatorPostModal
        open={postModal.open}
        onClose={() => setPostModal({ open: false })}
        creatorId={creator.id}
        initial={postModal.item}
      />
    </PageContainer>
  );
}
