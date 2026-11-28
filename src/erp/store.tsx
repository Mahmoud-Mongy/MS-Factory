import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { fetchCompanyId, loadBootstrap } from "./api";
import type { Bootstrap } from "./types";

const CACHE_KEY = "msf.bootstrap.v1";

interface CacheShape {
  companyId: number;
  at: number;
  data: Bootstrap;
}

let inFlight: Promise<Bootstrap> | null = null;

const readCache = (): CacheShape | null => {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheShape;
    if (!parsed?.data || typeof parsed.at !== "number") return null;
    return parsed;
  } catch {
    return null;
  }
};

const writeCache = (companyId: number, data: Bootstrap) => {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ companyId, at: Date.now(), data }));
  } catch {
    // Storage full or blocked: the app still works, it just loses the instant open.
  }
};

interface ErpValue {
  data: Bootstrap | null;
  companyId: number;
  loading: boolean;
  refreshing: boolean;
  error: string;
  updatedAt: number | null;
  reload: () => Promise<void>;
}

const ErpContext = createContext<ErpValue | null>(null);

export function ErpProvider({ children }: { children: ReactNode }) {
  const cached = useRef(readCache()).current;
  const [data, setData] = useState<Bootstrap | null>(cached?.data ?? null);
  const [companyId, setCompanyId] = useState(cached?.companyId ?? 1);
  const [loading, setLoading] = useState(!cached);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState<number | null>(cached?.at ?? null);

  const reload = useCallback(async () => {
    setRefreshing(true);
    setError("");
    try {
      const id = await fetchCompanyId();
      inFlight ??= loadBootstrap(id).finally(() => {
        inFlight = null;
      });
      const next = await inFlight;
      setCompanyId(id);
      setData(next);
      setUpdatedAt(Date.now());
      writeCache(id, next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load factory data.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const value = useMemo<ErpValue>(
    () => ({ data, companyId, loading, refreshing, error, updatedAt, reload }),
    [data, companyId, loading, refreshing, error, updatedAt, reload],
  );

  return <ErpContext.Provider value={value}>{children}</ErpContext.Provider>;
}

export function useErp(): ErpValue {
  const ctx = useContext(ErpContext);
  if (!ctx) throw new Error("useErp must be used inside ErpProvider");
  return ctx;
}

export function useData(): Bootstrap {
  const { data } = useErp();
  if (!data) throw new Error("Factory data is not loaded yet");
  return data;
}
