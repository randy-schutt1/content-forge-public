import { cn } from "@/lib/utils";
import { initials as toInitials } from "@/lib/utils";

const GRADIENTS = [
  "from-[#7c5cff] to-[#c44ff0]",
  "from-[#ec4899] to-[#f97316]",
  "from-[#38bdf8] to-[#7c5cff]",
  "from-[#34d399] to-[#22d3ee]",
  "from-[#fbbf24] to-[#fb7185]",
];

function pick(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return GRADIENTS[h % GRADIENTS.length];
}

export function Avatar({
  name,
  src,
  size = 32,
  className,
}: {
  name: string;
  src?: string | null;
  size?: number;
  className?: string;
}) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name}
        width={size}
        height={size}
        className={cn("rounded-full object-cover", className)}
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full bg-gradient-to-br font-semibold text-white shrink-0",
        pick(name),
        className,
      )}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {toInitials(name).toUpperCase()}
    </span>
  );
}
