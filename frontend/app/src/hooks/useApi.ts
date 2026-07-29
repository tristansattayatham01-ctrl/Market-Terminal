import { useEffect, useRef, useState } from "react";
import { apiGet } from "@/lib/api";

type Options = {
  /** Auto-refetch interval in ms. Default 30s. Set 0 to disable. */
  refreshIntervalMs?: number;
};

export function useApi<T>(path: string, enabled = true, options: Options = {}) {
  const refreshIntervalMs = options.refreshIntervalMs ?? 30_000;
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const silent = useRef(false);

  useEffect(() => {
    silent.current = false;
  }, [path]);

  useEffect(() => {
    if (!enabled || !path) {
      setLoading(false);
      setData(null);
      setError(null);
      return;
    }
    let cancelled = false;
    if (!silent.current) setLoading(true);
    setError(null);
    apiGet<T>(path)
      .then((json) => {
        if (cancelled) return;
        setData(json);
        setUpdatedAt(Date.now());
      })
      .catch((e) => !cancelled && setError(e.message ?? "Request failed"))
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          silent.current = true;
        }
      });
    return () => {
      cancelled = true;
    };
  }, [path, nonce, enabled]);

  useEffect(() => {
    if (!enabled || !path || !refreshIntervalMs) return;
    const id = window.setInterval(() => {
      silent.current = true;
      setNonce((n) => n + 1);
    }, refreshIntervalMs);
    return () => window.clearInterval(id);
  }, [path, enabled, refreshIntervalMs]);

  return {
    data,
    loading,
    error,
    updatedAt,
    refetch: () => {
      silent.current = false;
      setNonce((n) => n + 1);
    },
  };
}
