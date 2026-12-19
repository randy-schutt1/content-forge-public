import type { VisualFrameworkType } from "@/lib/constants";

/* ────────────────────────────────────────────────────────────
   FrameworkSchematic — a pure SVG silhouette of what a given
   visual framework format looks like on a vertical phone screen.
   Used small on cards and large (with labels) in the detail drawer.
   ──────────────────────────────────────────────────────────── */

export interface FrameworkZone {
  label: string;
  hint?: string;
}

export interface FrameworkTemplate {
  label: string;
  blurb: string;
  zones: FrameworkZone[];
}

/** Layout/description metadata for every VISUAL_FRAMEWORK_TYPES value. */
export const FRAMEWORK_TEMPLATES: Record<string, FrameworkTemplate> = {
  talking_head: {
    label: "Talking head",
    blurb: "You, full-frame, talking to camera. Title up top, captions along the bottom keep it watchable on mute.",
    zones: [
      { label: "On-screen title", hint: "Hook headline pinned to the top third" },
      { label: "Speaker", hint: "Your face fills the frame — eye contact with camera" },
      { label: "Captions", hint: "Burned-in subtitles for sound-off viewing" },
    ],
  },
  split_screen: {
    label: "Split screen",
    blurb: "Demo or B-roll up top, you talking underneath. Great for reacting to or narrating something visual.",
    zones: [
      { label: "Demo / B-roll", hint: "The thing you're reacting to or showing" },
      { label: "Captions", hint: "Subtitles bridging the two panels" },
      { label: "Speaker (talking head)", hint: "You, narrating, in the lower panel" },
    ],
  },
  green_screen: {
    label: "Green screen",
    blurb: "An article, screenshot, or image fills the background while you appear cut out in a corner reacting to it.",
    zones: [
      { label: "Article / screenshot bg", hint: "Full-frame source you're keying yourself over" },
      { label: "Reaction title", hint: "Your hot-take headline up top" },
      { label: "Presenter cutout", hint: "Keyed-out you, tucked in a corner" },
    ],
  },
  screen_recording: {
    label: "Screen recording",
    blurb: "Capture of your screen with a small webcam bubble and captions — the classic walkthrough / tutorial look.",
    zones: [
      { label: "Title", hint: "What you're about to show" },
      { label: "Screen capture", hint: "The recorded app, site, or workflow" },
      { label: "Webcam bubble", hint: "Small picture-in-picture of you" },
      { label: "Captions", hint: "Subtitles along the bottom" },
    ],
  },
  carousel: {
    label: "Carousel",
    blurb: "A swipeable stack of slides: open with a hook, deliver value in the middle, close with a call to action.",
    zones: [
      { label: "Hook slide", hint: "Stops the scroll — promise or bold claim" },
      { label: "Value slide", hint: "The meat: steps, tips, or the breakdown" },
      { label: "CTA slide", hint: "Follow, save, or click — the ask" },
    ],
  },
  tutorial: {
    label: "Tutorial",
    blurb: "A numbered, step-by-step walkthrough over a screen or workspace. Each step is one clear action.",
    zones: [
      { label: "Step 1", hint: "First action, stated plainly" },
      { label: "Step 2", hint: "Build on the previous step" },
      { label: "Step 3", hint: "Finish with the payoff / result" },
    ],
  },
  news_reaction: {
    label: "News reaction",
    blurb: "Lead with a headline or screenshot, then cut to you delivering a hot take on it.",
    zones: [
      { label: "Headline / screenshot", hint: "The news item, framed up top" },
      { label: "Hot take", hint: "Your opinion as an overlay banner" },
      { label: "Presenter", hint: "You, reacting, in the lower frame" },
    ],
  },
  b_roll_voiceover: {
    label: "B-roll voiceover",
    blurb: "Cinematic footage carries the screen while a voiceover does the talking. No talking head needed.",
    zones: [
      { label: "Title", hint: "Sets the scene in the top third" },
      { label: "Cinematic B-roll", hint: "Atmospheric footage filling the frame" },
      { label: "Voiceover captions", hint: "Narration transcribed at the bottom" },
    ],
  },
  text_overlay: {
    label: "Text overlay",
    blurb: "Bold key text on a plain or subtle background. Minimal, punchy, fast to produce.",
    zones: [
      { label: "Bold key text", hint: "The single idea, centered and big" },
      { label: "Caption", hint: "Supporting line along the bottom" },
    ],
  },
  interview: {
    label: "Interview",
    blurb: "Two speakers side by side with a lower-third. Conversation, Q&A, or two-person reaction.",
    zones: [
      { label: "Speakers", hint: "Two heads, side by side" },
      { label: "Captions / lower-third", hint: "Names, topic, and subtitles" },
    ],
  },
  other: {
    label: "Custom format",
    blurb: "A general-purpose layout for any format that doesn't fit the standard templates.",
    zones: [{ label: "Content", hint: "Define your own zones for this format" }],
  },
};

type SchematicSize = "sm" | "lg";

const SIZE_DIMS: Record<SchematicSize, { w: number; h: number }> = {
  sm: { w: 132, h: 234 }, // ~9:16
  lg: { w: 220, h: 391 },
};

const C = {
  bg: "var(--color-card)",
  frame: "var(--color-border-strong)",
  zone: "var(--color-card-2)",
  zoneStroke: "var(--color-border)",
  fg: "var(--color-fg)",
  muted: "var(--color-muted)",
  faint: "var(--color-faint)",
  accent: "var(--color-accent)",
  accentSoft: "color-mix(in oklab, var(--color-accent) 22%, transparent)",
  accentLine: "color-mix(in oklab, var(--color-accent) 60%, transparent)",
  silhouette: "color-mix(in oklab, var(--color-fg) 18%, transparent)",
  silhouetteStrong: "color-mix(in oklab, var(--color-fg) 28%, transparent)",
};

/** A person silhouette: circular head + shoulder arc, centered at cx within a band. */
function Person({
  cx,
  headY,
  r,
  fill = C.silhouette,
}: {
  cx: number;
  headY: number;
  r: number;
  fill?: string;
}) {
  const shoulderTop = headY + r * 1.5;
  const shoulderW = r * 2.6;
  return (
    <g>
      <circle cx={cx} cy={headY} r={r} fill={fill} />
      <path
        d={`M ${cx - shoulderW} ${shoulderTop + r * 2.4}
            Q ${cx} ${shoulderTop - r * 0.2} ${cx + shoulderW} ${shoulderTop + r * 2.4} Z`}
        fill={fill}
      />
    </g>
  );
}

interface ZoneRectProps {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  accent?: boolean;
  showLabels: boolean;
  fontSize: number;
  fill?: string;
  align?: "start" | "middle";
  labelColor?: string;
}

function ZoneRect({
  x,
  y,
  w,
  h,
  label,
  accent = false,
  showLabels,
  fontSize,
  fill,
  align = "middle",
  labelColor,
}: ZoneRectProps) {
  const tx = align === "start" ? x + 6 : x + w / 2;
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={5}
        fill={fill ?? (accent ? C.accentSoft : C.zone)}
        stroke={accent ? C.accentLine : C.zoneStroke}
        strokeWidth={1}
      />
      {showLabels ? (
        <text
          x={tx}
          y={y + h / 2 + fontSize * 0.35}
          fontSize={fontSize}
          fill={labelColor ?? (accent ? C.accent : C.muted)}
          textAnchor={align}
          fontFamily="inherit"
          fontWeight={accent ? 600 : 500}
        >
          {label}
        </text>
      ) : null}
    </g>
  );
}

function CaptionLines({
  x,
  y,
  w,
  count = 2,
  color = C.faint,
}: {
  x: number;
  y: number;
  w: number;
  count?: number;
  color?: string;
}) {
  const lines = [];
  const widths = [w, w * 0.6, w * 0.8];
  for (let i = 0; i < count; i++) {
    lines.push(
      <rect
        key={i}
        x={x}
        y={y + i * 6}
        width={widths[i % widths.length]}
        height={3}
        rx={1.5}
        fill={color}
      />,
    );
  }
  return <g>{lines}</g>;
}

function PlayGlyph({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  const s = r * 0.5;
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={C.accent} strokeWidth={1.5} />
      <path
        d={`M ${cx - s * 0.5} ${cy - s} L ${cx + s} ${cy} L ${cx - s * 0.5} ${cy + s} Z`}
        fill={C.accent}
      />
    </g>
  );
}

/**
 * Renders the inner layout for a given framework type within the screen content
 * box defined by (px, py, iw, ih) — padding-inset of the phone frame.
 */
function renderLayout(
  type: VisualFrameworkType,
  box: { px: number; py: number; iw: number; ih: number },
  showLabels: boolean,
  fs: number,
) {
  const { px, py, iw, ih } = box;
  const right = px + iw;
  const bottom = py + ih;
  const cx = px + iw / 2;

  switch (type) {
    case "talking_head":
      return (
        <g>
          <Person cx={cx} headY={py + ih * 0.42} r={iw * 0.22} fill={C.silhouetteStrong} />
          <ZoneRect x={px} y={py} w={iw} h={ih * 0.16} label="On-screen title" accent showLabels={showLabels} fontSize={fs} />
          <ZoneRect x={px} y={bottom - ih * 0.13} w={iw} h={ih * 0.13} label="Captions" showLabels={showLabels} fontSize={fs} />
        </g>
      );

    case "split_screen": {
      const topH = ih * 0.42;
      const capH = ih * 0.12;
      const botY = py + topH + capH + 4;
      return (
        <g>
          <ZoneRect x={px} y={py} w={iw} h={topH} label="Demo / B-roll" accent showLabels={showLabels} fontSize={fs} />
          <ZoneRect x={px} y={py + topH + 2} w={iw} h={capH} label="Captions" showLabels={showLabels} fontSize={fs} />
          <ZoneRect x={px} y={botY} w={iw} h={bottom - botY} label="" showLabels={false} fontSize={fs} />
          <Person cx={cx} headY={botY + (bottom - botY) * 0.34} r={iw * 0.16} />
          {showLabels ? (
            <text x={cx} y={bottom - 6} fontSize={fs} fill={C.muted} textAnchor="middle" fontFamily="inherit" fontWeight={500}>
              Speaker
            </text>
          ) : null}
        </g>
      );
    }

    case "green_screen":
      return (
        <g>
          <ZoneRect x={px} y={py} w={iw} h={ih} label="" showLabels={false} fontSize={fs} />
          {/* faint article lines as the bg */}
          <CaptionLines x={px + 8} y={py + ih * 0.4} w={iw - 16} count={3} color={C.silhouette} />
          <ZoneRect x={px} y={py} w={iw} h={ih * 0.15} label="Reaction title" accent showLabels={showLabels} fontSize={fs} />
          {showLabels ? (
            <text x={px + 4} y={py + ih * 0.32} fontSize={fs} fill={C.faint} textAnchor="start" fontFamily="inherit">
              Article / screenshot
            </text>
          ) : null}
          {/* presenter cutout, bottom-right corner */}
          <g>
            <rect x={right - iw * 0.42} y={bottom - ih * 0.4} width={iw * 0.42} height={ih * 0.4} rx={5} fill={C.accentSoft} stroke={C.accentLine} strokeWidth={1} />
            <Person cx={right - iw * 0.21} headY={bottom - ih * 0.27} r={iw * 0.1} fill={C.silhouetteStrong} />
            {showLabels ? (
              <text x={right - iw * 0.21} y={bottom - 5} fontSize={fs} fill={C.accent} textAnchor="middle" fontFamily="inherit" fontWeight={600}>
                Cutout
              </text>
            ) : null}
          </g>
        </g>
      );

    case "screen_recording":
      return (
        <g>
          <ZoneRect x={px} y={py} w={iw} h={ih * 0.14} label="Title" showLabels={showLabels} fontSize={fs} />
          <ZoneRect x={px} y={py + ih * 0.16} w={iw} h={ih * 0.6} label="Screen capture" accent showLabels={showLabels} fontSize={fs} />
          {/* webcam bubble bottom-right of capture */}
          <circle cx={right - iw * 0.16} cy={py + ih * 0.66} r={iw * 0.11} fill={C.zone} stroke={C.accentLine} strokeWidth={1} />
          <Person cx={right - iw * 0.16} headY={py + ih * 0.63} r={iw * 0.05} fill={C.silhouetteStrong} />
          <ZoneRect x={px} y={bottom - ih * 0.13} w={iw} h={ih * 0.13} label="Captions" showLabels={showLabels} fontSize={fs} />
          {showLabels ? (
            <text x={right - iw * 0.16} y={py + ih * 0.79} fontSize={fs - 0.5} fill={C.muted} textAnchor="middle" fontFamily="inherit">
              Webcam
            </text>
          ) : null}
        </g>
      );

    case "carousel": {
      const slideH = ih * 0.27;
      const gap = (ih - slideH * 3) / 2;
      return (
        <g>
          <ZoneRect x={px} y={py} w={iw} h={slideH} label="Hook slide" accent showLabels={showLabels} fontSize={fs} />
          <ZoneRect x={px} y={py + slideH + gap} w={iw} h={slideH} label="Value slide" showLabels={showLabels} fontSize={fs} />
          <ZoneRect x={px} y={py + (slideH + gap) * 2} w={iw} h={slideH} label="CTA slide" showLabels={showLabels} fontSize={fs} />
        </g>
      );
    }

    case "tutorial": {
      const rowH = ih * 0.2;
      const gap = ih * 0.06;
      const startY = py + ih * 0.06;
      return (
        <g>
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <rect x={px} y={startY + i * (rowH + gap)} width={iw} height={rowH} rx={5} fill={i === 0 ? C.accentSoft : C.zone} stroke={i === 0 ? C.accentLine : C.zoneStroke} strokeWidth={1} />
              <circle cx={px + rowH * 0.5} cy={startY + i * (rowH + gap) + rowH / 2} r={rowH * 0.28} fill={i === 0 ? C.accent : C.silhouetteStrong} />
              {showLabels ? (
                <text x={px + rowH * 0.95} y={startY + i * (rowH + gap) + rowH / 2 + fs * 0.35} fontSize={fs} fill={i === 0 ? C.accent : C.muted} textAnchor="start" fontFamily="inherit" fontWeight={i === 0 ? 600 : 500}>
                  {`Step ${i + 1}`}
                </text>
              ) : null}
            </g>
          ))}
        </g>
      );
    }

    case "news_reaction":
      return (
        <g>
          <ZoneRect x={px} y={py} w={iw} h={ih * 0.34} label="Headline / screenshot" accent showLabels={showLabels} fontSize={fs} />
          {/* hot take overlay banner */}
          <rect x={px + iw * 0.08} y={py + ih * 0.4} width={iw * 0.84} height={ih * 0.1} rx={4} fill={C.accent} opacity={0.9} />
          {showLabels ? (
            <text x={cx} y={py + ih * 0.45 + fs * 0.35} fontSize={fs} fill="var(--color-accent-fg)" textAnchor="middle" fontFamily="inherit" fontWeight={600}>
              Hot take
            </text>
          ) : null}
          <ZoneRect x={px} y={py + ih * 0.56} w={iw} h={ih * 0.44} label="" showLabels={false} fontSize={fs} />
          <Person cx={cx} headY={py + ih * 0.74} r={iw * 0.15} fill={C.silhouetteStrong} />
          {showLabels ? (
            <text x={cx} y={bottom - 6} fontSize={fs} fill={C.muted} textAnchor="middle" fontFamily="inherit" fontWeight={500}>
              Presenter
            </text>
          ) : null}
        </g>
      );

    case "b_roll_voiceover":
      return (
        <g>
          <ZoneRect x={px} y={py} w={iw} h={ih} label="" showLabels={false} fontSize={fs} fill={C.zone} />
          {/* cinematic horizon line motif */}
          <path d={`M ${px} ${py + ih * 0.6} Q ${cx} ${py + ih * 0.5} ${right} ${py + ih * 0.62}`} fill="none" stroke={C.silhouetteStrong} strokeWidth={1.5} />
          <circle cx={right - iw * 0.22} cy={py + ih * 0.3} r={iw * 0.08} fill={C.silhouette} />
          <ZoneRect x={px} y={py} w={iw} h={ih * 0.15} label="Title" accent showLabels={showLabels} fontSize={fs} />
          {showLabels ? (
            <text x={cx} y={py + ih * 0.46} fontSize={fs} fill={C.faint} textAnchor="middle" fontFamily="inherit">
              Cinematic B-roll
            </text>
          ) : null}
          <ZoneRect x={px} y={bottom - ih * 0.13} w={iw} h={ih * 0.13} label="Voiceover captions" showLabels={showLabels} fontSize={fs - 0.5} />
        </g>
      );

    case "text_overlay":
      return (
        <g>
          <ZoneRect x={px} y={py} w={iw} h={ih} label="" showLabels={false} fontSize={fs} fill={C.zone} />
          {/* bold key text block, centered */}
          <rect x={px + iw * 0.12} y={py + ih * 0.36} width={iw * 0.76} height={ih * 0.12} rx={4} fill={C.accentSoft} stroke={C.accentLine} strokeWidth={1} />
          <rect x={px + iw * 0.22} y={py + ih * 0.5} width={iw * 0.56} height={ih * 0.07} rx={3} fill={C.accentSoft} stroke={C.accentLine} strokeWidth={1} />
          {showLabels ? (
            <text x={cx} y={py + ih * 0.42 + fs * 0.35} fontSize={fs} fill={C.accent} textAnchor="middle" fontFamily="inherit" fontWeight={600}>
              Bold key text
            </text>
          ) : null}
          <ZoneRect x={px} y={bottom - ih * 0.12} w={iw} h={ih * 0.12} label="Caption" showLabels={showLabels} fontSize={fs} />
        </g>
      );

    case "interview": {
      const colW = (iw - 6) / 2;
      const headY = py + ih * 0.4;
      return (
        <g>
          <ZoneRect x={px} y={py} w={colW} h={ih * 0.78} label="" showLabels={false} fontSize={fs} />
          <ZoneRect x={px + colW + 6} y={py} w={colW} h={ih * 0.78} label="" showLabels={false} fontSize={fs} />
          <Person cx={px + colW / 2} headY={headY} r={colW * 0.3} fill={C.silhouetteStrong} />
          <Person cx={px + colW + 6 + colW / 2} headY={headY} r={colW * 0.3} fill={C.silhouette} />
          <ZoneRect x={px} y={bottom - ih * 0.16} w={iw} h={ih * 0.16} label="Captions / lower-third" accent showLabels={showLabels} fontSize={fs - 0.5} />
        </g>
      );
    }

    case "other":
    default:
      return (
        <g>
          <ZoneRect x={px} y={py} w={iw} h={ih} label="" showLabels={false} fontSize={fs} />
          <PlayGlyph cx={cx} cy={py + ih * 0.44} r={iw * 0.16} />
          {showLabels ? (
            <text x={cx} y={py + ih * 0.72} fontSize={fs} fill={C.muted} textAnchor="middle" fontFamily="inherit" fontWeight={500}>
              Content
            </text>
          ) : null}
        </g>
      );
  }
}

export function FrameworkSchematic({
  type,
  size = "sm",
  showLabels = false,
  className,
}: {
  type: VisualFrameworkType;
  size?: SchematicSize;
  showLabels?: boolean;
  className?: string;
}) {
  const { w, h } = SIZE_DIMS[size];
  const pad = size === "lg" ? 14 : 9; // gap between viewport edge and phone frame
  const frameRadius = size === "lg" ? 22 : 14;
  const innerPad = size === "lg" ? 12 : 8; // screen content inset inside the phone frame
  const fs = size === "lg" ? 8.5 : 6;

  const fx = pad;
  const fy = pad;
  const fw = w - pad * 2;
  const fh = h - pad * 2;

  const px = fx + innerPad;
  const py = fy + innerPad;
  const iw = fw - innerPad * 2;
  const ih = fh - innerPad * 2;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={className}
      role="img"
      aria-label={`${FRAMEWORK_TEMPLATES[type]?.label ?? "Framework"} layout schematic`}
      style={{ display: "block", width: "100%", height: "100%" }}
    >
      {/* phone frame */}
      <rect x={fx} y={fy} width={fw} height={fh} rx={frameRadius} fill={C.bg} stroke={C.frame} strokeWidth={size === "lg" ? 2 : 1.5} />
      {/* notch / speaker */}
      <rect x={fx + fw / 2 - fw * 0.14} y={fy + (size === "lg" ? 6 : 4)} width={fw * 0.28} height={size === "lg" ? 4 : 3} rx={2} fill={C.frame} />
      {/* screen content */}
      {renderLayout(type, { px, py: py + (size === "lg" ? 6 : 4), iw, ih: ih - (size === "lg" ? 6 : 4) }, showLabels, fs)}
    </svg>
  );
}
