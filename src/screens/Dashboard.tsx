import { useMemo } from "react";
import { useRouter } from "../app/router";
import { useData, useErp } from "../erp/store";
import { compact, monthLabel, money, qty } from "../erp/format";
import { endOfMonth, startOfMonth } from "../erp/format";
import {
  aging,
  availableMonths,
  itemLabel,
  latestMonth,
  lowStock,
  monthSeries,
  payables,
  productionFor,
  receivables,
  stockValue,
  topContacts,
  totalsFor,
} from "../erp/kpi";
import { Badge, Empty, PageHead, Section, Stat } from "../ui/primitives";
import { Icon } from "../ui/Icon";

const Bars = ({ series }: { series: { key: string; sales: number; purchases: number }[] }) => {
  const max = Math.max(1, ...series.flatMap((s) => [s.sales, s.purchases]));
  return (
    <div className="bars">
      {series.map((s) => (
        <div className="bars__col" key={s.key}>
          <div className="bars__pair">
            <span className="bars__bar bars__bar--sales" style={{ height: `${(s.sales / max) * 100}%` }} title={`Sales ${money(s.sales)}`} />
            <span className="bars__bar bars__bar--buys" style={{ height: `${(s.purchases / max) * 100}%` }} title={`Purchases ${money(s.purchases)}`} />
          </div>
          <span className="bars__label">{s.key.slice(5)}</span>
        </div>
      ))}
    </div>
  );
};

export function Dashboard() {
  const b = useData();
  const { reload, refreshing } = useErp();
  const { navigate } = useRouter();

  const month = latestMonth(b);
  const from = startOfMonth(month);
  const to = endOfMonth(month);
  const totals = useMemo(() => totalsFor(b, month), [b, month]);
  const series = useMemo(() => monthSeries(b, 12, latestMonth(b)), [b]);
  const customers = useMemo(() => topContacts(b, "customer", from, to, 5), [b, from, to]);
  const low = useMemo(() => lowStock(b), [b]);
  const prod = useMemo(() => productionFor(b, from, to), [b, from, to]);
  const recent = useMemo(
    () => [...b.movements].sort((a, z) => (a.movement_date < z.movement_date ? 1 : -1)).slice(0, 7),
    [b.movements],
  );
  const months = availableMonths(b);

  const netSales = totals.sales - totals.salesReturns;
  const netPurchases = totals.purchases - totals.purchaseReturns;

  return (
    <div className="stack stack--lg">
      <PageHead
        eyebrow="Overview"
        title={monthLabel(month)}
        sub={`Latest activity · ${months.length} months of history · ${b.items.length} items`}
        actions={
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => void reload()} disabled={refreshing}>
            <Icon name="chart" size={16} /> {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        }
      />

      <div className="grid grid--auto">
        <Stat label="Sales this month" value={compact(netSales)} sub={`${money(netSales)}`} tone="accent" />
        <Stat label="Purchases" value={compact(netPurchases)} sub={`${money(netPurchases)}`} />
        <Stat label="Stock on hand" value={compact(stockValue(b))} sub={`${b.stock.length} item / warehouse rows`} />
        <Stat label="Receivables" value={compact(receivables(b))} sub={`Payables ${compact(payables(b))}`} tone={receivables(b) > 0 ? "warn" : undefined} />
      </div>

      <Section
        title="Sales vs purchases · last 12 months"
        action={
          <div className="legend">
            <span className="legend__dot legend__dot--sales" /> Sales
            <span className="legend__dot legend__dot--buys" /> Purchases
          </div>
        }
      >
        <div className="card card--pad-lg">
          <Bars series={series} />
        </div>
      </Section>

      <div className="grid grid--2">
        <Section title="Top customers this month" action={<button type="button" className="section-head__link" onClick={() => navigate("/contacts")}>All</button>}>
          <div className="list">
            {customers.length === 0 && <Empty icon="users" title="No sales yet this month" />}
            {customers.map((c) => (
              <button key={c.id} type="button" className="list__item" onClick={() => navigate(`/contacts/${c.id}`)}>
                <span className="avatar">{c.name.slice(0, 2)}</span>
                <span className="list__main">
                  <span className="list__title">{c.name}</span>
                  <span className="list__sub">
                    {c.count} invoice{c.count > 1 ? "s" : ""}
                  </span>
                </span>
                <span className="list__end mono">{compact(c.value)}</span>
                <Icon name="chevronRight" size={16} className="list__chev" />
              </button>
            ))}
          </div>
        </Section>

        <Section title="Reorder soon" action={<button type="button" className="section-head__link" onClick={() => navigate("/stock")}>Stock</button>}>
          <div className="list">
            {low.length === 0 && <Empty icon="box" title="Nothing under its reorder level" text="Set a reorder level on an item to see it here." />}
            {low.slice(0, 6).map((r) => (
              <button key={`${r.item_id}-${r.variant_id}-${r.warehouse_id}`} type="button" className="list__item" onClick={() => navigate(`/items/${r.item_id}`)}>
                <span className="list__main">
                  <span className="list__title">{r.item_name_ar || r.item_name}</span>
                  <span className="list__sub">
                    {r.warehouse_name} · {qty(r.quantity)} {r.unit}
                  </span>
                </span>
                <Badge tone="amber">≤ {qty(r.reorder_level)}</Badge>
              </button>
            ))}
          </div>
        </Section>
      </div>

      <div className="grid grid--2">
        <Section title="Production this month">
          <div className="card card--pad-lg stack stack--sm">
            <div className="row row--between">
              <span className="muted">Work orders</span>
              <strong className="mono">{prod.orders}</strong>
            </div>
            <div className="row row--between">
              <span className="muted">Units produced</span>
              <strong className="mono">{qty(prod.produced)}</strong>
            </div>
            <div className="row row--between">
              <span className="muted">Material cost</span>
              <strong className="mono">{money(prod.materialCost)}</strong>
            </div>
            <div className="row row--between">
              <span className="muted">Average unit cost</span>
              <strong className="mono">{money(prod.unitCost)}</strong>
            </div>
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => navigate("/work-orders")}>
              Open work orders <Icon name="chevronRight" size={15} />
            </button>
          </div>
        </Section>

        <Section title="Recent stock movements" action={<button type="button" className="section-head__link" onClick={() => navigate("/movements")}>All</button>}>
          <div className="list">
            {recent.map((m) => (
              <div className="list__item" key={m.id}>
                <span className={`movement-dot movement-dot--${m.quantity >= 0 ? "in" : "out"}`} />
                <span className="list__main">
                  <span className="list__title">{itemLabel(b, m.item_id)}</span>
                  <span className="list__sub">
                    {m.movement_date} · {m.kind.replace(/_/g, " ")}
                  </span>
                </span>
                <span className="list__end mono">
                  {m.quantity >= 0 ? "+" : ""}
                  {qty(m.quantity)}
                </span>
              </div>
            ))}
            {recent.length === 0 && <Empty icon="box" title="No movements yet" />}
          </div>
        </Section>
      </div>

      <Section title="Debt ageing">
        <div className="aging">
          {(["customer", "supplier"] as const).map((side) => {
            const rows = aging(b, side).slice(0, 4);
            return (
              <div className="card card--pad-lg" key={side}>
                <div className="section-head" style={{ marginBottom: 8 }}>
                  <h3>{side === "customer" ? "Customers owe you" : "You owe suppliers"}</h3>
                  <strong className="mono">{money(side === "customer" ? receivables(b) : payables(b))}</strong>
                </div>
                {rows.length === 0 && <p className="muted">Nothing outstanding.</p>}
                {rows.map((r) => (
                  <div className="aging__row" key={r.contact.id}>
                    <button type="button" className="aging__name" onClick={() => navigate(`/contacts/${r.contact.id}`)}>
                      {r.contact.name}
                    </button>
                    <div className="aging__buckets">
                      <span className="aging__b aging__b--0">{compact(r.d0)}</span>
                      <span className="aging__b aging__b--30">{compact(r.d30)}</span>
                      <span className="aging__b aging__b--60">{compact(r.d60)}</span>
                      <span className="aging__b aging__b--90">{compact(r.d90)}</span>
                    </div>
                    <span className="mono">{compact(r.total)}</span>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </Section>
    </div>
  );
}
