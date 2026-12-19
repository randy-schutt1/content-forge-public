import { listRows, createRow } from "@/lib/data/repo";
import { BrandVoiceEditor } from "@/components/settings/brand-voice";
import type { BrandVoiceSettings } from "@/lib/types";

const EMPTY: Partial<BrandVoiceSettings> = {
  summary: "",
  audience: "",
  audience_pains: [],
  audience_desires: [],
  tone_words: [],
  values: [],
  voice_dos: [],
  voice_donts: [],
  banned_words: [],
  ethical_boundaries: [],
  offers: [],
  ctas: [],
  default_platforms: [],
  content_preferences: [],
  language: "English",
  reading_level: "",
};

export default async function BrandVoicePage() {
  let rows = await listRows("brand_voice_settings");
  if (rows.length === 0) {
    await createRow("brand_voice_settings", EMPTY as never);
    rows = await listRows("brand_voice_settings");
  }
  return <BrandVoiceEditor record={rows[0]} />;
}
