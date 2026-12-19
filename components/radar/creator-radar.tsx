"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Radar,
  RefreshCw,
  Sparkles,
  Plus,
  ExternalLink,
  Eye,
  Heart,
  Wand2,
  Shuffle,
  ListChecks,
  X,
  TrendingUp,
  ArrowDownWideNarrow,
  Clock,
} from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { PlatformBadge } from "@/components/ui/platform";
import { CheckboxFilter, Pagination } from "@/components/ui/filters";
import { useUrlState } from "@/lib/hooks/use-url-state";
import { Field, Input, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import { EmptyState, toast, Spinner } from "@/components/ui/feedback";
import { createRecord } from "@/server/actions/crud";
import { generateWaveDigest, type WaveDigest } from "@/server/actions/ai";
import { PLATFORMS, PLATFORM_META, type Platform } from "@/lib/constants";
import { compactNumber } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import type { Creator, CreatorPost } from "@/lib/types";
import type { Lookups } from "@/server/queries";

const PATH = "/radar";

type SortKey = "recency" | "engagement";
const WINDOWS = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
  { value: "all", label: "All time" },
];

type FeedPost = CreatorPost & {
  creatorName: string;
  creatorAvatar: string | null;
  creatorNiche: string | null;
  when: string; // published_at ?? created_at
};

export function CreatorRadar({
  creators,
  posts,
  lookups,
}: {
  creators: Creator[];
  posts: CreatorPost[];
  lookups: Lookups;
}) {
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  // Wave digest state
  const [waveLoading, setWaveLoading] = useState(false);
  const [wave, setWave] = useState<WaveDigest | null>(null);

  // Feed controls (URL-persisted)
  const [uf, setUf] = useUrlState({
    platform: [] as string[],
    creator: [] as string[],
    niche: [] as string[],
    window: "30",
    sort: "recency",
    page: 1,
    pageSize: 24,
  });
  const { platform: platformF, creator: creatorF, niche: nicheF, window: windowF, page, pageSize } = uf;
  const sort = uf.sort as SortKey;

  const creatorById = useMemo(() => {
    const m = new Map<string, Creator>();
    for (const c of creators) m.set(c.id, c);
    return m;
  }, [creators]);

  const niches = useMemo(() => {
    const set = new Set<string>();
    for (const c of creators) if (c.niche) set.add(c.niche);
    return Array.from(set).sort();
  }, [creators]);

  const feed: FeedPost[] = useMemo(() => {
    const cutoff =
      windowF === "all" ? 0 : Date.now() - Number(windowF) * 24 * 60 * 60 * 1000;
    let rows: FeedPost[] = posts.map((p) => {
      const c = creatorById.get(p.creator_id);
      return {
        ...p,
        creatorName: c?.name ?? "Unknown creator",
        creatorAvatar: c?.avatar_url ?? null,
        creatorNiche: c?.niche ?? null,
        when: p.published_at ?? p.created_at,
      };
    });
    if (cutoff) rows = rows.filter((p) => new Date(p.when).getTime() >= cutoff);
    if (platformF.length) rows = rows.filter((p) => p.platform && platformF.includes(p.platform));
    if (creatorF.length) rows = rows.filter((p) => creatorF.includes(p.creator_id));
    if (nicheF.length) rows = rows.filter((p) => p.creatorNiche && nicheF.includes(p.creatorNiche));
    rows.sort((a, b) => {
      if (sort === "engagement") return (b.views ?? 0) - (a.views ?? 0);
      return new Date(b.when).getTime() - new Date(a.when).getTime();
    });
    return rows;
  }, [posts, creatorById, windowF, platformF, creatorF, nicheF, sort]);

  const pageCount = Math.max(1, Math.ceil(feed.length / pageSize));
  const safePage = Math.min(Math.max(1, page), pageCount);
  const pageRows = feed.slice((safePage - 1) * pageSize, safePage * pageSize);

  const hasFilters = platformF.length || creatorF.length || nicheF.length;

  async function refresh() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/radar/refresh", { method: "POST" });
      const data = await res.json();
      if (data?.ok) {
        const added = data.added ?? 0;
        if (added > 0) {
          toast(`Pulled ${added} new post${added === 1 ? "" : "s"} from YouTube`);
          router.refresh();
        } else if (data.channelsFound === 0) {
          toast("No YouTube channels linked yet — add a YouTube URL to a creator", "error");
        } else {
          toast("You're up to date — no new posts");
        }
      } else {
        toast(data?.error || "Refresh failed", "error");
      }
    } catch {
      toast("Refresh failed", "error");
    } finally {
      setRefreshing(false);
    }
  }

  async function generateWave() {
    setWaveLoading(true);
    try {
      const recent = feed.slice(0, 40).map((p) => ({
        title: p.title,
        creator: p.creatorName,
        niche: p.creatorNiche,
        platform: p.platform,
        hook: p.hook_text,
        publishedAt: p.when,
      }));
      const windowLabel = WINDOWS.find((w) => w.value === windowF)?.label;
      const res = await generateWaveDigest({ posts: recent, windowLabel });
      if (res.ok) {
        setWave(res.data);
      } else {
        toast(res.error, "error");
      }
    } catch {
      toast("Couldn't read the wave right now", "error");
    } finally {
      setWaveLoading(false);
    }
  }

  async function createIdea(title: string, opts: { creatorId?: string; hook?: string } = {}) {
    await createRecord(
      "content_items",
      {
        title,
        status: "idea",
        pillar_id: null,
        creator_id: opts.creatorId ?? null,
        hook_text: opts.hook ?? null,
      },
      "/content",
      title,
    );
    toast("Added to Content Library as an idea");
  }

  return (
    <PageContainer>
      <PageHeader
        title="Creator Radar"
        subtitle="See what the creators you follow are posting — and catch the wave."
        icon={<Radar size={18} />}
        actions={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(true)}>
              <Plus size={16} /> Add post
            </Button>
            <Button variant="secondary" onClick={refresh} disabled={refreshing}>
              <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
              {refreshing ? "Pulling…" : "Refresh YouTube"}
            </Button>
          </>
        }
      />

      {/* ── The Wave (AI) ─────────────────────────────────────────── */}
      <WavePanel
        wave={wave}
        loading={waveLoading}
        onGenerate={generateWave}
        onUseIdea={(idea) => createIdea(idea.title, { hook: idea.hook })}
        onOpenMashup={() => router.push("/mashup")}
        postCount={feed.length}
      />

      {/* ── Filters ────────────────────────────────────────────────── */}
      <Card className="p-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11px] text-faint flex items-center gap-1 mr-1">
            <ListChecks size={13} /> Filters
          </span>
          <CheckboxFilter
            label="Platform"
            options={PLATFORMS.map((p) => ({ value: p, label: PLATFORM_META[p].label }))}
            selected={platformF}
            onChange={(v) => setUf({ platform: v })}
          />
          <CheckboxFilter
            label="Creator"
            options={lookups.creators.map((c) => ({ value: c.id, label: c.label }))}
            selected={creatorF}
            onChange={(v) => setUf({ creator: v })}
          />
          <CheckboxFilter
            label="Niche"
            options={niches.map((n) => ({ value: n, label: n }))}
            selected={nicheF}
            onChange={(v) => setUf({ niche: v })}
          />
          <Select
            value={windowF}
            onChange={(e) => setUf({ window: e.target.value })}
            className="h-8 w-auto text-xs"
          >
            {WINDOWS.map((w) => (
              <option key={w.value} value={w.value}>
                {w.label}
              </option>
            ))}
          </Select>
          <div className="flex-1" />
          <div className="inline-flex rounded-lg border border-border overflow-hidden">
            <SortToggle active={sort === "recency"} onClick={() => setUf({ sort: "recency" })} icon={<Clock size={13} />} label="Newest" />
            <SortToggle active={sort === "engagement"} onClick={() => setUf({ sort: "engagement" })} icon={<ArrowDownWideNarrow size={13} />} label="Top" />
          </div>
          {hasFilters ? (
            <button
              onClick={() => setUf({ platform: [], creator: [], niche: [] })}
              className="text-xs text-accent hover:underline flex items-center gap-1"
            >
              <X size={12} /> Clear
            </button>
          ) : null}
        </div>
      </Card>

      {/* ── Feed ───────────────────────────────────────────────────── */}
      {feed.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Radar size={24} />}
            title={hasFilters ? "No posts match these filters" : "Your radar is empty"}
            description={
              hasFilters
                ? "Try widening the time window or clearing filters."
                : "Add a YouTube link to a creator and hit Refresh, or paste a post from any platform."
            }
            action={
              !hasFilters ? (
                <div className="flex items-center gap-2">
                  <Button variant="primary" size="sm" onClick={refresh} disabled={refreshing}>
                    <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} /> Refresh YouTube
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => setAddOpen(true)}>
                    <Plus size={14} /> Add post
                  </Button>
                </div>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {pageRows.map((p) => (
              <PostCard
                key={p.id}
                post={p}
                onInspire={() =>
                  createIdea(`Inspired by ${p.creatorName}: ${p.title}`, {
                    creatorId: p.creator_id,
                    hook: p.hook_text ?? undefined,
                  })
                }
              />
            ))}
          </div>
          <div className="mt-4">
            <Pagination page={safePage} pageCount={pageCount} onPage={(p) => setUf({ page: p })} total={feed.length} pageSize={pageSize} onPageSize={(n) => setUf({ pageSize: n })} />
          </div>
        </>
      )}

      <AddPostModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        creators={lookups.creators}
        onAdded={() => router.refresh()}
      />
    </PageContainer>
  );
}

function SortToggle({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium transition-colors ${
        active ? "bg-accent/10 text-fg" : "bg-card-2 text-muted hover:text-fg"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

// ── Wave panel ────────────────────────────────────────────────────────────
function WavePanel({
  wave,
  loading,
  onGenerate,
  onUseIdea,
  onOpenMashup,
  postCount,
}: {
  wave: WaveDigest | null;
  loading: boolean;
  onGenerate: () => void;
  onUseIdea: (idea: WaveDigest["ideas"][number]) => void;
  onOpenMashup: () => void;
  postCount: number;
}) {
  return (
    <Card className="p-4 border-accent/30 bg-gradient-to-br from-accent/8 to-transparent">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-start gap-3 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-accent/15 border border-accent/30 flex items-center justify-center text-accent shrink-0">
            <Sparkles size={18} />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-fg">The Wave</h2>
            <p className="text-sm text-muted mt-0.5">
              AI reads what your creators are posting and surfaces the patterns + ideas for your audience.
            </p>
          </div>
        </div>
        <Button variant="primary" onClick={onGenerate} disabled={loading || postCount === 0}>
          {loading ? <Spinner size={14} /> : <Wand2 size={16} />}
          {loading ? "Reading the wave…" : wave ? "Regenerate" : "Generate Wave"}
        </Button>
      </div>

      {wave ? (
        <div className="mt-4 space-y-4">
          <p className="text-sm text-fg leading-relaxed">{wave.wave}</p>

          {wave.themes.length ? (
            <div>
              <p className="text-[11px] uppercase tracking-wider text-faint font-semibold mb-2">Themes</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {wave.themes.map((t, i) => (
                  <div key={i} className="rounded-lg border border-border bg-card-2 p-3">
                    <p className="text-sm font-medium text-fg">{t.title}</p>
                    <p className="text-xs text-muted mt-1 leading-relaxed">{t.summary}</p>
                    {t.exampleCreators?.length ? (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {t.exampleCreators.map((c) => (
                          <span key={c} className="text-[11px] text-faint rounded bg-bg px-1.5 py-0.5">
                            {c}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {wave.shifts.length ? (
            <div>
              <p className="text-[11px] uppercase tracking-wider text-faint font-semibold mb-2 flex items-center gap-1">
                <TrendingUp size={12} /> Shifts
              </p>
              <ul className="space-y-1">
                {wave.shifts.map((s, i) => (
                  <li key={i} className="text-sm text-muted flex gap-2">
                    <span className="text-accent">→</span> {s}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {wave.ideas.length ? (
            <div>
              <p className="text-[11px] uppercase tracking-wider text-faint font-semibold mb-2">Ideas for you</p>
              <div className="space-y-2">
                {wave.ideas.map((idea, i) => (
                  <div key={i} className="rounded-lg border border-border bg-card-2 p-3">
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-fg">{idea.title}</p>
                          {idea.suggestedPlatform ? <Badge tone="neutral">{idea.suggestedPlatform}</Badge> : null}
                        </div>
                        {idea.angle ? <p className="text-xs text-muted mt-1">{idea.angle}</p> : null}
                        {idea.hook ? (
                          <p className="text-xs text-accent mt-1.5 italic">“{idea.hook}”</p>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button size="sm" variant="subtle" onClick={() => onUseIdea(idea)}>
                          <Plus size={13} /> Create idea
                        </Button>
                        <Button size="sm" variant="ghost" onClick={onOpenMashup}>
                          <Shuffle size={13} /> Mashup
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <p className="text-xs text-faint mt-3">
          {postCount === 0
            ? "Add some creator posts first, then generate the wave."
            : `Analyzes the ${Math.min(postCount, 40)} most recent posts in view. Requires AI to be configured.`}
        </p>
      )}
    </Card>
  );
}

// ── Post card ─────────────────────────────────────────────────────────────
function PostCard({ post, onInspire }: { post: FeedPost; onInspire: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Card className="overflow-hidden flex flex-col group">
      {post.thumbnail_url ? (
        <a href={post.url ?? "#"} target="_blank" rel="noreferrer" className="block relative aspect-video bg-bg overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={post.thumbnail_url}
            alt={post.title}
            className="h-full w-full object-cover transition-transform group-hover:scale-[1.03]"
            loading="lazy"
          />
        </a>
      ) : (
        <div className="aspect-video bg-card-2 flex items-center justify-center">
          {post.platform ? <PlatformBadge platform={post.platform as Platform} size={32} /> : <Radar size={24} className="text-faint" />}
        </div>
      )}

      <div className="p-3 flex flex-col gap-2 flex-1">
        <div className="flex items-center gap-2">
          <Avatar name={post.creatorName} src={post.creatorAvatar} size={22} />
          <span className="text-xs text-muted truncate flex-1 min-w-0">{post.creatorName}</span>
          {post.platform ? <PlatformBadge platform={post.platform as Platform} size={16} /> : null}
        </div>

        <a
          href={post.url ?? "#"}
          target="_blank"
          rel="noreferrer"
          className="text-sm font-medium text-fg leading-snug line-clamp-2 hover:text-accent"
        >
          {post.title}
        </a>

        {post.hook_text ? <p className="text-xs text-faint italic line-clamp-1">“{post.hook_text}”</p> : null}

        <div className="flex items-center gap-3 text-[11px] text-faint mt-auto pt-1">
          {post.views != null ? (
            <span className="inline-flex items-center gap-1">
              <Eye size={12} /> {compactNumber(post.views)}
            </span>
          ) : null}
          {post.likes != null ? (
            <span className="inline-flex items-center gap-1">
              <Heart size={12} /> {compactNumber(post.likes)}
            </span>
          ) : null}
          <span className="ml-auto">{relTime(post.when)}</span>
        </div>

        <div className="flex items-center gap-1.5 pt-2 border-t border-border">
          <Button
            size="sm"
            variant="subtle"
            className="flex-1"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onInspire();
              } finally {
                setBusy(false);
              }
            }}
          >
            <Wand2 size={13} /> Inspire me
          </Button>
          {post.url ? (
            <Button size="sm" variant="ghost" onClick={() => window.open(post.url!, "_blank")}>
              <ExternalLink size={13} />
            </Button>
          ) : null}
        </div>
      </div>
    </Card>
  );
}

function relTime(iso: string): string {
  try {
    return formatDistanceToNow(new Date(iso), { addSuffix: true });
  } catch {
    return "";
  }
}

// ── Paste-a-post modal ──────────────────────────────────────────────────────
function AddPostModal({
  open,
  onClose,
  creators,
  onAdded,
}: {
  open: boolean;
  onClose: () => void;
  creators: { id: string; label: string }[];
  onAdded: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [form, setForm] = useState({
    creator_id: "",
    url: "",
    title: "",
    platform: "" as Platform | "",
    thumbnail_url: "",
    hook_text: "",
  });

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function fetchMetadata() {
    const url = form.url.trim();
    if (!url || !/^https?:\/\//i.test(url)) return;
    setFetching(true);
    try {
      const res = await fetch("/api/metadata/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (!data?.ok) {
        toast("Couldn't fetch — add details manually", "error");
        return;
      }
      setForm((f) => ({
        ...f,
        title: f.title || (data.title ?? ""),
        platform: f.platform || (data.platform ?? ""),
        thumbnail_url: f.thumbnail_url || (data.image ?? data.thumbnail ?? ""),
      }));
    } catch {
      toast("Couldn't fetch — add details manually", "error");
    } finally {
      setFetching(false);
    }
  }

  function reset() {
    setForm({ creator_id: "", url: "", title: "", platform: "", thumbnail_url: "", hook_text: "" });
  }

  async function submit() {
    if (!form.creator_id) {
      toast("Pick which creator this is from", "error");
      return;
    }
    if (!form.title.trim()) {
      toast("Add a title", "error");
      return;
    }
    setSaving(true);
    try {
      await createRecord(
        "creator_posts",
        {
          creator_id: form.creator_id,
          title: form.title,
          url: form.url || null,
          thumbnail_url: form.thumbnail_url || null,
          platform: form.platform || null,
          hook_text: form.hook_text || null,
          views: null,
          likes: null,
          notes: null,
          published_at: new Date().toISOString(),
          external_id: null,
          source: "manual",
        },
        PATH,
        form.title,
      );
      toast("Post added to your radar");
      reset();
      onAdded();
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
      title="Add a creator post"
      description="Paste a link from any platform — we'll try to prefill the details."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={saving}>
            {saving ? "Adding…" : "Add post"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Creator">
          <Select value={form.creator_id} onChange={(e) => set("creator_id", e.target.value)}>
            <option value="">— Select creator —</option>
            {creators.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="URL" hint={fetching ? "Fetching…" : "Paste a link and we'll prefill the empty fields."}>
          <div className="flex items-center gap-2">
            <Input
              value={form.url}
              onChange={(e) => set("url", e.target.value)}
              onBlur={fetchMetadata}
              placeholder="https://…"
              className="flex-1"
            />
            <Button variant="secondary" size="sm" type="button" onClick={fetchMetadata} disabled={fetching || !form.url.trim()}>
              {fetching ? <Spinner size={14} /> : "Fetch"}
            </Button>
          </div>
        </Field>
        <Field label="Title">
          <Input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="What the post is about" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Platform">
            <Select value={form.platform} onChange={(e) => set("platform", e.target.value as Platform | "")}>
              <option value="">— None —</option>
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {PLATFORM_META[p].label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Hook (optional)">
            <Input value={form.hook_text} onChange={(e) => set("hook_text", e.target.value)} placeholder="Opening line" />
          </Field>
        </div>
      </div>
    </Modal>
  );
}
