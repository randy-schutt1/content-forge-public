"use client";
import { useCallback, useEffect, useState } from "react";

type Updater = Set<string> | ((prev: Set<string>) => Set<string>);

/**
 * Selection set that survives navigation and component remounts within a tab.
 *
 * Server-paged lists (e.g. the Idea Library) remount on every page change
 * because of the route's loading boundary, which would otherwise wipe an
 * in-memory `useState` selection. Persisting to sessionStorage lets the user
 * page through, keep selecting, and bulk-act on the accumulated set. Cleared
 * explicitly (Clear selection) or after a successful bulk action.
 */
export function usePersistentSelection(storageKey: string) {
  const [selected, setInner] = useState<Set<string>>(new Set());

  // Hydrate once on mount (and re-hydrate if the key changes).
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      setInner(raw ? new Set(JSON.parse(raw) as string[]) : new Set());
    } catch {
      /* sessionStorage unavailable — fall back to in-memory only */
    }
  }, [storageKey]);

  const setSelected = useCallback(
    (updater: Updater) => {
      setInner((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        try {
          sessionStorage.setItem(storageKey, JSON.stringify([...next]));
        } catch {
          /* ignore */
        }
        return next;
      });
    },
    [storageKey],
  );

  return [selected, setSelected] as const;
}
