import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";

// Fetches a GET endpoint and exposes a reload() for after mutations.
// Responses for a stale path/reload are ignored so fast filter changes can't race.
export function useApi(path) {
  const [nonce, setNonce] = useState(0);
  const [result, setResult] = useState({ key: null, data: null, error: "" });
  const key = `${path}#${nonce}`;

  useEffect(() => {
    let cancelled = false;
    api
      .get(path)
      .then((data) => !cancelled && setResult({ key, data, error: "" }))
      .catch((err) => !cancelled && setResult((prev) => ({ ...prev, key, error: err.message })));
    return () => {
      cancelled = true;
    };
  }, [path, key]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  return { data: result.data, error: result.error, loading: result.key !== key, reload };
}
