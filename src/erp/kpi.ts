import type { Bootstrap, Contact, Invoice, InvoiceKind, Item, StockRow } from "./types";
import { addMonths, daysBetween, endOfMonth, monthKey, startOfMonth, todayISO } from "./format";

export interface MonthTotals {
  key: string;
  sales: number;
  purchases: number;
  salesReturns: number;
  purchaseReturns: number;
  collected: number;
  paid: number;
}

const open = (i: Invoice): boolean => !i.voided_at;
const inRange = (i: Invoice, from: string, to: string): boolean =>
  open(i) && i.issue_date >= from && i.issue_date <= to;

export const totalsFor = (b: Bootstrap, key: string): MonthTotals => {
  const from = startOfMonth(key);
  const to = endOfMonth(key);
  const inv = b.invoices.filter((i) => inRange(i, from, to));
  const sum = (kind: InvoiceKind) => inv.filter((i) => i.kind === kind).reduce((s, i) => s + i.total, 0);
  const pays = b.payments.filter((p) => !p.reversed_at && p.date >= from && p.date <= to);
  return {
    key,
    sales: sum("sales"),
    purchases: sum("purchase"),
    salesReturns: sum("sales_return"),
    purchaseReturns: sum("purchase_return"),
    collected: pays.filter((p) => p.kind === "receive").reduce((s, p) => s + p.amount, 0),
    paid: pays.filter((p) => p.kind === "pay").reduce((s, p) => s + p.amount, 0),
  };
};

export const monthSeries = (b: Bootstrap, months = 12, anchor?: string): MonthTotals[] => {
  const last = anchor ?? latestMonth(b);
  return Array.from({ length: months }, (_, i) => totalsFor(b, addMonths(last, i - (months - 1))));
};

export const latestMonth = (b: Bootstrap): string => {
  const dates = [...b.invoices.map((i) => i.issue_date), ...b.payments.map((p) => p.date)].filter(Boolean).sort();
  return dates.length ? monthKey(dates[dates.length - 1]) : monthKey(todayISO());
};

export const availableMonths = (b: Bootstrap): string[] => {
  const set = new Set<string>();
  for (const i of b.invoices) if (i.issue_date) set.add(monthKey(i.issue_date));
  for (const p of b.payments) if (p.date) set.add(monthKey(p.date));
  return [...set].sort().reverse();
};

export const outstanding = (i: Invoice): number => Math.max(0, i.total - (i.amount_paid ?? 0));

export const receivables = (b: Bootstrap): number =>
  b.invoices.filter((i) => open(i) && (i.kind === "sales" || i.kind === "sales_return")).reduce((s, i) => s + (i.kind === "sales" ? outstanding(i) : -outstanding(i)), 0);

export const payables = (b: Bootstrap): number =>
  b.invoices.filter((i) => open(i) && (i.kind === "purchase" || i.kind === "purchase_return")).reduce((s, i) => s + (i.kind === "purchase" ? outstanding(i) : -outstanding(i)), 0);

export const stockValue = (b: Bootstrap): number => b.stock.reduce((s, r) => s + r.value, 0);

export const lowStock = (b: Bootstrap): StockRow[] =>
  b.stock.filter((r) => r.reorder_level > 0 && r.quantity <= r.reorder_level).sort((a, z) => a.quantity - z.quantity);

export interface Aging {
  contact: Contact;
  total: number;
  d0: number;
  d30: number;
  d60: number;
  d90: number;
  oldest: number;
}

export const aging = (b: Bootstrap, side: "customer" | "supplier", asOf = todayISO()): Aging[] => {
  const kinds: InvoiceKind[] = side === "customer" ? ["sales", "sales_return"] : ["purchase", "purchase_return"];
  const rows = new Map<number, Aging>();
  for (const i of b.invoices) {
    if (!open(i) || !kinds.includes(i.kind) || i.contact_id == null) continue;
    const owe = i.kind.endsWith("_return") ? -outstanding(i) : outstanding(i);
    if (Math.abs(owe) < 0.005) continue;
    const contact = b.contacts.find((c) => c.id === i.contact_id);
    if (!contact) continue;
    const row = rows.get(contact.id) ?? { contact, total: 0, d0: 0, d30: 0, d60: 0, d90: 0, oldest: 0 };
    const age = daysBetween(i.issue_date, asOf);
    row.total += owe;
    if (age <= 30) row.d0 += owe;
    else if (age <= 60) row.d30 += owe;
    else if (age <= 90) row.d60 += owe;
    else row.d90 += owe;
    row.oldest = Math.max(row.oldest, age);
    rows.set(contact.id, row);
  }
  return [...rows.values()].sort((a, z) => z.total - a.total);
};

export interface Ranked {
  id: number;
  name: string;
  value: number;
  count: number;
}

export const topContacts = (b: Bootstrap, side: "customer" | "supplier", from: string, to: string, limit = 6): Ranked[] => {
  const kind: InvoiceKind = side === "customer" ? "sales" : "purchase";
  const map = new Map<number, Ranked>();
  for (const i of b.invoices) {
    if (i.kind !== kind || !inRange(i, from, to) || i.contact_id == null) continue;
    const c = b.contacts.find((x) => x.id === i.contact_id);
    if (!c) continue;
    const row = map.get(c.id) ?? { id: c.id, name: c.name, value: 0, count: 0 };
    row.value += i.total;
    row.count += 1;
    map.set(c.id, row);
  }
  return [...map.values()].sort((a, z) => z.value - a.value).slice(0, limit);
};

export const topItems = (b: Bootstrap, from: string, to: string, limit = 6): Ranked[] => {
  const map = new Map<number, Ranked>();
  for (const i of b.invoices) {
    if (i.kind !== "sales" || !inRange(i, from, to)) continue;
    for (const l of i.lines) {
      if (l.item_id == null) continue;
      const item = b.items.find((x) => x.id === l.item_id);
      const row = map.get(l.item_id) ?? { id: l.item_id, name: item?.name_ar || item?.name || l.description, value: 0, count: 0 };
      row.value += l.quantity * l.unit_price;
      row.count += l.quantity;
      map.set(l.item_id, row);
    }
  }
  return [...map.values()].sort((a, z) => z.value - a.value).slice(0, limit);
};

export interface ProductionTotals {
  orders: number;
  produced: number;
  materialCost: number;
  extraCost: number;
  unitCost: number;
}

export const productionFor = (b: Bootstrap, from: string, to: string): ProductionTotals => {
  const orders = b.work_orders.filter((w) => {
    const stamp = (w.completed_at ?? w.start_date ?? "").slice(0, 10);
    return stamp >= from && stamp <= to;
  });
  const produced = orders.reduce((s, w) => s + (w.produced_quantity || w.quantity || 0), 0);
  const materialCost = orders.reduce((s, w) => s + (w.material_cost ?? 0), 0);
  const extraCost = orders.reduce((s, w) => s + (w.costs ?? []).reduce((x, c) => x + c.amount, 0), 0);
  return {
    orders: orders.length,
    produced,
    materialCost,
    extraCost,
    unitCost: produced > 0 ? (materialCost + extraCost) / produced : 0,
  };
};

export const itemById = (b: Bootstrap, id: number | null): Item | undefined =>
  id == null ? undefined : b.items.find((i) => i.id === id);

export const contactById = (b: Bootstrap, id: number | null): Contact | undefined =>
  id == null ? undefined : b.contacts.find((c) => c.id === id);

export const itemLabel = (b: Bootstrap, id: number | null): string => {
  const item = itemById(b, id);
  return item?.name_ar || item?.name || (id == null ? "—" : `#${id}`);
};

export const contactLabel = (b: Bootstrap, id: number | null): string => contactById(b, id)?.name ?? "—";

export const warehouseLabel = (b: Bootstrap, id: number | null): string =>
  b.warehouses.find((w) => w.id === id)?.name ?? "—";

export interface LedgerTotals {
  income: number;
  cogs: number;
  otherExpenses: number;
  expenses: number;
  netProfit: number;
}

export const ledgerTotals = (b: Bootstrap, from: string, to: string): LedgerTotals => {
  const accountType = new Map(b.accounts.map((a) => [a.id, a]));
  const byCode = (code: string) => b.accounts.find((a) => a.code === code);
  const cogsAccount = byCode("5100");
  let income = 0;
  let cogs = 0;
  let otherExpenses = 0;
  for (const entry of b.journal) {
    if (entry.entry_date < from || entry.entry_date > to) continue;
    for (const line of entry.lines) {
      const account = accountType.get(line.account_id);
      if (!account) continue;
      const amount = line.credit - line.debit;
      if (account.type === "income") income += amount;
      else if (account.type === "expense") {
        if (cogsAccount && account.id === cogsAccount.id) cogs += -amount;
        else otherExpenses += -amount;
      }
    }
  }
  const expenses = cogs + otherExpenses;
  return { income, cogs, otherExpenses, expenses, netProfit: income - expenses };
};
