import { useEffect, useState } from "react";

/** useState persisted to localStorage (small preferences only). */
export function usePersistentState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      // Fall back to the pre-rename "hexbench-*" key once; the effect below
      // then persists the value under the new "benchcrate-*" key.
      const raw =
        localStorage.getItem(key) ?? localStorage.getItem(key.replace("benchcrate", "hexbench"));
      return raw !== null ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage full/blocked — state still works in-memory */
    }
  }, [key, value]);
  return [value, setValue] as const;
}
