import { supabase } from "../lib/supabase";
import { env } from "../lib/env";
import { demoBackend } from "./demo";
import type { Schema, TableName } from "./types";

export interface QueryOptions {
  order?: { column: string; ascending?: boolean };
  eq?: Record<string, string | number | boolean>;
  limit?: number;
}

export interface Backend {
  list<T extends TableName>(table: T, opts?: QueryOptions): Promise<Schema[T][]>;
  first<T extends TableName>(table: T, opts?: QueryOptions): Promise<Schema[T] | null>;
  insert<T extends TableName>(table: T, row: Partial<Schema[T]> | Partial<Schema[T]>[]): Promise<Schema[T][]>;
  update<T extends TableName>(table: T, id: string | number, patch: Partial<Schema[T]>): Promise<void>;
  remove<T extends TableName>(table: T, id: string | number): Promise<void>;
}

/**
 * postgrest-js infers row types from a generated Database type we do not have
 * (the schema is shared with the legacy app). The boundary is typed by Schema,
 * so the untyped builder is contained here.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const table = (name: string): any => (supabase.from as any)(name);

const fail = (error: { message: string } | null): never => {
  throw new Error(error?.message ?? "Request failed");
};

const supabaseBackend: Backend = {
  async list(tableName, opts) {
    let query = table(tableName).select("*");
    if (opts?.eq) for (const [col, val] of Object.entries(opts.eq)) query = query.eq(col, val);
    if (opts?.order) query = query.order(opts.order.column, { ascending: opts.order.ascending ?? true });
    if (opts?.limit) query = query.limit(opts.limit);
    const { data, error } = await query;
    if (error) fail(error);
    return (data ?? []) as never[];
  },

  async first(tableName, opts) {
    const rows = await supabaseBackend.list(tableName, { ...opts, limit: 1 });
    return rows[0] ?? null;
  },

  async insert(tableName, row) {
    const { data, error } = await table(tableName).insert(row).select();
    if (error) fail(error);
    if (!data) return [];
    return (Array.isArray(data) ? data : [data]) as never[];
  },

  async update(tableName, id, patch) {
    const { error } = await table(tableName).update(patch).eq("id", id);
    if (error) fail(error);
  },

  async remove(tableName, id) {
    const { error } = await table(tableName).delete().eq("id", id);
    if (error) fail(error);
  },
};

export const backend: Backend = env.demo ? demoBackend : supabaseBackend;
