import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

export type Role = "admin" | "staff";

export interface AuthUser {
  email: string;
  name: string;
}

interface AuthValue {
  ready: boolean;
  session: Session | null;
  user: AuthUser | null;
  role: Role;
  isAdmin: boolean;
  signIn: (identifier: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<Role>("staff");

  const resolveRole = useCallback(async (userId: number | string) => {
    const { data } = await supabase.from("memberships").select("role, is_active").eq("user_id", userId).limit(1);
    const row = data?.[0];
    setRole(row?.role === "owner" || row?.role === "admin" ? "admin" : "staff");
  }, []);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      setSession(data.session ?? null);
      if (data.session?.user.email) await resolveRole(data.session.user.email);
      setReady(true);
    })();

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (next?.user.email) void resolveRole(next.user.email);
      else setRole("staff");
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [resolveRole]);

  const signIn = useCallback(async (identifier: string, password: string) => {
    const email = identifier.trim().toLowerCase();
    if (!email || !password) throw new Error("Enter your email and password.");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const value = useMemo<AuthValue>(() => {
    const email = session?.user.email ?? "";
    const meta = (session?.user.user_metadata ?? {}) as Record<string, unknown>;
    const name = String(meta.full_name ?? meta.name ?? email.split("@")[0] ?? "");
    return {
      ready,
      session,
      user: session ? { email, name } : null,
      role,
      isAdmin: role === "admin",
      signIn,
      signOut,
    };
  }, [ready, role, session, signIn, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
