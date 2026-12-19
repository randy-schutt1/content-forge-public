"use client";
import * as React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

function useLockScroll(open: boolean) {
  React.useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);
}

function useEscape(open: boolean, onClose: () => void) {
  React.useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  useLockScroll(open);
  useEscape(open, onClose);
  if (!open) return null;
  const widths = { sm: "max-w-md", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl" };
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm cf-fade-in" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          "relative z-10 w-full bg-card border border-border shadow-2xl cf-fade-in flex flex-col max-h-[92vh]",
          "rounded-t-2xl sm:rounded-2xl",
          widths[size],
        )}
      >
        {(title || description) && (
          <div className="flex items-start justify-between gap-4 px-5 pt-5 pb-3 border-b border-border">
            <div>
              {title ? <h2 className="text-base font-semibold text-fg">{title}</h2> : null}
              {description ? <p className="text-xs text-muted mt-0.5">{description}</p> : null}
            </div>
            <button onClick={onClose} className="text-faint hover:text-fg p-1 -mr-1 rounded-md hover:bg-card-2">
              <X size={18} />
            </button>
          </div>
        )}
        <div className="overflow-y-auto px-5 py-4 flex-1">{children}</div>
        {footer ? <div className="px-5 py-3 border-t border-border flex justify-end gap-2">{footer}</div> : null}
      </div>
    </div>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  children,
  width = "max-w-xl",
}: {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  width?: string;
}) {
  useLockScroll(open);
  useEscape(open, onClose);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm cf-fade-in" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          "absolute right-0 top-0 h-full w-full bg-card border-l border-border shadow-2xl flex flex-col",
          width,
        )}
        style={{ animation: "cf-fade-in 0.2s ease-out" }}
      >
        {title ? (
          <div className="flex items-center justify-between px-5 h-14 border-b border-border shrink-0">
            <h2 className="text-sm font-semibold text-fg">{title}</h2>
            <button onClick={onClose} className="text-faint hover:text-fg p-1 rounded-md hover:bg-card-2">
              <X size={18} />
            </button>
          </div>
        ) : null}
        <div className="overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

/** Lightweight click-outside dropdown menu. */
export function Dropdown({
  trigger,
  children,
  align = "right",
  className,
}: {
  trigger: React.ReactNode;
  children: React.ReactNode | ((close: () => void) => React.ReactNode);
  align?: "left" | "right";
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", handler);
    return () => window.removeEventListener("mousedown", handler);
  }, [open]);
  const close = () => setOpen(false);
  return (
    <div className="relative" ref={ref}>
      <div onClick={() => setOpen((o) => !o)}>{trigger}</div>
      {open ? (
        <div
          className={cn(
            "absolute z-40 mt-1 min-w-44 rounded-xl border border-border bg-elevated shadow-xl p-1 cf-fade-in",
            align === "right" ? "right-0" : "left-0",
            className,
          )}
        >
          {typeof children === "function" ? children(close) : children}
        </div>
      ) : null}
    </div>
  );
}

export function MenuItem({
  children,
  onClick,
  tone = "default",
  icon,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  tone?: "default" | "danger";
  icon?: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-left transition-colors",
        tone === "danger" ? "text-danger hover:bg-danger/10" : "text-fg hover:bg-card-2",
      )}
    >
      {icon ? <span className="text-faint">{icon}</span> : null}
      {children}
    </button>
  );
}
