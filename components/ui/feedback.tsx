"use client";
import * as React from "react";
import { Loader2, Inbox, CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SaveState } from "@/lib/types";

export function Spinner({ className, size = 16 }: { className?: string; size?: number }) {
  return <Loader2 size={size} className={cn("cf-spin text-muted", className)} />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("cf-skeleton rounded-lg", className)} />;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center text-center py-16 px-6", className)}>
      <div className="h-14 w-14 rounded-2xl bg-card-2 border border-border flex items-center justify-center text-faint mb-4">
        {icon ?? <Inbox size={24} />}
      </div>
      <h3 className="text-sm font-semibold text-fg">{title}</h3>
      {description ? <p className="text-xs text-muted mt-1 max-w-xs">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Progress({ value, className, tone = "accent" }: { value: number; className?: string; tone?: "accent" | "success" | "amber" }) {
  const color = tone === "success" ? "bg-success" : tone === "amber" ? "bg-warning" : "bg-accent";
  return (
    <div className={cn("h-1.5 w-full rounded-full bg-card-2 overflow-hidden", className)}>
      <div className={cn("h-full rounded-full transition-all", color)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function AutosaveIndicator({ state }: { state: SaveState }) {
  const map: Record<SaveState, { label: string; icon: React.ReactNode; cls: string }> = {
    idle: { label: "", icon: null, cls: "text-faint" },
    unsaved: { label: "Unsaved changes", icon: <span className="h-1.5 w-1.5 rounded-full bg-warning" />, cls: "text-warning" },
    saving: { label: "Saving…", icon: <Loader2 size={12} className="cf-spin" />, cls: "text-muted" },
    saved: { label: "Saved", icon: <CheckCircle2 size={12} />, cls: "text-success" },
    error: { label: "Save failed — retry", icon: <AlertCircle size={12} />, cls: "text-danger" },
  };
  const m = map[state];
  if (state === "idle") return null;
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", m.cls)}>
      {m.icon}
      {m.label}
    </span>
  );
}

/* ── Toast system ─────────────────────────────────────────── */
type ToastTone = "success" | "error" | "info";
type ToastItem = { id: number; message: string; tone: ToastTone };

let listeners: ((t: ToastItem) => void)[] = [];
let counter = 0;

export function toast(message: string, tone: ToastTone = "success") {
  const item = { id: ++counter, message, tone };
  listeners.forEach((l) => l(item));
}

export function Toaster() {
  const [items, setItems] = React.useState<ToastItem[]>([]);
  React.useEffect(() => {
    const listener = (t: ToastItem) => {
      setItems((prev) => [...prev, t]);
      setTimeout(() => setItems((prev) => prev.filter((i) => i.id !== t.id)), 3200);
    };
    listeners.push(listener);
    return () => {
      listeners = listeners.filter((l) => l !== listener);
    };
  }, []);
  const icons = {
    success: <CheckCircle2 size={16} className="text-success" />,
    error: <AlertCircle size={16} className="text-danger" />,
    info: <Info size={16} className="text-info" />,
  };
  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none">
      {items.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-border bg-elevated px-3.5 py-2.5 shadow-xl cf-fade-in min-w-56 max-w-sm"
        >
          {icons[t.tone]}
          <span className="text-sm text-fg flex-1">{t.message}</span>
          <button onClick={() => setItems((prev) => prev.filter((i) => i.id !== t.id))} className="text-faint hover:text-fg">
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
