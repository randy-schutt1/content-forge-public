"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { SaveState } from "@/lib/types";

/**
 * Debounced autosave (TRD §14).
 * - Debounces saves after `delay` ms of inactivity.
 * - Exposes save state: idle | unsaved | saving | saved | error.
 * - Keeps a manual `flush()` for explicit Save buttons / blur.
 */
export function useAutosave<T>(
  initial: T,
  save: (value: T) => Promise<void>,
  { delay = 1000 }: { delay?: number } = {},
) {
  const [value, setValue] = useState<T>(initial);
  const [state, setState] = useState<SaveState>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef<T>(initial);
  const dirty = useRef(false);

  const runSave = useCallback(async () => {
    if (!dirty.current) return;
    setState("saving");
    try {
      await save(latest.current);
      dirty.current = false;
      setState("saved");
      setTimeout(() => setState((s) => (s === "saved" ? "idle" : s)), 1800);
    } catch {
      setState("error");
    }
  }, [save]);

  const update = useCallback(
    (next: Partial<T> | ((prev: T) => T)) => {
      setValue((prev) => {
        const merged =
          typeof next === "function" ? (next as (p: T) => T)(prev) : { ...prev, ...next };
        latest.current = merged;
        return merged;
      });
      dirty.current = true;
      setState("unsaved");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(runSave, delay);
    },
    [delay, runSave],
  );

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    await runSave();
  }, [runSave]);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  return { value, setValue, update, state, flush, setState };
}
