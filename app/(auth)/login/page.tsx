import { Zap, Compass, ShieldCheck, Flame } from "lucide-react";
import { LoginForm } from "./login-form";

const FEATURES = [
  { icon: Zap, title: "Plan with precision", body: "Drag, drop, and schedule content with ease." },
  { icon: Compass, title: "Discover what's working", body: "Track hooks, creators, and viral trends." },
  { icon: Flame, title: "Create with confidence", body: "AI-assisted ideas, hooks, and frameworks." },
  { icon: ShieldCheck, title: "Built for privacy", body: "Your ideas. Your data. Always protected." },
];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const target = next && next.startsWith("/") ? next : "/dashboard";

  return (
    <div className="min-h-screen grid lg:grid-cols-2 cf-ambient">
      {/* Brand / value panel */}
      <div className="relative hidden lg:flex flex-col justify-between p-12 overflow-hidden border-r border-border">
        <div className="absolute -top-20 -left-20 h-96 w-96 rounded-full bg-accent/20 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-[#c44ff0]/10 blur-3xl" />

        <div className="relative flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl cf-accent-grad flex items-center justify-center">
            <Flame size={18} className="text-white" />
          </div>
          <span className="text-lg font-semibold tracking-tight">Content Forge</span>
        </div>

        <div className="relative">
          <h1 className="text-5xl font-bold tracking-tight leading-[1.05]">
            Your Content.
            <br />
            Your Strategy.
            <br />
            <span className="bg-gradient-to-r from-[#9b7bff] to-[#c44ff0] bg-clip-text text-transparent">
              Maximized.
            </span>
          </h1>
          <p className="mt-4 text-sm text-muted max-w-sm">
            The all-in-one command center for planning viral content, tracking trends, and growing your brand.
          </p>

          <div className="mt-8 grid gap-4 max-w-md">
            {FEATURES.map((f) => (
              <div key={f.title} className="flex items-start gap-3">
                <div className="h-9 w-9 shrink-0 rounded-lg bg-card-2 border border-border flex items-center justify-center text-accent">
                  <f.icon size={16} />
                </div>
                <div>
                  <p className="text-sm font-medium text-fg">{f.title}</p>
                  <p className="text-xs text-muted">{f.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative flex items-center gap-4 text-[11px] text-faint">
          <span>SOC 2 Compliant</span>
          <span>·</span>
          <span>256-bit Encryption</span>
        </div>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center p-6 sm:p-12 bg-panel/40">
        <div className="w-full max-w-sm">
          <div className="lg:hidden flex items-center gap-2.5 mb-8">
            <div className="h-9 w-9 rounded-xl cf-accent-grad flex items-center justify-center">
              <Flame size={18} className="text-white" />
            </div>
            <span className="text-lg font-semibold tracking-tight">Content Forge</span>
          </div>

          <h2 className="text-2xl font-semibold tracking-tight text-center">Welcome back</h2>
          <p className="text-sm text-muted text-center mt-1 mb-7">
            Sign in to access your content command center
          </p>

          <LoginForm next={target} />

          <p className="mt-8 text-center text-[11px] text-faint">
            Private. Personal. Yours.
          </p>
        </div>
      </div>
    </div>
  );
}
