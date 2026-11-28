import { useMemo, useState } from "react";
import { useData } from "../erp/store";
import {
  addMonths,
  compact,
  endOfMonth,
  money,
  monthLabel,
  qty,
  startOfMonth,
} from "../erp/format";
import { aging, availableMonths, latestMonth, ledgerTotals, lowStock, productionFor, receivables, payables, stockValue, totalsFor } from "../erp/kpi";
import { PageHead, Section, Stat } from "../ui/primitives";
import { Icon } from "../ui/Icon";

const Row = ({ label, value, tone, strong }: { label: string; value: string; tone?: "pos" | "neg"; strong?: boolean }) => (
  <div className={`sum__row${strong ? " sum__row--strong" : ""}`}>
    <span>{label}</span>
    <span className={`mono${tone ? ` ${tone === "pos" ? "pos" : "neg"}` : ""}`}>{value}</span>
  </div>
);

const delta = (now: number, before: number): { text: string; dir: "up" | "down" | "flat" } => {
  if (!before) return { text: "—", dir: "flat" };
  const change = ((now - before) / Math.abs(before)) * 100;
  if (Math.abs(change) < 0.5) return { text: "0%", dir: "flat" };
  return { text: `${change > 0 ? "+" : ""}${change.toFixed(0)}%`, dir: change > 0 ? "up" : "down" };
};

export function Summary() {
  const b = useData();
  const months = useMemo(() => availableMonths(b), [b]);
  const [month, setMonth] = useState(() => latestMonth(b));

  const t = useMemo(() => totalsFor(b, month), [b, month]);
  const prev = useMemo(() => totalsFor(b, addMonths(month, -1)), [b, month]);
  const prod = useMemo(() => productionFor(b, startOfMonth(month), endOfMonth(month)), [b, month]);

  const netSales = t.sales - t.salesReturns;
  const netPurchases = t.purchases - t.purchaseReturns;
  const cashNet = t.collected - t.paid;

  const ledger = useMemo(() => ledgerTotals(b, startOfMonth(month), endOfMonth(month)), [b, month]);
  const cogs = ledger.cogs;
  const grossProfit = ledger.income - ledger.cogs;

  const rec = receivables(b);
  const pay = payables(b);
  const stock = stockValue(b);
  const low = lowStock(b);

  const unbalanced = useMemo(
    () =>
      b.journal
        .filter((j) => j.entry_date >= startOfMonth(month) && j.entry_date <= endOfMonth(month))
        .filter((j) => {
          const d = j.lines.reduce((s, l) => s + l.debit, 0);
          const c = j.lines.reduce((s, l) => s + l.credit, 0);
          return Math.abs(d - c) > 0.01;
        }).length,
    [b.journal, month],
  );

  const dSales = delta(netSales, prev.sales - prev.salesReturns);
  const dPurch = delta(netPurchases, prev.purchases - prev.purchaseReturns);

  const warehouses = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of b.stock) map.set(r.warehouse_name, (map.get(r.warehouse_name) ?? 0) + r.value);
    return [...map.entries()].sort((a, z) => z[1] - a[1]).slice(0, 5);
  }, [b.stock]);

  return (
    <div className="stack stack--lg">
      <PageHead
        eyebrow="Overview"
        title="Monthly summary"
        sub="The closing sheet: what came in, what went out, what is still owed."
        actions={
          <button type="button" className="btn btn--ghost btn--sm print-only-hide" onClick={() => window.print()}>
            <Icon name="print" size={16} /> Print
          </button>
        }
      />

      <div className="monthbar">
        <button type="button" className="iconbtn" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}>
          <Icon name="chevronLeft" />
        </button>
        <div className="monthbar__label">
          <strong>{monthLabel(month)}</strong>
          <span className="muted">{months.length} months available</span>
        </div>
        <button type="button" className="iconbtn" aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))}>
          <Icon name="chevronRight" />
        </button>
      </div>

      <div className="grid grid--auto">
        <Stat label="Net sales" value={compact(netSales)} sub={money(netSales)} tone="accent" />
        <Stat label="Net purchases" value={compact(netPurchases)} sub={money(netPurchases)} />
        <Stat label="Net cash" value={compact(cashNet)} sub={`In ${compact(t.collected)} · Out ${compact(t.paid)}`} tone={cashNet < 0 ? "warn" : undefined} />
        <Stat label="Stock value" value={compact(stock)} sub={`${low.length} items to reorder`} />
      </div>

      <div className="grid grid--2">
        <Section title="Trading account">
          <div className="card card--pad-lg sum">
            <Row label="Sales invoices" value={money(t.sales)} />
            <Row label="Sales returns" value={`(${money(t.salesReturns)})`} tone="neg" />
            <Row label="Net sales" value={money(netSales)} strong />
            <div className="sum__gap" />
            <Row label="Purchases" value={money(t.purchases)} />
            <Row label="Purchase returns" value={`(${money(t.purchaseReturns)})`} tone="neg" />
            <Row label="Net purchases" value={money(netPurchases)} strong />
            <div className="sum__gap" />
            <Row label="Cost of goods sold" value={money(cogs)} />
            <Row label="Gross profit" value={money(grossProfit)} tone={grossProfit >= 0 ? "pos" : "neg"} strong />
            <Row label="Other expenses" value={money(ledger.otherExpenses)} />
            <Row label="Net profit" value={money(ledger.netProfit)} tone={ledger.netProfit >= 0 ? "pos" : "neg"} strong />
            <div className="sum__note">
              <Icon name="arrowUp" size={14} className={dSales.dir === "down" ? "rotate-180" : undefined} />
              Sales {dSales.text} vs last month · Purchases {dPurch.text}
            </div>
          </div>
        </Section>

        <Section title="Cash & balances">
          <div className="card card--pad-lg sum">
            <Row label="Collected from customers" value={money(t.collected)} tone="pos" />
            <Row label="Paid to suppliers" value={`(${money(t.paid)})`} tone="neg" />
            <Row label="Net cash movement" value={money(cashNet)} strong tone={cashNet >= 0 ? "pos" : "neg"} />
            <div className="sum__gap" />
            <Row label="Receivables (customers)" value={money(rec)} />
            <Row label="Payables (suppliers)" value={money(pay)} />
            <Row label="Working capital" value={money(rec - pay)} strong />
            <div className="sum__gap" />
            <Row label="Invoices issued" value={String(b.invoices.filter((i) => i.issue_date >= startOfMonth(month) && i.issue_date <= endOfMonth(month) && !i.voided_at).length)} />
            <Row label="Payments recorded" value={String(b.payments.filter((p) => p.date >= startOfMonth(month) && p.date <= endOfMonth(month) && !p.reversed_at).length)} />
          </div>
        </Section>
      </div>

      <div className="grid grid--2">
        <Section title="Production">
          <div className="card card--pad-lg sum">
            <Row label="Work orders" value={String(prod.orders)} />
            <Row label="Units produced" value={qty(prod.produced)} />
            <Row label="Materials consumed" value={money(prod.materialCost)} />
            <Row label="Extra costs" value={money(prod.extraCost)} />
            <Row label="Average unit cost" value={money(prod.unitCost)} strong />
          </div>
        </Section>

        <Section title="Stock by warehouse">
          <div className="card card--pad-lg sum">
            {warehouses.map(([name, value]) => (
              <div className="sum__row" key={name}>
                <span>{name}</span>
                <span className="bar-inline">
                  <span style={{ width: `${(value / Math.max(1, stock)) * 100}%` }} />
                </span>
                <span className="mono">{compact(value)}</span>
              </div>
            ))}
            <div className="sum__gap" />
            <Row label="Total stock value" value={money(stock)} strong />
          </div>
        </Section>
      </div>

      <Section title="Closing checks">
        <div className="card card--pad-lg checks">
          <div className={`check ${unbalanced === 0 ? "check--ok" : "check--bad"}`}>
            <Icon name={unbalanced === 0 ? "check" : "alert"} size={16} />
            {unbalanced === 0 ? "Journal entries balance this month" : `${unbalanced} unbalanced journal entries`}
          </div>
          <div className={`check ${rec >= 0 ? "check--ok" : "check--bad"}`}>
            <Icon name={rec >= 0 ? "check" : "alert"} size={16} />
            Receivables {money(rec)}
          </div>
          <div className={`check ${low.length === 0 ? "check--ok" : "check--warn"}`}>
            <Icon name={low.length === 0 ? "check" : "alert"} size={16} />
            {low.length === 0 ? "No item below reorder level" : `${low.length} items below reorder level`}
          </div>
          <div className="check check--ok">
            <Icon name="check" size={16} /> {aging(b, "customer").length} customers and {aging(b, "supplier").length} suppliers with open balances
          </div>
        </div>
      </Section>
    </div>
  );
}
