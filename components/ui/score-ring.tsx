import { cn } from "@/lib/utils";

/** Circular score indicator (0-100) used across content, hooks, pillars. */
export function ScoreRing({
  value,
  size = 56,
  stroke = 5,
  label,
  className,
}: {
  value: number | null | undefined;
  size?: number;
  stroke?: number;
  label?: string;
  className?: string;
}) {
  const v = value == null ? null : Math.max(0, Math.min(100, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = v == null ? c : c - (v / 100) * c;
  const color = v == null ? "#3a3a52" : v >= 80 ? "#34d399" : v >= 60 ? "#fbbf24" : v >= 40 ? "#fb923c" : "#f87171";

  return (
    <div className={cn("relative inline-flex items-center justify-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#20202f" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.6s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-semibold tabular-nums leading-none" style={{ fontSize: size * 0.28, color: v == null ? "#62627a" : "#ecedf2" }}>
          {v == null ? "—" : v}
        </span>
        {label ? <span className="text-[9px] text-faint mt-0.5">{label}</span> : null}
      </div>
    </div>
  );
}
