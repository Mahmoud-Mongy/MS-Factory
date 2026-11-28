import { supabase } from "../lib/supabase";
import type { Bootstrap } from "./types";

const EMPTY: Bootstrap = {
  settings: {},
  team: [],
  items: [],
  stock: [],
  units: [],
  warehouses: [],
  contacts: [],
  invoices: [],
  payments: [],
  work_orders: [],
  movements: [],
  accounts: [],
  journal: [],
  periods: [],
  damage_events: [],
  item_groups: [],
};

const normalize = (raw: Partial<Bootstrap> | null | undefined): Bootstrap => {
  const src = raw ?? {};
  const out: Bootstrap = { ...EMPTY };
  for (const key of Object.keys(EMPTY) as (keyof Bootstrap)[]) {
    const value = src[key];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (out as any)[key] = key === "settings" ? value ?? {} : Array.isArray(value) ? value : [];
  }
  return out;
};

export async function fetchCompanyId(): Promise<number> {
  const { data, error } = await supabase
    .from("memberships")
    .select("company_id, role, is_active")
    .eq("is_active", true)
    .limit(5);
  if (error || !data?.length) return 1;
  return Number(data[0].company_id ?? 1);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const isTransient = (message: string): boolean => /timeout|cancel|network|fetch failed|503/i.test(message);

/** The bootstrap query is heavy; Postgres cancels it when the server is busy. Retry before surfacing. */
export async function loadBootstrap(companyId: number): Promise<Bootstrap> {
  let lastError = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await supabase.rpc("factory_load_bootstrap", { p_company_id: companyId });
    if (!error) {
      const payload = Array.isArray(data) ? data[0] : data;
      if (!payload) throw new Error("factory_load_bootstrap returned nothing.");
      return normalize(payload as Partial<Bootstrap>);
    }
    lastError = error.message;
    if (!isTransient(error.message)) break;
    await sleep(1200 * (attempt + 1));
  }
  throw new Error(lastError);
}

export async function callRpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}
