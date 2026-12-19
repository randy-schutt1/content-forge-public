"use client";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Users,
  Eye,
  Mic2,
  Gift,
  Ban,
  ShieldAlert,
  MessageSquare,
  Layers,
  Save,
  Languages,
  Target,
} from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Textarea, Input, TagInput } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { AutosaveIndicator, toast } from "@/components/ui/feedback";
import { PlatformBadge } from "@/components/ui/platform";
import { useAutosave } from "@/lib/hooks/use-autosave";
import { updateRecord } from "@/server/actions/crud";
import { PLATFORMS, PLATFORM_META, NICHES, NICHE_CATEGORIES, type Platform } from "@/lib/constants";
import type { BrandVoiceSettings } from "@/lib/types";

export function BrandVoiceEditor({ record }: { record: BrandVoiceSettings }) {
  const router = useRouter();
  const { value, update, state, flush } = useAutosave(
    record,
    async (val) => {
      await updateRecord("brand_voice_settings", record.id, val as unknown as Record<string, unknown>);
    },
    { delay: 1000 },
  );

  function set<K extends keyof BrandVoiceSettings>(k: K, v: BrandVoiceSettings[K]) {
    update({ [k]: v } as Partial<BrandVoiceSettings>);
  }
  function togglePlatform(p: Platform) {
    const has = value.default_platforms.includes(p);
    set("default_platforms", has ? value.default_platforms.filter((x) => x !== p) : [...value.default_platforms, p]);
  }
  const niches = value.target_niches ?? [];
  function toggleNiche(id: string) {
    const has = niches.includes(id);
    set("target_niches", has ? niches.filter((x) => x !== id) : [...niches, id]);
  }

  return (
    <PageContainer>
      <PageHeader
        title="Brand Voice / Settings"
        subtitle="Define how your content should sound, who it's for, and what it stands for."
        icon={<Sparkles size={18} />}
        actions={
          <div className="flex items-center gap-3">
            <AutosaveIndicator state={state} />
            <Button variant="primary" onClick={() => { flush(); toast("Brand voice saved"); router.refresh(); }}>
              <Save size={16} /> Save
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Brand Summary */}
        <SectionCard icon={<Sparkles size={15} />} title="Brand Summary" className="lg:col-span-2">
          <Textarea value={value.summary ?? ""} onChange={(e) => set("summary", e.target.value)} onBlur={flush} className="min-h-24" placeholder="A short description of your brand and what you stand for…" />
        </SectionCard>

        {/* Preview */}
        <SectionCard icon={<Eye size={15} />} title="Brand Voice Preview">
          <div className="rounded-lg bg-card-2 border border-border p-3 text-sm text-muted leading-relaxed">
            <p className="text-fg">{value.tone_words.slice(0, 3).join(", ") || "Set your tone words"}.</p>
            <p className="mt-2">{value.summary?.slice(0, 140) || "Your brand voice preview will appear here based on your settings."}</p>
            <div className="flex flex-wrap gap-1 mt-3">
              {value.tone_words.slice(0, 5).map((t) => <Badge key={t} tone="violet">{t}</Badge>)}
            </div>
          </div>
        </SectionCard>

        {/* Target Audience */}
        <SectionCard icon={<Users size={15} />} title="Target Audience">
          <Field label="Who are you talking to?">
            <Textarea value={value.audience ?? ""} onChange={(e) => set("audience", e.target.value)} onBlur={flush} className="min-h-20" />
          </Field>
          <Field label="Their pains" className="mt-3">
            <TagInput value={value.audience_pains} onChange={(v) => set("audience_pains", v)} />
          </Field>
          <Field label="Their desires" className="mt-3">
            <TagInput value={value.audience_desires} onChange={(v) => set("audience_desires", v)} />
          </Field>
        </SectionCard>

        {/* Target Niches */}
        <SectionCard icon={<Target size={15} />} title="Target Niches" className="lg:col-span-3">
          <p className="text-xs text-muted mb-3">
            Pick the business niches you create content for. Selected niches are available in the
            Mashup Builder so you can target one specifically.{" "}
            <span className="text-faint">{niches.length} selected</span>
          </p>
          <div className="space-y-4">
            {NICHE_CATEGORIES.map((cat) => (
              <div key={cat}>
                <h4 className="text-[11px] font-semibold uppercase tracking-wide text-faint mb-2">{cat}</h4>
                <div className="flex flex-wrap gap-2">
                  {NICHES.filter((n) => n.category === cat).map((n) => {
                    const active = niches.includes(n.id);
                    return (
                      <button
                        key={n.id}
                        onClick={() => toggleNiche(n.id)}
                        className={`inline-flex items-center rounded-lg border px-2.5 h-8 text-xs ${active ? "border-accent/40 bg-accent/10 text-fg" : "border-border bg-card-2 text-muted hover:text-fg"}`}
                      >
                        {n.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        {/* Voice & Tone */}
        <SectionCard icon={<Mic2 size={15} />} title="Voice & Tone">
          <Field label="Tone words">
            <TagInput value={value.tone_words} onChange={(v) => set("tone_words", v)} />
          </Field>
          <Field label="Values" className="mt-3">
            <TagInput value={value.values} onChange={(v) => set("values", v)} />
          </Field>
          <div className="grid grid-cols-2 gap-3 mt-3">
            <Field label="Do's">
              <TagInput value={value.voice_dos} onChange={(v) => set("voice_dos", v)} />
            </Field>
            <Field label="Don'ts">
              <TagInput value={value.voice_donts} onChange={(v) => set("voice_donts", v)} />
            </Field>
          </div>
        </SectionCard>

        {/* Offers */}
        <SectionCard icon={<Gift size={15} />} title="Offers">
          <TagInput value={value.offers} onChange={(v) => set("offers", v)} placeholder="Add an offer…" />
        </SectionCard>

        {/* CTAs */}
        <SectionCard icon={<MessageSquare size={15} />} title="Calls to Action">
          <TagInput value={value.ctas} onChange={(v) => set("ctas", v)} placeholder="Add a CTA…" />
        </SectionCard>

        {/* Banned words */}
        <SectionCard icon={<Ban size={15} />} title="Banned Words & Phrases">
          <TagInput value={value.banned_words} onChange={(v) => set("banned_words", v)} placeholder="Words to never use…" />
          <p className="text-[11px] text-faint mt-2">Integrity review flags content containing these.</p>
        </SectionCard>

        {/* Ethical boundaries */}
        <SectionCard icon={<ShieldAlert size={15} />} title="Ethical Boundaries">
          <TagInput value={value.ethical_boundaries} onChange={(v) => set("ethical_boundaries", v)} placeholder="A boundary you won't cross…" />
        </SectionCard>

        {/* Default platforms */}
        <SectionCard icon={<Layers size={15} />} title="Default Platforms">
          <div className="flex flex-wrap gap-2">
            {PLATFORMS.map((p) => {
              const active = value.default_platforms.includes(p);
              return (
                <button
                  key={p}
                  onClick={() => togglePlatform(p)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 h-8 text-xs ${active ? "border-accent/40 bg-accent/10 text-fg" : "border-border bg-card-2 text-muted"}`}
                >
                  <PlatformBadge platform={p} size={16} />
                  {PLATFORM_META[p].label}
                </button>
              );
            })}
          </div>
        </SectionCard>

        {/* Content preferences */}
        <SectionCard icon={<Sparkles size={15} />} title="Content Preferences">
          <TagInput value={value.content_preferences} onChange={(v) => set("content_preferences", v)} />
        </SectionCard>

        {/* Language */}
        <SectionCard icon={<Languages size={15} />} title="Language & Reading Level">
          <Field label="Language">
            <Input value={value.language ?? ""} onChange={(e) => set("language", e.target.value)} onBlur={flush} />
          </Field>
          <Field label="Reading level" className="mt-3">
            <Input value={value.reading_level ?? ""} onChange={(e) => set("reading_level", e.target.value)} onBlur={flush} />
          </Field>
        </SectionCard>
      </div>
    </PageContainer>
  );
}

function SectionCard({
  icon,
  title,
  children,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={`p-4 ${className ?? ""}`}>
      <div className="flex items-center gap-2 mb-3">
        <span className="text-accent">{icon}</span>
        <h3 className="text-sm font-semibold text-fg">{title}</h3>
      </div>
      {children}
    </Card>
  );
}
