"use server";

import { getWorkspaceContext } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const MAX_BYTES = 8 * 1024 * 1024; // 8MB
const MAX_DATA_URL_BYTES = 2 * 1024 * 1024; // ~2MB cap for local data URLs
const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif"];
const PUBLIC_BUCKET = "content-forge-thumbnails";

export type UploadResult = { ok: true; url: string } | { ok: false; error: string };

function safeFileName(name: string): string {
  const base = name.split("/").pop()?.split("\\").pop() ?? "upload";
  return base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "upload";
}

export async function uploadFile(formData: FormData): Promise<UploadResult> {
  const file = formData.get("file") as File | null;
  const bucket = String(formData.get("bucket") ?? PUBLIC_BUCKET);

  if (!file || typeof file === "string" || file.size === 0) {
    return { ok: false, error: "No file provided" };
  }
  if (file.size > MAX_BYTES) {
    return { ok: false, error: "File too large (max 8MB)" };
  }
  if (!file.type.startsWith("image/") || !ALLOWED_TYPES.includes(file.type)) {
    return { ok: false, error: "Only PNG, JPEG, WEBP, or GIF images are allowed" };
  }

  if (isSupabaseConfigured()) {
    try {
      const { userId } = await getWorkspaceContext();
      const path = `${userId}/${Date.now()}-${safeFileName(file.name)}`;
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.storage
        .from(bucket)
        .upload(path, file, { contentType: file.type, upsert: false });
      if (error) {
        return { ok: false, error: error.message };
      }
      if (bucket === PUBLIC_BUCKET) {
        const { data } = supabase.storage.from(bucket).getPublicUrl(path);
        return { ok: true, url: data.publicUrl };
      }
      const { data, error: signErr } = await supabase.storage
        .from(bucket)
        .createSignedUrl(path, 60 * 60 * 24 * 365);
      if (signErr || !data?.signedUrl) {
        return { ok: false, error: signErr?.message ?? "Could not sign upload URL" };
      }
      return { ok: true, url: data.signedUrl };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Upload failed" };
    }
  }

  // Local mode: inline as a data URL (small files only).
  if (file.size > MAX_DATA_URL_BYTES) {
    return {
      ok: false,
      error: "Image too large for local mode (max 2MB). Configure Supabase for larger uploads.",
    };
  }
  try {
    const buf = Buffer.from(await file.arrayBuffer());
    const url = `data:${file.type};base64,${buf.toString("base64")}`;
    return { ok: true, url };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Upload failed" };
  }
}
