import { useMemo, useState } from "react";
import { useRouter } from "../app/router";
import { useData } from "../erp/store";
import { day, money, money2, qty } from "../erp/format";
import { contactLabel, outstanding } from "../erp/kpi";
import { Badge, Empty, KV, PageHead, SearchInput, Section, Stat } from "../ui/primitives";
import { Icon } from "../ui/Icon";
import { Segmented } from "../ui/Segmented";

type Kind = "all" | "sales" | "purchase" | "returns";

const KIND_LABEL: Record<string, string> = {
  sales: "Sales",
  purchase: "Purchase",
  sales_return: "Sales return",
  purchase_return: "Purchase return",
};

const kindTone = (kind: string): "green" | "blue" | "amber" | "plum" =>
  kind === "sales" ? "green" : kind === "purchase" ? "blue" : kind === "sales_return" ? "amber" : "plum";

export function Invoices() {
  const b = useData();
  const { navigate } = useRouter();
  const [kind, setKind] = useState<Kind>("all");
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return b.invoices
      .filter((i) => (kind === "all" ? true : kind === "returns" ? i.kind.endsWith("return") : i.kind === kind))
      .filter((i) => !term || i.number.toLowerCase().includes(term) || contactLabel(b, i.contact_id).toLowerCase().includes(term))
      .sort((a, z) => (a.issue_date < z.issue_date ? 1 : a.issue_date > z.issue_date ? -1 : z.id - a.id));
  }, [b, kind, q]);

  const sales = rows.filter((i) => i.kind === "sales").reduce((s, i) => s + i.total, 0);
  const purchases = rows.filter((i) => i.kind === "purchase").reduce((s, i) => s + i.total, 0);
  const open = rows.reduce((s, i) => s + outstanding(i), 0);

  return (
    <div className="stack stack--lg">
      <PageHead eyebrow="Trade" title="Invoices" sub="Purchases, sales and their returns — with what is still unpaid." />

      <div className="grid grid--auto">
        <Stat label="Invoices" value={String(rows.length)} />
        <Stat label="Sales" value={money(sales)} tone="accent" />
        <Stat label="Purchases" value={money(purchases)} />
        <Stat label="Outstanding" value={money(open)} tone={open ? "warn" : undefined} />
      </div>

      <div className="filters">
        <Segmented
          value={kind}
          onChange={setKind}
          options={[
            { value: "all", label: "All" },
            { value: "sales", label: "Sales" },
            { value: "purchase", label: "Purchases" },
            { value: "returns", label: "Returns" },
          ]}
        />
        <SearchInput value={q} onChange={setQ} placeholder="Search number or contact…" />
      </div>

      <div className="list list--cards">
        {rows.length === 0 && <Empty icon="receipt" title="No invoices" />}
        {rows.slice(0, 300).map((i) => (
          <button type="button" className="list__item" key={i.id} onClick={() => navigate(`/invoices/${i.id}`)}>
            <span className="list__main">
              <span className="list__title">
                {i.number} <Badge tone={kindTone(i.kind)}>{KIND_LABEL[i.kind]}</Badge>
                {i.voided_at && <Badge tone="danger">void</Badge>}
              </span>
              <span className="list__sub">
                {day(i.issue_date)} · {contactLabel(b, i.contact_id)}
              </span>
            </span>
            <span className="list__end mono">
              {money(i.total)}
              <span className="list__sub" style={{ display: "block" }}>
                {outstanding(i) > 0.5 ? `due ${money2(outstanding(i))}` : "paid"}
              </span>
            </span>
            <Icon name="chevronRight" size={16} className="list__chev" />
          </button>
        ))}
      </div>
    </div>
  );
}

export function InvoiceDetail({ id }: { id: number }) {
  const b = useData();
  const { back, navigate } = useRouter();
  const inv = b.invoices.find((i) => i.id === id);
  if (!inv) return <Empty icon="alert" title="Invoice not found" action={<button className="btn btn--secondary" onClick={back}>Back</button>} />;

  const payments = b.payments.filter((p) => p.allocations?.some((a) => a.invoice_id === inv.id));
  const cogs = inv.lines.reduce((s, l) => s + (l.cost_amount ?? 0), 0);

  return (
    <div className="stack stack--lg">
      <PageHead
        eyebrow={KIND_LABEL[inv.kind] ?? inv.kind}
        title={inv.number}
        sub={`${day(inv.issue_date)} · ${contactLabel(b, inv.contact_id)}`}
        actions={<button type="button" className="btn btn--secondary btn--sm" onClick={back}><Icon name="back" size={16} /> Back</button>}
      />

      <div className="grid grid--auto">
        <Stat label="Total" value={money(inv.total)} tone="accent" />
        <Stat label="Paid" value={money(inv.amount_paid)} />
        <Stat label="Outstanding" value={money(outstanding(inv))} tone={outstanding(inv) > 0 ? "warn" : undefined} />
        <Stat label="Lines" value={String(inv.lines.length)} />
      </div>

      <Section title="Lines">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Description</th>
                <th className="num">Qty</th>
                <th className="num">Price</th>
                <th className="num">Total</th>
              </tr>
            </thead>
            <tbody>
              {inv.lines.map((l) => (
                <tr key={l.id}>
                  <td data-label="Description">
                    {l.item_id != null ? (
                      <button type="button" className="linklike" onClick={() => navigate(`/items/${l.item_id}`)}>
                        {l.description || `Item #${l.item_id}`}
                      </button>
                    ) : (
                      l.description
                    )}
                  </td>
                  <td className="num mono" data-label="Qty">{qty(l.quantity)}</td>
                  <td className="num mono" data-label="Price">{money2(l.unit_price)}</td>
                  <td className="num mono" data-label="Total">{money(l.quantity * l.unit_price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <div className="grid grid--2">
        <Section title="Totals">
          <div className="card card--pad-lg sum">
            <div className="sum__row"><span>Subtotal</span><span className="mono">{money(inv.subtotal)}</span></div>
            <div className="sum__row"><span>Discount</span><span className="mono">{money(inv.discount_total)}</span></div>
            <div className="sum__row"><span>Tax</span><span className="mono">{money(inv.tax_total)}</span></div>
            <div className="sum__row sum__row--strong"><span>Total</span><span className="mono">{money(inv.total)}</span></div>
            {cogs > 0 && (
              <div className="sum__row"><span>Cost of goods</span><span className="mono">{money(cogs)}</span></div>
            )}
          </div>
        </Section>

        <Section title="Details">
          <div className="card card--pad-lg sum">
            <KV k="Due date" v={day(inv.due_date)} />
            <KV k="Status" v={inv.status} />
            <KV k="Currency" v={inv.currency} />
            <KV k="Contact" v={contactLabel(b, inv.contact_id)} />
            {inv.notes && <KV k="Notes" v={inv.notes} />}
            {payments.length > 0 && <KV k="Payments" v={`${payments.length}`} />}
          </div>
        </Section>
      </div>
    </div>
  );
}
