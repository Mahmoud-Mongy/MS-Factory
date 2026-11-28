import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { env } from "../lib/env";
import { backend } from "../data/backend";
import type { Client } from "../data/types";

export type Role = "admin" | "staff" | "client";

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
  client: Client | null;
  signIn: (identifier: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

const DEMO_SESSION_KEY = "msf.demo.session";

const demoSession = (email: string): Session =>
  ({
    access_token: "demo",
    refresh_token: "demo",
    expires_in: 3600,
    token_type: "bearer",
    user: { id: "demo-user", email, app_metadata: {}, user_metadata: {}, aud: "authenticated", created_at: "" },
  }) as unknown as Session;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<Role>("staff");
  const [client, setClient] = useState<Client | null>(null);

  const resolve = useCallback(async (email: string) => {
    try {
      const admin = await backend.first("admins", { eq: { email } });
      if (admin) {
        setRole("admin");
        setClient(null);
        return;
      }
      let row = await backend.first("clients", { eq: { email } });
      if (!row && email.endsWith(`@${env.portalDomain}`)) {
        const portalId = email.slice(0, email.indexOf("@"));
        row = await backend.first("clients", { eq: { portal_id: portalId } });
      }
      if (row) {
        setRole("client");
        setClient(row);
        return;
      }
      setRole("staff");
      setClient(null);
    } catch {
      setRole("staff");
      setClient(null);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      if (env.demo) {
        const stored = localStorage.getItem(DEMO_SESSION_KEY);
        if (stored && !cancelled) {
          setSession(demoSession(stored));
          await resolve(stored);
        }
        if (!cancelled) setReady(true);
        return;
      }

      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      setSession(data.session ?? null);
      if (data.session?.user.email) await resolve(data.session.user.email);
      setReady(true);
    };

    void boot();

    if (env.demo) return () => void (cancelled = true);

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (next?.user.email) void resolve(next.user.email);
      else {
        setRole("staff");
        setClient(null);
      }
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [resolve]);

  const signIn = useCallback(
    async (identifier: string, password: string) => {
      const raw = identifier.trim();
      if (!raw || !password) throw new Error("Enter your email or client ID and your password.");

      if (env.demo) {
        if (password !== "demo") throw new Error("Demo mode: the password is “demo”.");
        const portalCandidate = raw.includes("@") ? null : raw.toUpperCase();
        const portalRow = portalCandidate
          ? await backend.first("clients", { eq: { portal_id: portalCandidate } })
          : null;
        const email = portalRow?.email ?? (raw.includes("@") ? raw.toLowerCase() : `${raw.toLowerCase()}@${env.portalDomain}`);
        localStorage.setItem(DEMO_SESSION_KEY, email);
        setSession(demoSession(email));
        await resolve(email);
        return;
      }

      const loginEmail = raw.includes("@") ? raw : `${raw.toLowerCase()}@${env.portalDomain}`;
      const { error } = await supabase.auth.signInWithPassword({ email: loginEmail, password });
      if (error) throw new Error(error.message);
    },
    [resolve],
  );

  const signOut = useCallback(async () => {
    if (env.demo) {
      localStorage.removeItem(DEMO_SESSION_KEY);
      setSession(null);
      setRole("staff");
      setClient(null);
      return;
    }
    await supabase.auth.signOut();
  }, []);

  const value = useMemo<AuthValue>(() => {
    const email = session?.user.email ?? "";
    const name = client?.name ?? (role === "admin" ? "Owner" : email.split("@")[0] || "Staff");
    return {
      ready,
      session,
      user: session ? { email, name } : null,
      role,
      isAdmin: role === "admin",
      client,
      signIn,
      signOut,
    };
  }, [client, ready, role, session, signIn, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
