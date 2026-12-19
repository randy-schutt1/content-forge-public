import Link from "next/link";
import {
  Lightbulb,
  CalendarClock,
  Loader,
  CalendarDays,
  Gauge,
  ArrowRight,
  TrendingUp,
  AlertTriangle,
  Sparkles,
  Eye,
  Heart,
  UserPlus,
  Trophy,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getDashboardData, getLookups } from "@/server/queries";
import { PageContainer } from "@/components/layout/page-header";
import { MetricCard, Card } from "@/components/ui/card";
import { ContentStatusPill } from "@/components/ui/status";
import { ScoreRing } from "@/components/ui/score-ring";
import { Badge } from "@/components/ui/badge";
import { PlatformRow } from "@/components/ui/platform";
import { EmptyState } from "@/components/ui/feedback";
import { compactNumber, pct, titleCase } from "@/lib/utils";
import { PIPELINE_STATUSES } from "@/lib/constants";
import { format } from "date-fns";
import type { Platform } from "@/lib/constants";

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export default async function DashboardPage() {
  const [user, data, lookups] = await Promise.all([getCurrentUser(), getDashboardData(), getLookups()]);
  const firstName = user?.name.split(" ")[0] ?? "there";
  const { counts, scheduledToday, pipeline, needsAttention, trendsToWatch, performance } = data;

  const pipelineCols = [
    { label: "Ideas", items: pipeline.ideas, status: "idea" as const },
    { label: "In Progress", items: pipeline.drafting, status: "drafting" as const },
    { label: "Scheduled", items: pipeline.scheduled, status: "scheduled" as const },
    { label: "Published", items: pipeline.posted, status: "posted" as const },
  ];

  return (
    <PageContainer>
      {/* Greeting */}
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <p className="text-xs text-muted">Dashboard · Command Center</p>
          <h1 className="text-2xl font-semibold tracking-tight mt-1">
            {greeting()}, {firstName} <span className="inline-block">👋</span>
          </h1>
          <p className="text-sm text-muted mt-0.5">Here&apos;s what&apos;s happening with your content today.</p>
        </div>
        <Link
          href="/content?new=1"
          className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-accent text-accent-fg text-sm font-medium hover:bg-accent-hover"
        >
          <Sparkles size={16} /> Create content
        </Link>
      </div>

      {/* Metric row */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        <MetricCard label="Ideas" value={counts.ideas} icon={<Lightbulb size={16} />} hint="ready to develop" />
        <MetricCard label="Scheduled" value={counts.scheduled} icon={<CalendarClock size={16} />} deltaTone="up" delta="On track" />
        <MetricCard label="In Progress" value={counts.inProgress} icon={<Loader size={16} />} hint="in production" />
        <MetricCard label="This Week" value={counts.calendarDays} icon={<CalendarDays size={16} />} hint="scheduled posts" />
        <MetricCard
          label="Content Score"
          value={
            <span className="flex items-center gap-2">
              {counts.avgScore}
              <span className="text-xs text-success font-normal">avg</span>
            </span>
          }
          icon={<Gauge size={16} />}
          deltaTone="up"
          delta="+4 this week"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Today's schedule */}
        <Card className="xl:col-span-1 flex flex-col">
          <div className="flex items-center justify-between px-5 pt-4 pb-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <CalendarClock size={15} className="text-accent" /> Today&apos;s Schedule
            </h3>
            <Link href="/calendar" className="text-xs text-accent hover:underline">
              View calendar
            </Link>
          </div>
          <div className="px-3 pb-3 flex-1">
            {scheduledToday.length === 0 ? (
              <EmptyState
                icon={<CalendarDays size={22} />}
                title="Nothing scheduled today"
                description="Drop an idea onto a date to plan your day."
                className="py-10"
              />
            ) : (
              <div className="space-y-1.5">
                {scheduledToday.map((c) => (
                  <Link
                    key={c.id}
                    href={`/content/${c.id}`}
                    className="flex items-center gap-3 rounded-lg px-2.5 py-2 hover:bg-card-2 transition-colors"
                  >
                    <span className="text-xs text-faint tabular-nums w-12 shrink-0">
                      {c.scheduled_at ? format(new Date(c.scheduled_at), "h:mm a") : "—"}
                    </span>
                    <span className="flex-1 text-sm text-fg truncate">{c.title}</span>
                    <PlatformRow platforms={c.platforms.map((p) => p.platform as Platform)} size={18} max={2} />
                    <ContentStatusPill status={c.status} />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </Card>

        {/* Content pipeline */}
        <Card className="xl:col-span-2">
          <div className="flex items-center justify-between px-5 pt-4 pb-3">
            <h3 className="text-sm font-semibold">Content Pipeline</h3>
            <Link href="/content" className="text-xs text-accent hover:underline">
              Open library
            </Link>
          </div>
          <div className="px-4 pb-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
            {pipelineCols.map((col) => (
              <div key={col.label} className="rounded-xl bg-card-2/60 border border-border p-2.5 min-h-44">
                <div className="flex items-center justify-between px-1 mb-2">
                  <span className="text-xs font-semibold text-muted">{col.label}</span>
                  <span className="text-[10px] text-faint tabular-nums">{col.items.length}</span>
                </div>
                <div className="space-y-1.5">
                  {col.items.slice(0, 4).map((c) => (
                    <Link
                      key={c.id}
                      href={`/content/${c.id}`}
                      className="block rounded-lg bg-card border border-border px-2.5 py-2 hover:border-border-strong transition-colors"
                    >
                      <p className="text-xs text-fg line-clamp-2 leading-snug">{c.title}</p>
                      <div className="flex items-center gap-1.5 mt-1.5">
                        <PlatformRow platforms={c.platforms.map((p) => p.platform as Platform)} size={14} max={2} />
                        {c.quality_score != null ? (
                          <span className="text-[10px] text-faint ml-auto tabular-nums">{c.quality_score}</span>
                        ) : null}
                      </div>
                    </Link>
                  ))}
                  {col.items.length === 0 ? (
                    <p className="text-[11px] text-faint px-1 py-3 text-center">Empty</p>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Trends */}
        <Card>
          <div className="flex items-center justify-between px-5 pt-4 pb-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <TrendingUp size={15} className="text-info" /> Trends Worth Watching
            </h3>
            <Link href="/trends" className="text-xs text-accent hover:underline">
              All
            </Link>
          </div>
          <div className="px-3 pb-3 space-y-1">
            {trendsToWatch.map((t) => (
              <Link key={t.id} href="/trends" className="flex items-center gap-3 rounded-lg px-2.5 py-2 hover:bg-card-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-fg truncate">{t.title}</p>
                  <p className="text-[11px] text-faint">{t.category} · {t.source}</p>
                </div>
                <Badge tone="green">{t.relevance_score ?? "—"}</Badge>
              </Link>
            ))}
          </div>
        </Card>

        {/* Needs attention */}
        <Card>
          <div className="flex items-center justify-between px-5 pt-4 pb-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <AlertTriangle size={15} className="text-warning" /> Needs Your Attention
            </h3>
          </div>
          <div className="px-3 pb-3 space-y-1">
            {needsAttention.length === 0 ? (
              <p className="text-xs text-faint px-3 py-6 text-center">All clear — nothing needs review.</p>
            ) : (
              needsAttention.map((c) => (
                <Link key={c.id} href={`/content/${c.id}`} className="flex items-center gap-3 rounded-lg px-2.5 py-2 hover:bg-card-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-warning shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-fg truncate">{c.title}</p>
                    <p className="text-[11px] text-faint">
                      {c.integrity_status === "not_reviewed" ? "Needs integrity review" : "Missing script"}
                    </p>
                  </div>
                  <ArrowRight size={14} className="text-faint" />
                </Link>
              ))
            )}
          </div>
        </Card>

        {/* Recommended actions */}
        <Card>
          <div className="flex items-center justify-between px-5 pt-4 pb-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Sparkles size={15} className="text-accent" /> Recommended Next Actions
            </h3>
          </div>
          <div className="px-3 pb-3 space-y-1.5">
            {[
              { label: "Turn GPT-4o trend into content", href: "/trends" },
              { label: `Develop ${counts.ideas} pending ideas`, href: "/content" },
              { label: "Review content missing integrity check", href: "/content" },
              { label: "Repurpose your top performer", href: "/performance" },
            ].map((a) => (
              <Link
                key={a.label}
                href={a.href}
                className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card-2/50 px-3 py-2.5 hover:border-accent/40 transition-colors"
              >
                <span className="text-sm text-fg">{a.label}</span>
                <ArrowRight size={14} className="text-accent" />
              </Link>
            ))}
          </div>
        </Card>
      </div>

      {/* Performance snapshot */}
      <Card>
        <div className="flex items-center justify-between px-5 pt-4 pb-1">
          <h3 className="text-sm font-semibold">Recent Performance Snapshot</h3>
          <Link href="/performance" className="text-xs text-accent hover:underline">
            Full report
          </Link>
        </div>
        <div className="px-5 py-4 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-info/12 flex items-center justify-center text-info">
              <Eye size={18} />
            </div>
            <div>
              <p className="text-lg font-semibold tabular-nums">{compactNumber(performance.totalViews)}</p>
              <p className="text-xs text-muted">Total views</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-success/12 flex items-center justify-center text-success">
              <Heart size={18} />
            </div>
            <div>
              <p className="text-lg font-semibold tabular-nums">{pct(performance.avgEngagement)}</p>
              <p className="text-xs text-muted">Avg engagement</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-accent/12 flex items-center justify-center text-accent">
              <UserPlus size={18} />
            </div>
            <div>
              <p className="text-lg font-semibold tabular-nums">+{compactNumber(performance.totalFollowers)}</p>
              <p className="text-xs text-muted">New followers</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-warning/12 flex items-center justify-center text-warning">
              <Trophy size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">{performance.topPerformer?.title ?? "—"}</p>
              <p className="text-xs text-muted">Top performer · {compactNumber(performance.topPerformer?.views ?? 0)} views</p>
            </div>
          </div>
        </div>
      </Card>
    </PageContainer>
  );
}
