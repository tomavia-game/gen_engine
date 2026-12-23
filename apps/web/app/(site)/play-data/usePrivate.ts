"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError } from "../../../lib/api";

const KEY = "gen.feedbackKey";

export interface PrivateLoad<T> {
  data: T | undefined;
  error: string | undefined;
  needKey: boolean;
  busy: boolean;
  key: string;
  setKey: (key: string) => void;
  open: () => void;
}

export function usePrivate<T>(fetcher: (key: string) => Promise<T>): PrivateLoad<T> {
  const [key, setKey] = useState("");
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string>();
  const [needKey, setNeedKey] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    async (k: string) => {
      setBusy(true);
      setError(undefined);
      try {
        setData(await fetcher(k));
        setNeedKey(false);
        if (k) localStorage.setItem(KEY, k);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          setNeedKey(true);
          if (k) setError("That key is not right.");
        } else setError(err instanceof ApiError ? err.message : "Couldn't load the play data.");
      } finally {
        setBusy(false);
      }
    },
    [fetcher],
  );

  useEffect(() => {
    const k = localStorage.getItem(KEY) ?? "";
    setKey(k);
    void load(k);
  }, [load]);

  return { data, error, needKey, busy, key, setKey, open: () => void load(key.trim()) };
}
