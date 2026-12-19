// Local extraction fallback: yt-dlp + Whisper via scripts/extract_local.py.
// This path needs Python, ffmpeg, and model weights — it can never run on
// Vercel. It is gated behind CONTENT_FORGE_LOCAL_EXTRACT=true AND not-Vercel;
// serverless extraction uses the Apify path (lib/pipeline/apify.ts) instead.
// Ported from the Copycat system (apps/Copycat system → lib/extract.ts).
import "server-only";
import { spawn } from "node:child_process";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { NormalizedPost } from "./parse";

export function canExtractLocally(): boolean {
  return !process.env.VERCEL && process.env.CONTENT_FORGE_LOCAL_EXTRACT === "true";
}

/** Shell out to scripts/extract_local.py, which writes a JSON array of posts. */
export function runLocalExtractor(url: string, limit: number): Promise<NormalizedPost[]> {
  return new Promise((resolve, reject) => {
    const outDir = mkdtempSync(path.join(tmpdir(), "forge-extract-"));
    const outFile = path.join(outDir, "out.json");
    const script = path.join(process.cwd(), "scripts", "extract_local.py");
    const args = [script, "--url", url, "--limit", String(limit), "--out", outFile];
    if (process.env.COOKIES_FROM_BROWSER) args.push("--cookies", process.env.COOKIES_FROM_BROWSER);
    if (process.env.WHISPER_MODEL) args.push("--model", process.env.WHISPER_MODEL);

    const py = process.env.PYTHON_BIN || "python3";
    const child = spawn(py, args, { cwd: process.cwd() });

    let stderr = "";
    child.stderr.on("data", (d) => (stderr += d.toString()));
    child.on("error", (e) => reject(new Error(`Could not run ${py}: ${e.message}`)));
    child.on("close", (code) => {
      if (stderr.includes("MISSING_DEP")) {
        reject(
          new Error(
            "Local extraction needs Python deps. Run: pip install yt-dlp faster-whisper " +
              "(ffmpeg already required), or set APIFY_TOKEN to use Apify instead.",
          ),
        );
        return;
      }
      if (code !== 0) {
        reject(new Error(`Local extractor exited ${code}. ${stderr.slice(-400)}`));
        return;
      }
      try {
        resolve(JSON.parse(readFileSync(outFile, "utf8")) as NormalizedPost[]);
      } catch (e) {
        reject(new Error(`Could not read extractor output: ${(e as Error).message}`));
      }
    });
  });
}
