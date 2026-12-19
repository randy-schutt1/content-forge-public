"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Shuffle,
  Anchor,
  Layers,
  TrendingUp,
  Users,
  Target,
  Flame,
  Clapperboard,
  MousePointerClick,
  Sparkles,
  Save,
  RefreshCw,
  Wand2,
  CheckCircle2,
  Dices,
} from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, Field } from "@/components/ui/form";
import { ScoreRing } from "@/components/ui/score-ring";
import { Badge } from "@/components/ui/badge";
import { PlatformBadge } from "@/components/ui/platform";
import { toast } from "@/components/ui/feedback";
import { createRecord } from "@/server/actions/crud";
import { generateMashupIdea } from "@/server/actions/ai";
import { PLATFORMS, PLATFORM_META, NICHES, NICHE_CATEGORIES, nicheLabel, type Platform } from "@/lib/constants";
import { titleCase } from "@/lib/utils";
import { GuardedDraftsPanel, type PlaybookOpt } from "./guarded-drafts";

type Opt = { id: string; label: string; extra?: string };
type HookOpt = Opt & { creatorId?: string | null; creatorName?: string | null };

export function MashupBuilder({
  hooks,
  pillars,
  trends,
  creators,
  painPoints,
  frameworks,
  ctas,
  targetNiches = [],
  playbooks = [],
}: {
  hooks: HookOpt[];
  pillars: Opt[];
  trends: Opt[];
  creators: Opt[];
  painPoints: Opt[];
  frameworks: Opt[];
  ctas: Opt[];
  targetNiches?: string[];
  playbooks?: PlaybookOpt[];
}) {
  const router = useRouter();
  const [sel, setSel] = useState({
    hook: hooks[0]?.id ?? "",
    pillar: pillars[0]?.id ?? "",
    niche: targetNiches[0] ?? "",
    trend: "",
    creator: "",
    pain: painPoints[0]?.id ?? "",
    framework: frameworks[0]?.id ?? "",
    platform: "instagram" as Platform,
    cta: ctas[0]?.id ?? "",
  });
  const [generated, setGenerated] = useState<null | {
    title: string;
    talkingPoints: string[];
    caption: string;
    hook: string;
    cta: string;
  }>(null);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  // Filter the Hook picker to one creator (Cooper / Mariah / anyone). "" = all.
  const [hookCreator, setHookCreator] = useState<string>("");

  function pick(list: Opt[], id: string) {
    return list.find((o) => o.id === id);
  }

  function set<K extends keyof typeof sel>(k: K, v: (typeof sel)[K]) {
    setSel((s) => ({ ...s, [k]: v }));
  }

  // Creators that actually have hooks, for the hook-source dropdown.
  const hookCreators = useMemo(() => {
    const m = new Map<string, string>();
    hooks.forEach((h) => { if (h.creatorId && h.creatorName) m.set(h.creatorId, h.creatorName); });
    return [...m.entries()].map(([id, name]) => ({ id, name }));
  }, [hooks]);
  const hasOwnHooks = hooks.some((h) => !h.creatorId);
  const hookOptions = useMemo(() => {
    if (!hookCreator) return hooks;
    if (hookCreator === "__mine__") return hooks.filter((h) => !h.creatorId);
    return hooks.filter((h) => h.creatorId === hookCreator);
  }, [hooks, hookCreator]);

  const rnd = (arr: Opt[]) => (arr.length ? arr[Math.floor(Math.random() * arr.length)].id : "");

  // Re-roll a single field (dice button on each ingredient).
  function shuffleField<K extends keyof typeof sel>(k: K, list: Opt[]) {
    set(k, rnd(list) as (typeof sel)[K]);
  }
  function shuffleHook() { set("hook", rnd(hookOptions)); }

  function shuffle() {
    setSel({
      hook: rnd(hookOptions),
      pillar: rnd(pillars),
      niche: NICHES[Math.floor(Math.random() * NICHES.length)].id,
      trend: rnd(trends),
      creator: rnd(creators),
      pain: rnd(painPoints),
      framework: rnd(frameworks),
      platform: PLATFORMS[Math.floor(Math.random() * 6)],
      cta: rnd(ctas),
    });
  }

  const score = useMemo(() => {
    let s = 40;
    if (sel.hook) s += 18;
    if (sel.pillar) s += 10;
    if (sel.niche) s += 6;
    if (sel.pain) s += 12;
    if (sel.trend) s += 8;
    if (sel.framework) s += 8;
    if (sel.cta) s += 6;
    if (sel.creator) s += 4;
    return Math.min(98, s);
  }, [sel]);

  function composeLocal() {
    const hook = pick(hooks, sel.hook)?.label ?? "A scroll-stopping hook";
    const pillar = pick(pillars, sel.pillar)?.label ?? "your niche";
    const niche = nicheLabel(sel.niche);
    const audience = niche ? `${niche} owners` : "your audience";
    const pain = pick(painPoints, sel.pain)?.label;
    const trend = pick(trends, sel.trend)?.label;
    const framework = pick(frameworks, sel.framework)?.label ?? "Talking head";
    const ctaText = pick(ctas, sel.cta)?.label ?? "Follow for more.";
    const talkingPoints = [
      `Open with the hook: "${hook}"`,
      niche ? `Speak directly to ${audience} — use their language` : `Speak directly to your audience`,
      pain ? `Name the pain: ${pain}` : `Frame the problem ${audience} face in ${pillar}`,
      trend ? `Tie it to the trend: ${trend}` : `Share the core insight from ${pillar}`,
      `Deliver the value as a ${framework.toLowerCase()} — keep it concrete with one real example`,
      `Close with the CTA: ${ctaText}`,
    ];
    const caption = `${hook}\n\n${niche ? `If you run ${niche.toLowerCase()}, here's` : "Here's"} what most people miss about ${pillar.toLowerCase()}${pain ? ` — especially when it comes to ${pain.toLowerCase()}` : ""}.\n\n${ctaText}`;
    return { title: hook, talkingPoints, caption, hook, cta: ctaText };
  }

  async function generate() {
    setGenerating(true);
    const local = composeLocal();
    try {
      const res = await generateMashupIdea({
        hook: pick(hooks, sel.hook)?.label,
        pillar: pick(pillars, sel.pillar)?.label,
        niche: nicheLabel(sel.niche),
        painPoint: pick(painPoints, sel.pain)?.label,
        trend: pick(trends, sel.trend)?.label,
        framework: pick(frameworks, sel.framework)?.label,
        cta: pick(ctas, sel.cta)?.label,
        platform: PLATFORM_META[sel.platform].label,
      });
      if (res.ok) {
        setGenerated({ ...res.data, hook: local.hook, cta: local.cta });
        toast("Idea generated with AI");
      } else {
        setGenerated(local);
        toast(res.error.includes("not configured") ? "Drafted (add AI_API_KEY for AI)" : "Drafted from ingredients", "info");
      }
    } catch {
      setGenerated(local);
      toast("Drafted from ingredients", "info");
    } finally {
      setGenerating(false);
    }
  }

  async function save() {
    if (!generated) return;
    setSaving(true);
    const row = await createRecord(
      "content_items",
      {
        title: generated.title,
        status: "idea",
        priority: "medium",
        primary_platform: sel.platform,
        platforms: [{ platform: sel.platform }],
        pillar_id: sel.pillar || null,
        hook_id: sel.hook || null,
        trend_id: sel.trend || null,
        creator_id: sel.creator || null,
        visual_framework_id: sel.framework || null,
        hook_text: generated.hook,
        caption: generated.caption,
        cta_text: generated.cta,
        script: generated.talkingPoints.map((t, i) => `${i + 1}. ${t}`).join("\n"),
        tags: ["mashup"],
        quality_score: score,
      },
      "/content",
      generated.title,
    );
    setSaving(false);
    toast("Saved to Content Library");
    router.push(`/content/${(row as { id: string }).id}`);
  }

  return (
    <PageContainer>
      <PageHeader
        title="Mashup Builder"
        subtitle="Combine hooks, pillars, trends, creators, and frameworks into fresh content ideas."
        icon={<Shuffle size={18} />}
        actions={
          <>
            <Button variant="secondary" onClick={shuffle} disabled={generating}><RefreshCw size={15} /> Shuffle</Button>
            <Button variant="primary" onClick={generate} disabled={generating}><Wand2 size={16} /> {generating ? "Generating…" : "Generate Idea"}</Button>
          </>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-[320px_1fr_300px] gap-4">
        {/* Ingredients */}
        <Card className="p-4 space-y-3 h-fit">
          <h3 className="text-sm font-semibold flex items-center gap-2 mb-1"><Sparkles size={15} className="text-accent" /> Ingredients</h3>

          {/* Hook + its creator source */}
          <div className="rounded-lg border border-border/60 bg-card-2/40 p-2.5 space-y-2">
            {hookCreators.length ? (
              <div>
                <label className="text-[11px] font-medium text-faint mb-1 flex items-center gap-1.5"><Users size={12} /> Hook source</label>
                <Select
                  value={hookCreator}
                  onChange={(e) => {
                    const c = e.target.value;
                    setHookCreator(c);
                    const next = c === "" ? hooks : c === "__mine__" ? hooks.filter((h) => !h.creatorId) : hooks.filter((h) => h.creatorId === c);
                    if (!next.find((h) => h.id === sel.hook)) set("hook", next[0]?.id ?? "");
                  }}
                >
                  <option value="">Any creator</option>
                  {hasOwnHooks ? <option value="__mine__">My hooks</option> : null}
                  {hookCreators.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </div>
            ) : null}
            <Ingredient icon={<Anchor size={14} />} label="Hook" value={sel.hook} options={hookOptions} onChange={(v) => set("hook", v)} onShuffle={shuffleHook} />
          </div>

          <Ingredient icon={<Layers size={14} />} label="Pillar" value={sel.pillar} options={pillars} onChange={(v) => set("pillar", v)} onShuffle={() => shuffleField("pillar", pillars)} />
          <NicheSelect value={sel.niche} targetNiches={targetNiches} onChange={(v) => set("niche", v)} onShuffle={() => set("niche", NICHES[Math.floor(Math.random() * NICHES.length)].id)} />
          <Ingredient icon={<Flame size={14} />} label="Pain Point" value={sel.pain} options={painPoints} onChange={(v) => set("pain", v)} onShuffle={() => shuffleField("pain", painPoints)} />
          <Ingredient icon={<TrendingUp size={14} />} label="Trend" value={sel.trend} options={trends} onChange={(v) => set("trend", v)} onShuffle={() => shuffleField("trend", trends)} allowNone />
          <Ingredient icon={<Clapperboard size={14} />} label="Visual Framework" value={sel.framework} options={frameworks} onChange={(v) => set("framework", v)} onShuffle={() => shuffleField("framework", frameworks)} />
          <Ingredient icon={<Users size={14} />} label="Creator Inspiration" value={sel.creator} options={creators} onChange={(v) => set("creator", v)} onShuffle={() => shuffleField("creator", creators)} allowNone />
          <Ingredient icon={<MousePointerClick size={14} />} label="CTA" value={sel.cta} options={ctas} onChange={(v) => set("cta", v)} onShuffle={() => shuffleField("cta", ctas)} allowNone />
          <Field label="Platform">
            <Select value={sel.platform} onChange={(e) => set("platform", e.target.value as Platform)}>
              {PLATFORMS.map((p) => <option key={p} value={p}>{PLATFORM_META[p].label}</option>)}
            </Select>
          </Field>
        </Card>

        {/* Generated idea */}
        <Card className="p-5 min-h-[400px]">
          {!generated ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <div className="h-14 w-14 rounded-2xl cf-accent-grad flex items-center justify-center mb-4">
                <Wand2 size={24} className="text-white" />
              </div>
              <h3 className="text-base font-semibold">Generate your next idea</h3>
              <p className="text-sm text-muted mt-1 max-w-sm">Pick your ingredients on the left, then hit Generate to compose a content idea you can edit and save.</p>
              <Button variant="primary" className="mt-5" onClick={generate} disabled={generating}><Wand2 size={16} /> {generating ? "Generating…" : "Generate Idea"}</Button>
            </div>
          ) : (
            <div className="space-y-5 cf-fade-in">
              <div>
                <span className="text-xs text-muted">Generated Idea</span>
                <h2 className="text-xl font-semibold mt-1">{generated.title}</h2>
                <div className="flex items-center gap-2 mt-2">
                  <PlatformBadge platform={sel.platform} size={20} />
                  <Badge tone="violet">{titleCase(pick(frameworks, sel.framework)?.label ?? "")}</Badge>
                  <Badge tone="neutral">mashup</Badge>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-semibold mb-2 flex items-center gap-2"><Sparkles size={14} className="text-accent" /> Script / Talking Points</h4>
                <ol className="space-y-1.5">
                  {generated.talkingPoints.map((t, i) => (
                    <li key={i} className="flex gap-2.5 text-sm text-fg">
                      <span className="h-5 w-5 rounded-md bg-accent/15 text-accent text-xs flex items-center justify-center shrink-0">{i + 1}</span>
                      {t}
                    </li>
                  ))}
                </ol>
              </div>

              <div>
                <h4 className="text-sm font-semibold mb-2">Caption</h4>
                <div className="rounded-lg bg-card-2 border border-border p-3 text-sm text-muted whitespace-pre-line">{generated.caption}</div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <Button variant="secondary" onClick={generate} disabled={generating}><RefreshCw size={15} /> {generating ? "Remixing…" : "Remix"}</Button>
                <Button variant="primary" onClick={save} disabled={saving}><Save size={16} /> {saving ? "Saving…" : "Save to Library"}</Button>
              </div>
            </div>
          )}
        </Card>

        {/* Score & analysis */}
        <div className="space-y-4">
          <Card className="p-4 flex flex-col items-center text-center">
            <ScoreRing value={generated ? score : null} size={88} label="Score" />
            <p className="text-sm font-semibold mt-3">Content Score</p>
            <p className="text-xs text-muted mt-0.5">Based on ingredient completeness and proven combinations.</p>
          </Card>

          <Card className="p-4">
            <h4 className="text-sm font-semibold mb-2 flex items-center gap-2"><CheckCircle2 size={14} className="text-success" /> Why This Works</h4>
            <ul className="space-y-1.5 text-xs text-muted">
              <li className="flex gap-2"><span className="text-success">✓</span> Pairs a proven hook with a clear pain point</li>
              <li className="flex gap-2"><span className="text-success">✓</span> Anchored to a real content pillar</li>
              {sel.trend ? <li className="flex gap-2"><span className="text-success">✓</span> Rides a current trend for reach</li> : null}
              <li className="flex gap-2"><span className="text-success">✓</span> Ends with a concrete CTA</li>
            </ul>
          </Card>

          <Card className="p-4">
            <h4 className="text-sm font-semibold mb-2">Source Ingredients</h4>
            <div className="space-y-1.5 text-xs">
              {[
                ["Hook", pick(hooks, sel.hook)?.label],
                ["Pillar", pick(pillars, sel.pillar)?.label],
                ["Niche", nicheLabel(sel.niche)],
                ["Pain Point", pick(painPoints, sel.pain)?.label],
                ["Trend", pick(trends, sel.trend)?.label],
                ["Framework", pick(frameworks, sel.framework)?.label],
              ].map(([k, v]) =>
                v ? (
                  <div key={k} className="flex justify-between gap-2">
                    <span className="text-faint">{k}</span>
                    <span className="text-fg text-right truncate max-w-40">{v}</span>
                  </div>
                ) : null,
              )}
            </div>
          </Card>
        </div>
      </div>

      <GuardedDraftsPanel playbooks={playbooks} />
    </PageContainer>
  );
}

function ShuffleBtn({ onClick, title }: { onClick: () => void; title: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="h-6 w-6 rounded-md border border-border bg-card-2 text-faint hover:text-accent hover:border-accent/40 flex items-center justify-center transition-colors shrink-0"
    >
      <Dices size={13} />
    </button>
  );
}

function Ingredient({
  icon,
  label,
  value,
  options,
  onChange,
  onShuffle,
  allowNone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  options: Opt[];
  onChange: (v: string) => void;
  onShuffle?: () => void;
  allowNone?: boolean;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-xs font-medium text-muted flex items-center gap-1.5">
          <span className="text-faint">{icon}</span> {label}
        </label>
        {onShuffle ? <ShuffleBtn onClick={onShuffle} title={`Shuffle ${label.toLowerCase()}`} /> : null}
      </div>
      <Select value={value} onChange={(e) => onChange(e.target.value)}>
        {allowNone ? <option value="">— None —</option> : null}
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </Select>
    </div>
  );
}

function NicheSelect({
  value,
  targetNiches,
  onChange,
  onShuffle,
}: {
  value: string;
  targetNiches: string[];
  onChange: (v: string) => void;
  onShuffle?: () => void;
}) {
  const saved = NICHES.filter((n) => targetNiches.includes(n.id));
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-xs font-medium text-muted flex items-center gap-1.5">
          <span className="text-faint"><Target size={14} /></span> Niche / Audience
        </label>
        {onShuffle ? <ShuffleBtn onClick={onShuffle} title="Shuffle niche" /> : null}
      </div>
      <Select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">— Any audience —</option>
        {saved.length ? (
          <optgroup label="★ Your Niches">
            {saved.map((n) => (
              <option key={`saved-${n.id}`} value={n.id}>
                {n.label}
              </option>
            ))}
          </optgroup>
        ) : null}
        {NICHE_CATEGORIES.map((cat) => (
          <optgroup key={cat} label={cat}>
            {NICHES.filter((n) => n.category === cat).map((n) => (
              <option key={n.id} value={n.id}>
                {n.label}
              </option>
            ))}
          </optgroup>
        ))}
      </Select>
    </div>
  );
}
