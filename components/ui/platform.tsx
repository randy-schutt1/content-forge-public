import { PLATFORM_META, type Platform } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function PlatformBadge({ platform, size = 20 }: { platform: Platform; size?: number }) {
  const meta = PLATFORM_META[platform] ?? PLATFORM_META.other;
  return (
    <span
      title={meta.label}
      className="inline-flex items-center justify-center rounded-[6px] font-bold leading-none"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        background: `color-mix(in oklab, ${meta.color} 22%, #12121d)`,
        color: meta.color,
        border: `1px solid color-mix(in oklab, ${meta.color} 35%, transparent)`,
      }}
    >
      {meta.short}
    </span>
  );
}

export function PlatformRow({
  platforms,
  size = 20,
  max = 4,
  className,
}: {
  platforms: Platform[];
  size?: number;
  max?: number;
  className?: string;
}) {
  const unique = Array.from(new Set(platforms));
  const shown = unique.slice(0, max);
  const extra = unique.length - shown.length;
  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      {shown.map((p) => (
        <PlatformBadge key={p} platform={p} size={size} />
      ))}
      {extra > 0 ? <span className="text-[11px] text-faint">+{extra}</span> : null}
    </span>
  );
}

export type PlatformLinkItem = {
  platform: Platform;
  url?: string | null;
  handle?: string | null;
};

/** A single platform badge that links straight to the creator's page when a URL exists. */
export function PlatformLink({
  platform,
  url,
  handle,
  size = 20,
}: PlatformLinkItem & { size?: number }) {
  const meta = PLATFORM_META[platform] ?? PLATFORM_META.other;
  if (!url) return <PlatformBadge platform={platform} size={size} />;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      // stop row-level click handlers (e.g. the tracker navigates on row click)
      onClick={(e) => e.stopPropagation()}
      title={`Open ${handle ? `${handle} on ` : ""}${meta.label}`}
      aria-label={`Open ${handle ? `${handle} on ` : ""}${meta.label} (new tab)`}
      className="inline-flex rounded-[6px] transition-transform hover:-translate-y-0.5 hover:brightness-125 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70"
    >
      <PlatformBadge platform={platform} size={size} />
    </a>
  );
}

/** Row of clickable platform badges, one per platform the creator is on (deduped, URL preferred). */
export function PlatformLinks({
  links,
  size = 20,
  max = 6,
  className,
}: {
  links: PlatformLinkItem[];
  size?: number;
  max?: number;
  className?: string;
}) {
  const byPlatform = new Map<Platform, PlatformLinkItem>();
  for (const l of links) {
    const prev = byPlatform.get(l.platform);
    if (!prev || (!prev.url && l.url)) byPlatform.set(l.platform, l);
  }
  const all = Array.from(byPlatform.values());
  const shown = all.slice(0, max);
  const extra = all.length - shown.length;
  if (!all.length) return <span className="text-[11px] text-faint">—</span>;
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      {shown.map((l) => (
        <PlatformLink key={l.platform} {...l} size={size} />
      ))}
      {extra > 0 ? <span className="text-[11px] text-faint">+{extra}</span> : null}
    </span>
  );
}
