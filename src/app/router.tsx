import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

interface RouterValue {
  path: string;
  search: URLSearchParams;
  navigate: (to: string, opts?: { replace?: boolean }) => void;
  back: () => void;
  canBack: boolean;
}

const RouterContext = createContext<RouterValue | null>(null);

const currentPath = () => window.location.pathname.replace(/\/+$/, "") || "/";
const currentSearch = () => new URLSearchParams(window.location.search);

export function RouterProvider({ children }: { children: ReactNode }) {
  const [path, setPath] = useState(currentPath);
  const [search, setSearch] = useState(currentSearch);
  const [depth, setDepth] = useState(0);

  useEffect(() => {
    const onPop = () => {
      setPath(currentPath());
      setSearch(currentSearch());
      setDepth((d) => Math.max(0, d - 1));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = useCallback((to: string, opts?: { replace?: boolean }) => {
    const next = to.startsWith("/") ? to : `/${to}`;
    if (next === currentPath()) return;
    if (opts?.replace) {
      window.history.replaceState({ ms: true }, "", next);
      setPath(next.split("?")[0].replace(/\/+$/, "") || "/");
      setSearch(currentSearch());
      return;
    }
    window.history.pushState({ ms: true }, "", next);
    setPath(next.split("?")[0].replace(/\/+$/, "") || "/");
    setSearch(currentSearch());
    setDepth((d) => d + 1);
    window.scrollTo({ top: 0 });
  }, []);

  const back = useCallback(() => {
    if (depth > 0) {
      window.history.back();
    } else {
      navigate("/");
    }
  }, [depth, navigate]);

  const value = useMemo(
    () => ({ path, search, navigate, back, canBack: depth > 0 }),
    [back, depth, navigate, path, search],
  );

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useRouter(): RouterValue {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error("useRouter must be used inside RouterProvider");
  return ctx;
}

/** "/clients/abc" + "/clients/:id" -> { id: "abc" } */
export function match(path: string, pattern: string): Record<string, string> | null {
  const p = path.split("/").filter(Boolean);
  const t = pattern.split("/").filter(Boolean);
  if (p.length !== t.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < t.length; i++) {
    if (t[i].startsWith(":")) params[t[i].slice(1)] = decodeURIComponent(p[i]);
    else if (t[i] !== p[i]) return null;
  }
  return params;
}
