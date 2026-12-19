"use client";
import { useMemo } from "react";
import { marked } from "marked";
import { cn } from "@/lib/utils";

marked.setOptions({ gfm: true, breaks: true });

/**
 * Render TRUSTED markdown (our own AI playbooks / imported strategy docs) as
 * styled HTML. Never feed user-external content through this without
 * sanitizing first.
 */
export function Markdown({ source, className }: { source: string; className?: string }) {
  const html = useMemo(() => marked.parse(source) as string, [source]);
  return <div className={cn("cf-markdown", className)} dangerouslySetInnerHTML={{ __html: html }} />;
}
