import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { backend, type QueryOptions } from "./backend";
import type { Schema, TableName } from "./types";

export const tableKey = (table: TableName, opts?: QueryOptions) => [table, opts ?? {}] as const;

export function useTable<T extends TableName>(table: T, opts?: QueryOptions) {
  return useQuery({
    queryKey: tableKey(table, opts),
    queryFn: () => backend.list(table, opts),
    staleTime: 60_000,
  });
}

export function useFirst<T extends TableName>(table: T, opts?: QueryOptions) {
  return useQuery({
    queryKey: [...tableKey(table, opts), "first"],
    queryFn: () => backend.first(table, opts),
    staleTime: 60_000,
  });
}

export function useMutate<T extends TableName>(table: T) {
  const qc = useQueryClient();

  return useMemo(() => {
    const invalidate = () => qc.invalidateQueries({ queryKey: [table] });
    return {
      insert: async (row: Partial<Schema[T]> | Partial<Schema[T]>[]) => {
        const created = await backend.insert(table, row);
        await invalidate();
        return created;
      },
      update: async (id: string | number, patch: Partial<Schema[T]>) => {
        await backend.update(table, id, patch);
        await invalidate();
      },
      remove: async (id: string | number) => {
        await backend.remove(table, id);
        await invalidate();
      },
    };
  }, [qc, table]);
}

/** Multi-table writes (invoice + stock + ledger) invalidate everything they touch. */
export function useInvalidateTables() {
  const qc = useQueryClient();
  return (tables: TableName[]) => {
    for (const table of tables) qc.invalidateQueries({ queryKey: [table] });
  };
}

export function useSaveMutation<TArgs, TResult>(fn: (args: TArgs) => Promise<TResult>, tables: TableName[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      for (const table of tables) qc.invalidateQueries({ queryKey: [table] });
    },
  });
}
