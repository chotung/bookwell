import { useCallback, useEffect, useState } from "react";
import { api } from "./api";

/** Loads data for a path, ignoring responses that arrive after the path changes. */
export function useApi<T>(path: string) {
  const [result, setResult] = useState<{ path: string; data?: T; error?: unknown }>({ path });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((current) => current + 1), []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: version triggers a reload
  useEffect(() => {
    let active = true;
    api<T>(path)
      .then((data) => active && setResult({ path, data }))
      .catch((error: unknown) => active && setResult({ path, error }));
    return () => {
      active = false;
    };
  }, [path, version]);

  const current = result.path === path ? result : { path };
  return { data: current.data, error: current.error, reload };
}
