import { useMemo, useState } from "react";
import { useRouter } from "../app/router";
import { useAuth } from "../app/auth";
import { useMutate, useTable } from "../data/queries";
import { clientBalance } from "../data/selectors";
import { fmtDate, fmtDateTime, money, plural } from "../lib/format";
import { Badge, Button, Empty, Field, Input, KV, PageHead, Select, Stat, Textarea } from "../ui/primitives";
import { Sheet } from "../ui/Sheet";
import { useToast } from "../ui/Toast";
import { Segmented } from "../ui/Segmented";
import { Icon } from "../ui/Icon";

type Tab = "ledger" | "invoices" | "orders" | "prices";

export function ClientDetail({ id }: { id: string }) {
  const { navigate } = useRouter();
  const { user } = useAuth();
  const notify = useToast();

  const clients = useTable("clients");
  const invoices = useTable("invoices", { order: { column: "created_at", ascending: false } });
  const payments = useTable("payments", { order: { column: "created_at", ascending: false } });
  const orders = useTable("orders", { order: { column: "created_at", ascending: false } });
  const payMutate = useMutate("payments");

  const [tab, setTab] = useState<Tab>("ledger");
  const [pay, setPay] = useState<{ amount: string; method: string; note: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const client = (clients.data ?? []).find((c) => c.id === id);

  const ledger = useMemo(() => {
    if (!client) return [];
    const rows = [
      ...(invoices.data ?? [])
        .filter((i) => i.client === client.name)
        .map((i) => ({ id: i.id, at: i.created_at, label: `Invoice ${i.number}`, amount: Number(i.total), kind: "invoice" as const, ref: i })),
      ...(payments.data ?? [])
        .filter((p) => p.client === client.name)
        .map((p) => ({ id: p.id, at: p.created_at, label: `Payment · ${p.method ?? "—"}`, amount: -Number(p.amount), kind: "payment" as const, ref: p })),
    ];
    return rows.sort((a, b) => +new Date(b.at) - +new Date(a.at));
  }, [client, invoices.data, payments.data]);

  const invoiced = ledger.filter((l) => l.kind === "invoice").reduce((a, l) => a + l.amount, 0);
  const paid = -ledger.filter((l) => l.kind === "payment").reduce((a, l) => a + l.amount, 0);
  const owed = client ? clientBalance(client.name, invoices.data ?? [], payments.data ?? []) : 0;

  if (clients.isLoading) {
    return <div className="card"><div className="skel" style={{ width: "50%" }} /></div>;
  }

  if (!client) {
    return (
      <div className="card">
        <Empty icon="users" title="Client not found" action={<Button onClick={() => navigate("/clients")}>Back to clients</Button>} />
      </div>
    );
  }

  const savePayment = async () => {
    if (!pay) return;
    const amount = Number.parseFloat(pay.amount);
    if (!amount) {
      notify("Enter an amount", "error");
      return;
    }
    setSaving(true);
    try {
      await payMutate.insert({
        client: client.name,
        amount,
        method: pay.method || null,
        note: pay.note || null,
        created_by: user?.email ?? null,
      });
      setPay(null);
      notify("Payment recorded", "success");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not save", "error");
    } finally {
      setSaving(false);
    }
  };

  const clientOrders = (orders.data ?? []).filter((o) => o.client === client.name);
  const clientInvoices = (invoices.data ?? []).filter((i) => i.client === client.name);

  return (
    <div className="stack stack--lg">
      <PageHead
        eyebrow="Client"
        title={client.name}
        sub={[client.address, client.phone, client.email].filter(Boolean).join(" · ") || "No contact details yet"}
        actions={
          <>
            <Button size="sm" variant="secondary" icon="wallet" onClick={() => setPay({ amount: owed > 0 ? String(owed) : "", method: "e-transfer", note: "" })}>
              Payment
            </Button>
            <Button size="sm" variant="primary" icon="receipt" onClick={() => navigate(`/invoices/new?client=${encodeURIComponent(client.name)}`)}>
              Invoice
            </Button>
          </>
        }
      />

      <div className="grid grid--2 md:grid--3">
        <Stat label="Owed" value={money(owed)} tone={owed > 0 ? "warn" : "accent"} sub="Invoices minus payments" />
        <Stat label="Invoiced" value={money(invoiced)} sub={plural(clientInvoices.length, "invoice")} />
        <Stat label="Paid" value={money(paid)} sub={plural(ledger.length - clientInvoices.length, "payment")} />
      </div>

      <div className="card">
        <div className="grid md:grid--2" style={{ gap: 4 }}>
          <KV k="Portal ID" v={client.portal_id || "—"} />
          <KV k="Email" v={client.email ? <a href={`mailto:${client.email}`}>{client.email}</a> : "—"} />
          <KV k="Phone" v={client.phone || "—"} />
          <KV k="Custom prices" v={`${Object.keys(client.prices ?? {}).length} products`} />
        </div>
      </div>

      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: "ledger", label: "Ledger" },
          { value: "invoices", label: "Invoices" },
          { value: "orders", label: "Orders" },
          { value: "prices", label: "Prices" },
        ]}
      />

      {tab === "ledger" &&
        (ledger.length ? (
          <div className="list">
            {ledger.map((row) => (
              <div key={`${row.kind}-${row.id}`} className="list__item">
                <span className={`avatar${row.kind === "payment" ? " avatar--blue" : ""}`}>
                  <Icon name={row.kind === "payment" ? "arrowDown" : "receipt"} size={16} />
                </span>
                <div className="list__main">
                  <span className="list__title">{row.label}</span>
                  <span className="list__sub">{fmtDateTime(row.at)}</span>
                </div>
                <span className="num" style={{ fontWeight: 700, color: row.amount < 0 ? "var(--forest-600)" : undefined }}>
                  {money(row.amount)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="card"><Empty icon="wallet" title="No ledger entries yet" /></div>
        ))}

      {tab === "invoices" &&
        (clientInvoices.length ? (
          <div className="list">
            {clientInvoices.map((inv) => (
              <button key={inv.id} type="button" className="list__item" onClick={() => navigate(`/invoices/${inv.id}`)}>
                <span className="avatar">
                  <Icon name="receipt" size={16} />
                </span>
                <div className="list__main">
                  <span className="list__title">{inv.number}</span>
                  <span className="list__sub">
                    {fmtDate(inv.created_at)} · {inv.items.length} lines
                  </span>
                </div>
                <span className="num" style={{ fontWeight: 700 }}>{money(inv.total)}</span>
                <Icon name="chevronRight" size={16} className="list__chev" />
              </button>
            ))}
          </div>
        ) : (
          <div className="card"><Empty icon="receipt" title="No invoices yet" /></div>
        ))}

      {tab === "orders" &&
        (clientOrders.length ? (
          <div className="list">
            {clientOrders.map((o) => (
              <div key={o.id} className="list__item">
                <span className="list__main">
                  <span className="list__title">
                    {o.items.map((i) => `${i.bins}× ${i.product}`).join(", ")}
                  </span>
                  <span className="list__sub">
                    {fmtDateTime(o.created_at)} {o.invoice_number ? `· ${o.invoice_number}` : ""}
                  </span>
                </span>
                <Badge tone={o.status === "pending" ? "terra" : o.status === "invoiced" ? "green" : "neutral"}>{o.status}</Badge>
              </div>
            ))}
          </div>
        ) : (
          <div className="card"><Empty icon="download" title="No portal orders" /></div>
        ))}

      {tab === "prices" && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Product</th>
                <th style={{ textAlign: "end" }}>Price / bin</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(client.prices ?? {}).length ? (
                Object.entries(client.prices ?? {}).map(([product, price]) => (
                  <tr key={product}>
                    <td data-label="Product">{product}</td>
                    <td data-label="Price" style={{ textAlign: "end" }} className="num">
                      {money(price)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={2} className="list__sub">
                    No custom prices — category defaults apply ({money(47)} sorbet · {money(57)} gelato).
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <Sheet
        open={!!pay}
        title="Record payment"
        onClose={() => setPay(null)}
        footer={
          <>
            <Button variant="secondary" block onClick={() => setPay(null)}>
              Cancel
            </Button>
            <Button variant="primary" block loading={saving} onClick={() => void savePayment()}>
              Save payment
            </Button>
          </>
        }
      >
        {pay && (
          <>
            <Field label="Amount">
              <Input
                className="input--num"
                type="number"
                inputMode="decimal"
                value={pay.amount}
                onChange={(e) => setPay({ ...pay, amount: e.target.value })}
              />
            </Field>
            <Field label="Method">
              <Select value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })}>
                <option value="e-transfer">E-transfer</option>
                <option value="cheque">Cheque</option>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="bank">Bank transfer</option>
              </Select>
            </Field>
            <Field label="Note">
              <Textarea value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} placeholder="Reference, invoice number…" />
            </Field>
            <div className="list__sub">Outstanding balance: {money(owed)} · {plural(clientInvoices.length, "invoice")}</div>
          </>
        )}
      </Sheet>
    </div>
  );
}
