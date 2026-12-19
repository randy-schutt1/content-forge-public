import * as React from "react";
import { cn } from "@/lib/utils";
import type { BadgeTone } from "@/lib/constants";

const toneStyles: Record<BadgeTone, string> = {
  neutral: "bg-card-2 text-muted border-border",
  violet: "bg-accent/12 text-[#b9a4ff] border-accent/25",
  blue: "bg-blue/12 text-blue border-blue/25",
  cyan: "bg-info/12 text-info border-info/25",
  green: "bg-success/12 text-success border-success/25",
  teal: "bg-[#2dd4bf]/12 text-[#5eead4] border-[#2dd4bf]/25",
  amber: "bg-warning/12 text-warning border-warning/25",
  red: "bg-danger/12 text-danger border-danger/25",
  pink: "bg-[#ec4899]/12 text-[#f0a8cf] border-[#ec4899]/25",
};

export function Badge({
  tone = "neutral",
  className,
  children,
  dot,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
  dot?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-none whitespace-nowrap",
        toneStyles[tone],
        className,
      )}
    >
      {dot ? <span className="h-1.5 w-1.5 rounded-full" style={{ background: dot }} /> : null}
      {children}
    </span>
  );
}
