import { listRows } from "@/lib/data/repo";
import { MashupBuilder } from "@/components/mashup/mashup-builder";
import type { BrandVoiceSettings } from "@/lib/types";

export default async function MashupPage() {
  const [hooks, pillars, trends, creators, painPoints, frameworks, ctas, brandVoice, allPlaybooks] = await Promise.all([
    listRows("hooks"),
    listRows("pillars"),
    listRows("trends"),
    listRows("creators"),
    listRows("pain_points"),
    listRows("visual_frameworks"),
    listRows("ctas"),
    listRows("brand_voice_settings"),
    listRows("playbooks"),
  ]);
  const targetNiches = (brandVoice[0] as BrandVoiceSettings | undefined)?.target_niches ?? [];
  // Latest playbook per creator, labelled by creator name (listRows is newest-first).
  const creatorName = new Map(creators.map((c) => [c.id, c.name]));
  const seen = new Set<string>();
  const playbooks = allPlaybooks
    .filter((p) => (seen.has(p.creator_id) ? false : (seen.add(p.creator_id), true)))
    .map((p) => ({ id: p.id, label: creatorName.get(p.creator_id) ?? p.title }));

  return (
    <MashupBuilder
      hooks={hooks.map((h) => ({
        id: h.id,
        label: h.title,
        creatorId: h.creator_id ?? null,
        creatorName: h.creator_id ? creatorName.get(h.creator_id) ?? null : null,
      }))}
      pillars={pillars.map((p) => ({ id: p.id, label: p.name }))}
      trends={trends.map((t) => ({ id: t.id, label: t.title }))}
      creators={creators.map((c) => ({ id: c.id, label: c.name }))}
      painPoints={painPoints.map((p) => ({ id: p.id, label: p.title }))}
      frameworks={frameworks.map((f) => ({ id: f.id, label: f.name }))}
      ctas={ctas.map((c) => ({ id: c.id, label: c.text }))}
      targetNiches={targetNiches}
      playbooks={playbooks}
    />
  );
}
