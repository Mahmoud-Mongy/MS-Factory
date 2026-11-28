import type { Client, Invoice, Material, MaterialMove, Punch, StockMove } from "./types";
import { defaultPrice } from "../lib/units";

export const stockByProduct = (moves: StockMove[] | undefined): Map<string, number> => {
  const map = new Map<string, number>();
  for (const m of moves ?? []) map.set(m.product, (map.get(m.product) ?? 0) + Number(m.delta));
  return map;
};

export const materialOnHand = (moves: MaterialMove[] | undefined): Map<string, number> => {
  const map = new Map<string, number>();
  for (const m of moves ?? []) map.set(m.material, (map.get(m.material) ?? 0) + Number(m.delta));
  return map;
};

export const itemOnHand = (moves: MaterialMove[] | undefined, itemId: string): number =>
  (moves ?? []).reduce((sum, m) => (m.item_id === itemId ? sum + Number(m.delta) : sum), 0);

export const lowMaterials = (materials: Material[], moves: MaterialMove[]): Material[] => {
  const onHand = materialOnHand(moves);
  return materials.filter((m) => Number(m.threshold) > 0 && (onHand.get(m.name) ?? 0) <= Number(m.threshold));
};

export interface Balance {
  client: string;
  invoiced: number;
  paid: number;
  owed: number;
  oldestDays: number;
}

export const balances = (invoices: Invoice[], payments: { client: string; amount: number }[]): Balance[] => {
  const map = new Map<string, Balance>();
  for (const inv of invoices) {
    const row = map.get(inv.client) ?? { client: inv.client, invoiced: 0, paid: 0, owed: 0, oldestDays: 0 };
    row.invoiced += Number(inv.total);
    const days = Math.floor((Date.now() - new Date(inv.created_at).getTime()) / 86_400_000);
    row.oldestDays = Math.max(row.oldestDays, days);
    map.set(inv.client, row);
  }
  for (const pay of payments) {
    const row = map.get(pay.client) ?? { client: pay.client, invoiced: 0, paid: 0, owed: 0, oldestDays: 0 };
    row.paid += Number(pay.amount);
    map.set(pay.client, row);
  }
  return [...map.values()].map((r) => ({ ...r, owed: Math.round((r.invoiced - r.paid) * 100) / 100 }));
};

export const clientBalance = (client: string, invoices: Invoice[], payments: { client: string; amount: number }[]): number => {
  const invoiced = invoices.filter((i) => i.client === client).reduce((a, i) => a + Number(i.total), 0);
  const paid = payments.filter((p) => p.client === client).reduce((a, p) => a + Number(p.amount), 0);
  return Math.round((invoiced - paid) * 100) / 100;
};

export const nextInvoiceNumber = (invoices: Invoice[]): string => {
  let max = 0;
  for (const inv of invoices) {
    const m = /(\d+)\s*$/.exec(inv.number ?? "");
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `INV-${String(max + 1).padStart(5, "0")}`;
};

export const priceForClient = (client: Client | null | undefined, product: string, category: string): number => {
  const custom = client?.prices?.[product];
  return typeof custom === "number" ? custom : defaultPrice(category);
};

/** Worked milliseconds for a punch: elapsed minus breaks and lunches. */
export const punchWorkedMs = (punch: Punch, until = Date.now()): number => {
  const start = new Date(punch.clock_in).getTime();
  const end = punch.clock_out ? new Date(punch.clock_out).getTime() : until;
  const pauses = [...(punch.breaks ?? []), ...(punch.lunches ?? [])].reduce(
    (sum, span) => sum + Math.max(0, (span.end ?? until) - span.start),
    0,
  );
  return Math.max(0, end - start - pauses);
};

export const openPunchFor = (punches: Punch[], empId: string): Punch | undefined =>
  punches.find((p) => p.emp_id === empId && !p.clock_out);

export const openPunches = (punches: Punch[]): Punch[] => punches.filter((p) => !p.clock_out);

export interface ReorderRow {
  material: Material;
  onHand: number;
  target: number;
  toOrder: number;
  supplier: string;
  product: string;
  price: number | null;
  cost: number | null;
}

export const reorderRows = (
  materials: Material[],
  materialMoves: MaterialMove[],
  items: { material: string; supplier: string | null; product: string | null; price: number | null; is_primary: boolean | null; active: boolean | null }[],
): ReorderRow[] => {
  const onHand = materialOnHand(materialMoves);
  return materials
    .filter((m) => Number(m.threshold) > 0)
    .map((m) => {
      const on = Math.round((onHand.get(m.name) ?? 0) * 10) / 10;
      const item = items.find((i) => i.material === m.name && i.is_primary && i.active !== false) ?? items.find((i) => i.material === m.name);
      const target = Number(m.threshold) * 2;
      const toOrder = Math.max(0, Math.round((target - on) * 10) / 10);
      return {
        material: m,
        onHand: on,
        target,
        toOrder,
        supplier: item?.supplier ?? "—",
        product: item?.product ?? m.name,
        price: item?.price ?? null,
        cost: item?.price != null ? Math.round(toOrder * item.price * 100) / 100 : null,
      };
    })
    .filter((r) => r.toOrder > 0)
    .sort((a, b) => a.onHand / (a.material.threshold || 1) - b.onHand / (b.material.threshold || 1));
};
