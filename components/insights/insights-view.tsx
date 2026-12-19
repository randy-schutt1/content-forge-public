"use client";
import {
  Lightbulb,
  Eye,
  Heart,
  UserPlus,
  Target,
  Bookmark,
  TrendingUp,
  Anchor,
  Layers,
  AlertTriangle,
  Sparkles,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import Link from "next/link";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { format } from "date-fns";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { MetricCard } from "@/components/ui/card";
import { Progress } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { compactNumber, pct } from "@/lib/utils";
import { PLATFORM_META, type Platform } from "@/lib/constants";
import type { InsightsData } from "@/server/queries";

export function InsightsView({ data }: { data: InsightsData }) {
  const { totals, byPlatform, byFormat, byPillar, byHook, overTime, topContent, gaps, ideasToCreate } = data;
  const chartData = overTime.map((p) => ({ name: format(new Date(p.date), "MMM d"), views: p.views }));
  const maxFormat = Math.max(1, ...byFormat.map((p) => p.views));
  const pieColors = ["#7c5cff", "#ec4899", "#38bdf8", "#34d399", "#fbbf24", "#22d3ee"];

  return (
    <PageContainer>
      <PageHeader
        title="Insights"
        subtitle="What's working, where the gaps are, and what to create next."
        icon={<Lightbulb size={18} />}
      />

      {/* Top metrics */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <MetricCard label="Total Views" value={compactNumber(totals.views)} icon={<Eye size={16} />} deltaTone="up" delta="+12%" />
        <MetricCard label="Avg Engagement" value={pct(totals.engagement)} icon={<Heart size={16} />} deltaTone="up" delta="+0.4%" />
        <MetricCard label="Followers" value={`+${compactNumber(totals.followers)}`} icon={<UserPlus size={16} />} />
        <MetricCard label="Leads" value={compactNumber(totals.leads)} icon={<Target size={16} />} />
        <MetricCard label="Saves" value={compactNumber(totals.saves)} icon={<Bookmark size={16} />} />
        <MetricCard label="Posts Tracked" value={totals.posts} icon={<TrendingUp size={16} />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Performance over time */}
        <Card className="lg:col-span-2 p-4">
          <h3 className="text-sm font-semibold mb-3">Performance Over Time</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
                <defs>
                  <linearGradient id="insViews" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#7c5cff" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="#7c5cff" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="name" tick={{ fill: "#62627a", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ background: "#181826", border: "1px solid #2c2c40", borderRadius: 12, fontSize: 12 }}
                  labelStyle={{ color: "#9a9ab0" }}
                  formatter={(v: number) => [compactNumber(v), "Views"]}
                />
                <Area type="monotone" dataKey="views" stroke="#7c5cff" strokeWidth={2} fill="url(#insViews)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Platform donut */}
        <Card className="p-4">
          <h3 className="text-sm font-semibold mb-3">Top Platforms</h3>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={byPlatform} dataKey="views" nameKey="label" innerRadius={42} outerRadius={62} paddingAngle={2} stroke="none">
                  {byPlatform.map((entry, i) => (
                    <Cell key={i} fill={PLATFORM_META[entry.key as Platform]?.color ?? pieColors[i % pieColors.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: "#181826", border: "1px solid #2c2c40", borderRadius: 12, fontSize: 12 }} formatter={(v: number) => compactNumber(v)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1 mt-2">
            {byPlatform.slice(0, 4).map((p) => (
              <div key={p.key} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-muted">
                  <span className="h-2 w-2 rounded-full" style={{ background: PLATFORM_META[p.key as Platform]?.color }} />
                  {PLATFORM_META[p.key as Platform]?.label ?? p.label}
                </span>
                <span className="text-fg tabular-nums">{compactNumber(p.views)}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Top hooks */}
        <Card className="p-4">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2"><Anchor size={15} className="text-accent" /> Top Performing Hooks</h3>
          <div className="space-y-2">
            {byHook.slice(0, 5).map((h, i) => (
              <div key={h.key} className="flex items-center gap-2.5">
                <span className="text-xs text-faint w-4">{i + 1}</span>
                <span className="flex-1 text-sm text-fg truncate">{h.label}</span>
                <span className="text-xs text-muted tabular-nums">{compactNumber(h.views)}</span>
              </div>
            ))}
            {byHook.length === 0 ? <p className="text-xs text-faint">No data yet.</p> : null}
          </div>
        </Card>

        {/* Top pillars */}
        <Card className="p-4">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2"><Layers size={15} className="text-accent" /> Top Performing Pillars</h3>
          <div className="space-y-3">
            {byPillar.slice(0, 5).map((p) => (
              <div key={p.key}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-fg">{p.label}</span>
                  <span className="text-muted tabular-nums">{compactNumber(p.views)}</span>
                </div>
                <Progress value={(p.views / Math.max(1, byPillar[0].views)) * 100} />
              </div>
            ))}
          </div>
        </Card>

        {/* Top formats */}
        <Card className="p-4">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2"><Sparkles size={15} className="text-accent" /> Top Formats</h3>
          <div className="space-y-3">
            {byFormat.slice(0, 5).map((f) => (
              <div key={f.key}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-fg capitalize">{f.label}</span>
                  <span className="text-muted tabular-nums">{compactNumber(f.views)}</span>
                </div>
                <Progress value={(f.views / maxFormat) * 100} tone="success" />
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Content gaps */}
        <Card className="p-4">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2"><AlertTriangle size={15} className="text-warning" /> Content Gaps</h3>
          <div className="space-y-2">
            {gaps.map((g) => (
              <div key={g.name} className="flex items-center justify-between rounded-lg bg-card-2 border border-border px-3 py-2">
                <span className="flex items-center gap-2 text-sm">
                  <span className="h-2 w-2 rounded-full" style={{ background: g.color }} />
                  {g.name}
                </span>
                <Badge tone={g.count < 2 ? "red" : "amber"}>{g.count} pieces</Badge>
              </div>
            ))}
          </div>
        </Card>

        {/* What to create next */}
        <Card className="p-4 lg:col-span-2">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2"><Lightbulb size={15} className="text-accent" /> What to Create Next</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {ideasToCreate.length === 0 ? (
              <p className="text-xs text-faint">Mark trends as "Create Content" to surface ideas here.</p>
            ) : (
              ideasToCreate.map((idea, i) => (
                <Link key={i} href="/trends" className="flex items-start gap-2.5 rounded-lg border border-border bg-card-2/50 px-3 py-2.5 hover:border-accent/40">
                  <Sparkles size={14} className="text-accent mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm text-fg">{idea.title}</p>
                    <p className="text-[11px] text-faint">From: {idea.source}</p>
                  </div>
                </Link>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Top content to repurpose */}
      <Card className="p-4">
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2"><CheckCircle2 size={15} className="text-success" /> Top Content to Repurpose</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
          {topContent.map((c) => (
            <div key={c.id} className="flex items-center gap-3 rounded-lg border border-border bg-card-2/50 px-3 py-2.5">
              <div className="h-9 w-9 rounded-lg bg-elevated flex items-center justify-center text-faint shrink-0">
                {c.platform ? PLATFORM_META[c.platform as Platform].short : "—"}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-fg truncate">{c.title}</p>
                <p className="text-[11px] text-faint">{compactNumber(c.views)} views · {pct(c.engagement_rate)}</p>
              </div>
              <ArrowRight size={14} className="text-faint" />
            </div>
          ))}
        </div>
      </Card>
    </PageContainer>
  );
}
