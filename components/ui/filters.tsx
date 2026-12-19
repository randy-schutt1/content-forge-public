"use client";
import * as React from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ArrowUp, ArrowDown, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Dropdown } from "./overlay";
import { Checkbox } from "./form";

export type FilterOption = { value: string; label: string };

/** Multi-select checkbox filter (dropdown). Per spec: checkboxes, not radios. */
export function CheckboxFilter({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: FilterOption[];
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  const toggle = (v: string) =>
    onChange(selected.includes(v) ? selected.filter((s) => s !== v) : [...selected, v]);
  const active = selected.length > 0;
  return (
    <Dropdown
      align="left"
      trigger={
        <button
          className={cn(
            "inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-xs font-medium transition-colors",
            active ? "border-accent/40 bg-accent/10 text-fg" : "border-border bg-card-2 text-muted hover:text-fg",
          )}
        >
          {label}
          {active ? (
            <span className="rounded-full bg-accent/20 text-accent px-1.5 text-[10px] tabular-nums">{selected.length}</span>
          ) : null}
          <ChevronDown size={13} />
        </button>
      }
    >
      <div className="max-h-64 overflow-y-auto min-w-48 p-1">
        {options.length === 0 ? (
          <p className="text-xs text-faint px-2 py-1.5">No options</p>
        ) : (
          options.map((o) => (
            <div key={o.value} className="px-2 py-1.5 rounded-md hover:bg-card-2">
              <Checkbox checked={selected.includes(o.value)} onChange={() => toggle(o.value)} label={o.label} />
            </div>
          ))
        )}
        {active ? (
          <button onClick={() => onChange([])} className="w-full text-left text-xs text-accent px-2 py-1.5 hover:bg-card-2 rounded-md mt-1">
            Clear
          </button>
        ) : null}
      </div>
    </Dropdown>
  );
}

export function SortHeader({
  label,
  active,
  direction,
  onClick,
  className,
  align = "left",
}: {
  label: React.ReactNode;
  active?: boolean;
  direction?: "asc" | "desc";
  onClick?: () => void;
  className?: string;
  align?: "left" | "right" | "center";
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider transition-colors",
        active ? "text-fg" : "text-faint hover:text-muted",
        align === "right" && "justify-end w-full",
        align === "center" && "justify-center w-full",
        className,
      )}
    >
      {label}
      {active ? (
        direction === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />
      ) : (
        <ChevronsUpDown size={12} className="opacity-40" />
      )}
    </button>
  );
}

export function Pagination({
  page,
  pageCount,
  onPage,
  total,
  pageSize,
  onPageSize,
}: {
  page: number;
  pageCount: number;
  onPage: (p: number) => void;
  total: number;
  pageSize: number;
  onPageSize?: (n: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 flex-wrap">
      <p className="text-xs text-muted">
        Showing <span className="text-fg">{total === 0 ? 0 : (page - 1) * pageSize + 1}</span>–
        <span className="text-fg">{Math.min(page * pageSize, total)}</span> of <span className="text-fg">{total}</span>
      </p>
      <div className="flex items-center gap-2">
        {onPageSize ? (
          <select
            value={pageSize}
            onChange={(e) => onPageSize(Number(e.target.value))}
            className="h-8 rounded-lg bg-card-2 border border-border text-xs text-muted px-2 focus:outline-none"
          >
            {[10, 25, 50, 100].map((n) => (
              <option key={n} value={n}>
                {n} / page
              </option>
            ))}
          </select>
        ) : null}
        <div className="flex items-center gap-1">
          <button
            disabled={page <= 1}
            onClick={() => onPage(page - 1)}
            className="h-8 w-8 rounded-lg border border-border bg-card-2 text-muted hover:text-fg disabled:opacity-40 flex items-center justify-center"
          >
            <ChevronLeft size={15} />
          </button>
          <span className="text-xs text-muted px-2 tabular-nums">
            {page} / {Math.max(1, pageCount)}
          </span>
          <button
            disabled={page >= pageCount}
            onClick={() => onPage(page + 1)}
            className="h-8 w-8 rounded-lg border border-border bg-card-2 text-muted hover:text-fg disabled:opacity-40 flex items-center justify-center"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
