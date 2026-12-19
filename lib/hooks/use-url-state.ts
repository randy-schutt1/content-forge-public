"use client";
import { useCallback, useMemo, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * URL-persisted filter/sort/page state for list pages.
 *
 * State lives in the query string so every view is shareable, bookmarkable,
 * and survives navigation. Conventions:
 *  - multi-select filters serialize as comma lists (?status=draft,scheduled)
 *  - keys at their default value are omitted from the URL
 *  - changing any non-"page" key resets page to its default (1)
 *  - unknown params (e.g. ?new=1) are preserved untouched
 *
 * By default updates are shallow (history.replaceState — no server round
 * trip; right for client-filtered lists). Pass { shallow: false } when the
 * server component reads searchParams (server-paged lists) so updates
 * trigger a refetch.
 */

export type UrlStateValue = string | string[] | number | boolean;

/** Parse one query param against its default (pure; unit-testable). */
export function parseParam(raw: string | null, def: UrlStateValue): UrlStateValue {
  if (raw == null) return Array.isArray(def) ? [...def] : def;
  if (Array.isArray(def)) return raw === "" ? [] : raw.split(",");
  if (typeof def === "number") {
    const n = Number(raw);
    return Number.isFinite(n) ? n : def;
  }
  if (typeof def === "boolean") return raw === "1" || raw === "true";
  return raw;
}

/** Serialize one value against its default; null = omit from the URL (pure). */
export function serializeParam(value: UrlStateValue, def: UrlStateValue): string | null {
  if (Array.isArray(def)) {
    const arr = value as string[];
    return arr.length ? arr.join(",") : null;
  }
  if (value === def) return null;
  if (typeof def === "boolean") return value ? "1" : null;
  return String(value);
}

export function parseState<T extends Record<string, UrlStateValue>>(params: URLSearchParams, defaults: T): T {
  const out: Record<string, UrlStateValue> = {};
  for (const [k, def] of Object.entries(defaults)) out[k] = parseParam(params.get(k), def);
  return out as T;
}

export function buildQuery<T extends Record<string, UrlStateValue>>(
  state: T,
  defaults: T,
  preserve?: URLSearchParams,
): string {
  const next = new URLSearchParams();
  if (preserve) {
    for (const [k, v] of preserve.entries()) if (!(k in defaults)) next.set(k, v);
  }
  for (const [k, def] of Object.entries(defaults)) {
    const s = serializeParam(state[k], def);
    if (s !== null) next.set(k, s);
  }
  return next.toString();
}

export function useUrlState<T extends Record<string, UrlStateValue>>(
  defaults: T,
  opts: { shallow?: boolean } = {},
): [T, (patch: Partial<T>) => void] {
  const shallow = opts.shallow ?? true;
  const searchParams = useSearchParams();
  const pathname = usePathname() ?? "";
  const router = useRouter();
  // Freeze defaults on first render so inline object literals don't bust memos.
  const defaultsRef = useRef(defaults);

  const state = useMemo(
    () => parseState(new URLSearchParams(searchParams?.toString() ?? ""), defaultsRef.current),
    [searchParams],
  );

  const setState = useCallback(
    (patch: Partial<T>) => {
      const d = defaultsRef.current;
      const current = new URLSearchParams(window.location.search);
      const full: Record<string, UrlStateValue> = { ...parseState(current, d), ...patch };
      // Filter/sort/search changes restart pagination.
      if ("page" in d && !("page" in patch) && Object.keys(patch).some((k) => k !== "page")) {
        full.page = d.page;
      }
      const qs = buildQuery(full as T, d, current);
      const url = qs ? `${pathname}?${qs}` : pathname;
      if (shallow) window.history.replaceState(null, "", url);
      else router.replace(url, { scroll: false });
    },
    [pathname, router, shallow],
  );

  return [state, setState];
}
