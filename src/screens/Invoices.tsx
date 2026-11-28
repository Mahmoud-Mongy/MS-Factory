import { useMemo, useState } from "react";
import { useRouter } from "../app/router";
import { useTable } from "../data/queries";
import { balances, clientBalance } from "../data/selectors";
import { fmtDate, money, num } from "../lib/format";
import { Badge, Button, Empty, PageHead, SearchInput, Stat, KV } from "../ui/primitives";
import { Icon } from "../ui/Icon";

export function Invoices() {
  const { navigate } = useRouter();
  const [query, setQuery] = useState("");
  const invoices = useTable("invoices", { order: { column: "created_at", ascending: false } });
  const payments = useTable("payments");
  const clients = useTable("clients", { order: { column: "name" } });

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (invoices.data ?? []).filter(
      (i) => !q || `${i.number} ${i.client}`.toLowerCase().includes(q),
    );
  }, [invoices.data, query]);

  const book = balances(invoices.data ?? [], payments.data ?? []);
  const monthKey = new Date().toISOString().slice(0, 7);
  const billedMonth = (invoices.data ?? []).filter((i) => i.created_at.slice(0, 7) === monthKey).reduce((a, i) => a + Number(i.total), 0);
  const unpaid = book.reduce((a, b) => a + Math.max(0, b.owed), 0);

  return (
    <div className="stack stack--lg">
      <PageHead
        eyebrow="Sales"
        title="Invoices"
        sub="Every bin billed, with the balance still open per client."
        actions={
          <Button size="sm" variant="primary" icon="plus" onClick={() => navigate("/invoices/new")}>
            New
          </Button>
        }
      />

      <div className="grid grid--2 md:grid--3">
        <Stat label="Outstanding" value={money(unpaid)} sub={`${book.filter((b) => b.owed > 0).length} clients`} tone={unpaid > 0 ? "warn" : "accent"} />
        <Stat label="Billed this month" value={money(billedMonth)} sub={new Date().toLocaleDateString("en-CA", { month: "long" })} />
        <Stat label="Invoices" value={num(invoices.data?.length ?? 0)} sub={`${clients.data?.length ?? 0} clients`} />
      </div>

      <SearchInput value={query} onChange={setQuery} placeholder="Search by number or client…" />

      {rows.length ? (
        <div className="list">
          {rows.map((inv) => {
            const owed = clientBalance(inv.client, invoices.data ?? [], payments.data ?? []);
            return (
              <button key={inv.id} type="button" className="list__item" onClick={() => navigate(`/invoices/${inv.id}`)}>
                <span className="avatar">
                  <Icon name="receipt" size={16} />
                </span>
                <div className="list__main">
                  <span className="list__title">{inv.client}</span>
                  <span className="list__sub">
                    <span className="mono">{inv.number}</span> · {fmtDate(inv.created_at)} · {inv.items.length} lines
                  </span>
                </div>
                <div className="list__end" style={{ flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
                  <span className="num" style={{ fontWeight: 700 }}>{money(inv.total)}</span>
                  {owed > 0 ? <Badge tone="terra">open</Badge> : <Badge tone="green">paid</Badge>}
                </div>
                <Icon name="chevronRight" size={16} className="list__chev" />
              </button>
            );
          })}
        </div>
      ) : (
        <div className="card">
          <Empty icon="receipt" title="No invoices" text="Bill a client to see it here." action={<Button size="sm" onClick={() => navigate("/invoices/new")}>New invoice</Button>} />
        </div>
      )}
    </div>
  );
}

export function InvoiceView({ id }: { id: string }) {
  const { navigate } = useRouter();
  const invoices = useTable("invoices", { order: { column: "created_at", ascending: false } });
  const business = useTable("business", { eq: { id: 1 } });
  const payments = useTable("payments");

  const invoice = (invoices.data ?? []).find((i) => i.id === id);
  const biz = business.data?.[0];

  if (invoices.isLoading) return <div className="card"><div className="skel" style={{ width: "40%" }} /></div>;

  if (!invoice) {
    return (
      <div className="card">
        <Empty icon="receipt" title="Invoice not found" action={<Button onClick={() => navigate("/invoices")}>Back</Button>} />
      </div>
    );
  }

  const paid = (payments.data ?? []).filter((p) => p.client === invoice.client).reduce((a, p) => a + Number(p.amount), 0);
  const invoiced = (invoices.data ?? []).filter((i) => i.client === invoice.client).reduce((a, i) => a + Number(i.total), 0);
  const balance = Math.round((invoiced - paid) * 100) / 100;

  return (
    <div className="stack">
      <div className="row row--between no-print">
        <Button variant="ghost" size="sm" icon="back" onClick={() => navigate("/invoices")}>
          Invoices
        </Button>
        <div className="row">
          <Button variant="secondary" size="sm" icon="print" onClick={() => window.print()}>
            Print
          </Button>
          <Button variant="primary" size="sm" icon="wallet" onClick={() => navigate("/balances")}>
            Payments
          </Button>
        </div>
      </div>

      <div className="print-area">
        <div className="invsheet">
          <div className="row row--between" style={{ alignItems: "flex-start" }}>
            <div className="row" style={{ gap: 12, alignItems: "flex-start" }}>
              <img src="/logo.jpg" alt="" width={48} height={48} style={{ borderRadius: 10 }} />
              <div>
                <h2>{biz?.name ?? "Malak & Sons"}</h2>
                <div style={{ color: "#5d6b63", fontSize: 12, whiteSpace: "pre-line" }}>{biz?.address ?? ""}</div>
                <div style={{ color: "#5d6b63", fontSize: 12 }}>
                  {[biz?.phone, biz?.email].filter(Boolean).join(" · ")}
                </div>
              </div>
            </div>
            <div style={{ textAlign: "end" }}>
              <div style={{ fontSize: 10.5, letterSpacing: "0.12em", textTransform: "uppercase", color: "#5d6b63", fontWeight: 700 }}>
                Invoice
              </div>
              <div className="mono" style={{ fontSize: 18, fontWeight: 700 }}>{invoice.number}</div>
              <div style={{ fontSize: 12, color: "#5d6b63" }}>{fmtDate(invoice.created_at)}</div>
            </div>
          </div>

          <hr className="divider" />

          <div className="grid grid--2" style={{ gap: 16 }}>
            <div>
              <div style={{ fontSize: 10.5, letterSpacing: "0.12em", textTransform: "uppercase", color: "#5d6b63", fontWeight: 700, marginBottom: 4 }}>
                Billed to
              </div>
              <div style={{ fontWeight: 700 }}>{invoice.client_info?.name ?? invoice.client}</div>
              {invoice.client_info?.address && <div style={{ fontSize: 12, color: "#5d6b63" }}>{invoice.client_info.address}</div>}
              {invoice.client_info?.phone && <div style={{ fontSize: 12, color: "#5d6b63" }}>{invoice.client_info.phone}</div>}
              {invoice.client_info?.email && <div style={{ fontSize: 12, color: "#5d6b63" }}>{invoice.client_info.email}</div>}
            </div>
            <div style={{ textAlign: "end" }}>
              <div style={{ fontSize: 10.5, letterSpacing: "0.12em", textTransform: "uppercase", color: "#5d6b63", fontWeight: 700, marginBottom: 4 }}>
                Balance after this invoice
              </div>
              <div className="num" style={{ fontSize: 18, fontWeight: 700 }}>{money(balance)}</div>
              <div style={{ fontSize: 11.5, color: "#5d6b63" }}>Includes earlier invoices</div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th style={{ textAlign: "end" }}>Bins</th>
                <th style={{ textAlign: "end" }}>Price</th>
                <th style={{ textAlign: "end" }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {invoice.items.map((line, idx) => (
                <tr key={`${line.product}-${idx}`}>
                  <td>{line.product}</td>
                  <td style={{ textAlign: "end" }} className="num">{num(line.qty)}</td>
                  <td style={{ textAlign: "end" }} className="num">{money(line.price)}</td>
                  <td style={{ textAlign: "end" }} className="num">{money(line.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="totals">
            <div className="kv">
              <span className="kv__k">Subtotal</span>
              <span className="kv__v num">{money(invoice.subtotal)}</span>
            </div>
            <div className="kv">
              <span className="kv__k">Total</span>
              <span className="kv__v num">{money(invoice.total)}</span>
            </div>
          </div>

          {invoice.note && (
            <div style={{ marginTop: 12, fontSize: 12.5 }}>
              <strong>Note:</strong> {invoice.note}
            </div>
          )}

          <hr className="divider" />

          <div style={{ fontSize: 11.5, color: "#5d6b63", display: "grid", gap: 3 }}>
            {biz?.pay_etransfer && <div>E-transfer: {biz.pay_etransfer}</div>}
            {biz?.pay_bank && <div>Bank: {biz.pay_bank}</div>}
            {biz?.pay_cheque && <div>Cheque payable to: {biz.pay_cheque}</div>}
            {biz?.pay_note && <div>{biz.pay_note}</div>}
          </div>
        </div>
      </div>

      <div className="card no-print stack stack--sm">
        <KV k="Issued by" v={invoice.created_by ?? "—"} />
        <KV k="Client balance" v={money(balance)} />
        <KV k="Lines" v={invoice.items.length} />
      </div>
    </div>
  );
}
