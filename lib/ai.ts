import "server-only";
import { isSupabaseConfigured } from "./supabase/config";
import { createSupabaseServerClient } from "./supabase/server";
import { getWorkspaceContext } from "./auth";

/**
 * Provider-agnostic AI abstraction (TRD §25). Defaults to OpenRouter.
 * Keys live in server-only env and are never exposed to the browser.
 */

const AI_API_KEY = process.env.AI_API_KEY ?? "";
const AI_MODEL = process.env.AI_MODEL ?? "anthropic/claude-3.5-sonnet";
const AI_BASE = process.env.AI_BASE_URL ?? "https://openrouter.ai/api/v1";
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3024";

export function isAiConfigured(): boolean {
  return Boolean(AI_API_KEY);
}

export interface GenerateOptions {
  system?: string;
  prompt: string;
  json?: boolean;
  temperature?: number;
  maxTokens?: number;
  /** Override the configured AI_MODEL for this call (any OpenRouter id). */
  model?: string;
}

/** Low-level chat completion against the configured provider. */
export async function generateText(opts: GenerateOptions): Promise<string> {
  if (!isAiConfigured()) throw new Error("AI is not configured. Set AI_API_KEY.");

  const messages = [
    ...(opts.system ? [{ role: "system", content: opts.system }] : []),
    { role: "user", content: opts.prompt },
  ];

  const res = await fetch(`${AI_BASE}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${AI_API_KEY}`,
      "HTTP-Referer": APP_URL,
      "X-Title": "Content Forge",
    },
    body: JSON.stringify({
      model: opts.model || AI_MODEL,
      messages,
      temperature: opts.temperature ?? 0.8,
      max_tokens: opts.maxTokens ?? 1200,
      ...(opts.json ? { response_format: { type: "json_object" } } : {}),
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`AI request failed (${res.status}): ${detail.slice(0, 200)}`);
  }
  const data = await res.json();
  return data?.choices?.[0]?.message?.content ?? "";
}

/** Parse a JSON object from a model response, tolerating code fences. */
export function parseJsonLoose<T>(text: string): T {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  const slice = start >= 0 && end >= 0 ? cleaned.slice(start, end + 1) : cleaned;
  return JSON.parse(slice) as T;
}

/** Best-effort log of a generation to content_forge.ai_generations (Supabase only). */
export async function logGeneration(
  module: string,
  input: unknown,
  output: unknown,
): Promise<void> {
  if (!isSupabaseConfigured()) return;
  try {
    const { userId, workspaceId } = await getWorkspaceContext();
    const client = await createSupabaseServerClient();
    await client.from("ai_generations").insert({
      user_id: userId,
      workspace_id: workspaceId,
      module,
      input_context: input as never,
      output: output as never,
      model_provider: process.env.AI_PROVIDER ?? "openrouter",
      model_name: AI_MODEL,
    });
  } catch {
    // non-critical
  }
}
