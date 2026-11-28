import { useMemo, useState } from "react";
import { useRouter } from "../app/router";
import { useData } from "../erp/store";
import { day, money } from "../erp/format";
import { initials } from "../erp/format";
import { Badge, Empty, KV, PageHead, SearchInput, Section, Stat } from "../ui/primitives";
import { Icon } from "../ui/Icon";
import { Segmented } from "../ui/Segmented";
import type { Bootstrap } from "../erp/types";

const balanceOf = (b: Bootstrap, contactId: number): number => {
  const invoiced = b.invoices
    .filter((i) => i.contact_id === contactId && !i.voided_at)
    .reduce((s, i) => s + (i.kind === "sales" || i.kind === "purchase" ? i.total : -i.total), 0);
  const paid = b.payments
    .filter((p) => p.contact_id === contactId && !p.reversed_at)
    .reduce((s, p) => s + (p.kind === "receive" ? p.amount : -p.amount), 0);
  const kind = b.contacts.find((c) => c.id === contactId)?.kind;
  // customer: invoiced - received; supplier: paid - invoiced
  return kind === "supplier" ? paid - invoiced : invoiced - paid;
};

export function Contacts() {
  const b = useData();
  const { navigate } = useRouter();
  const [side, setSide] = useState<"customer" | "supplier">("customer");
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return b.contacts
      .filter((c) => c.kind === side)
      .filter((c) => !term || c.name.toLowerCase().includes(term) || c.phone.includes(term))
      .map((c) => ({ contact: c, balance: balanceOf(b, c.id) }))
      .sort((a, z) => Math.abs(z.balance) - Math.abs(a.balance));
  }, [b, side, q]);

  const customers = b.contacts.filter((c) => c.kind === "customer");
  const suppliers = b.contacts.filter((c) => c.kind === "supplier");
  const owedToYou = customers.reduce((s, c) => s + Math.max(0, balanceOf(b, c.id)), 0);
  const youOwe = suppliers.reduce((s, c) => s + Math.max(0, balanceOf(b, c.id)), 0);

  return (
    <div className="stack stack--lg">
      <PageHead eyebrow="Trade" title="Customers & suppliers" sub="One ledger per contact, with the balance they carry right now." />

      <div className="grid grid--auto">
        <Stat label="Customers" value={String(customers.length)} sub={money(owedToYou)} tone="accent" />
        <Stat label="Suppliers" value={String(suppliers.length)} sub={money(youOwe)} />
        <Stat label="Contacts" value={String(b.contacts.length)} />
      </div>

      <div className="filters">
        <Segmented
          value={side}
          onChange={setSide}
          options={[
            { value: "customer", label: "Customers" },
            { value: "supplier", label: "Suppliers" },
          ]}
        />
        <SearchInput value={q} onChange={setQ} placeholder="Search name or phone…" />
      </div>

      <div className="list list--cards">
        {rows.length === 0 && <Empty icon="users" title="No contacts" />}
        {rows.map(({ contact, balance }) => (
          <button type="button" className="list__item" key={contact.id} onClick={() => navigate(`/contacts/${contact.id}`)}>
            <span className="avatar avatar--blue">{initials(contact.name)}</span>
            <span className="list__main">
              <span className="list__title">{contact.name}</span>
              <span className="list__sub">
                {[contact.phone, contact.governorate, contact.trade_type].filter(Boolean).join(" · ") || "—"}
              </span>
            </span>
            <span className="list__end mono">
              {money(balance)}
              {!contact.is_active && <Badge tone="neutral">inactive</Badge>}
            </span>
            <Icon name="chevronRight" size={16} className="list__chev" />
          </button>
        ))}
      </div>
    </div>
  );
}

export function ContactDetail({ id }: { id: number }) {
  const b = useData();
  const { back, navigate } = useRouter();
  const contact = b.contacts.find((c) => c.id === id);
  if (!contact) return <Empty icon="alert" title="Contact not found" action={<button className="btn btn--secondary" onClick={back}>Back</button>} />;

  const invoices = b.invoices.filter((i) => i.contact_id === id).sort((a, z) => (a.issue_date < z.issue_date ? 1 : -1));
  const payments = b.payments.filter((p) => p.contact_id === id).sort((a, z) => (a.date < z.date ? 1 : -1));
  const balance = balanceOf(b, id);
  const open = b.invoices.filter((i) => i.contact_id === id && !i.voided_at && i.total - i.amount_paid > 0.5);

  return (
    <div className="stack stack--lg">
      <PageHead
        eyebrow={contact.kind}
        title={contact.name}
        sub={[contact.phone, contact.email, contact.governorate].filter(Boolean).join(" · ")}
        actions={<button type="button" className="btn btn--secondary btn--sm" onClick={back}><Icon name="back" size={16} /> Back</button>}
      />

      <div className="grid grid--auto">
        <Stat label={contact.kind === "customer" ? "Balance owed" : "You owe"} value={money(balance)} tone={balance > 0 ? "warn" : "accent"} />
        <Stat label="Invoices" value={String(invoices.length)} sub={money(invoices.reduce((s, i) => s + i.total, 0))} />
        <Stat label="Payments" value={String(payments.length)} sub={money(payments.reduce((s, p) => s + p.amount, 0))} />
        <Stat label="Open invoices" value={String(open.length)} sub={money(open.reduce((s, i) => s + (i.total - i.amount_paid), 0))} />
      </div>

      <div className="grid grid--2">
        <Section title="Invoices">
          <div className="list">
            {invoices.length === 0 && <Empty icon="receipt" title="No invoices" />}
            {invoices.slice(0, 20).map((i) => (
              <button type="button" className="list__item" key={i.id} onClick={() => navigate(`/invoices/${i.id}`)}>
                <span className="list__main">
                  <span className="list__title">{i.number}</span>
                  <span className="list__sub">{day(i.issue_date)} · {i.kind.replace(/_/g, " ")}</span>
                </span>
                <span className="list__end mono">{money(i.total)}</span>
              </button>
            ))}
          </div>
        </Section>

        <Section title="Payments">
          <div className="list">
            {payments.length === 0 && <Empty icon="wallet" title="No payments" />}
            {payments.slice(0, 20).map((p) => (
              <div className="list__item" key={p.id}>
                <span className={`movement-dot movement-dot--${p.kind === "receive" ? "in" : "out"}`} />
                <span className="list__main">
                  <span className="list__title">{p.number}</span>
                  <span className="list__sub">{day(p.date)} · {p.kind === "receive" ? "received" : "paid"}</span>
                </span>
                <span className="list__end mono">{money(p.amount)}</span>
              </div>
            ))}
          </div>
        </Section>
      </div>

      <Section title="Contact details">
        <div className="card card--pad-lg sum">
          <KV k="Kind" v={contact.kind} />
          <KV k="Phone" v={contact.phone || "—"} />
          <KV k="Email" v={contact.email || "—"} />
          <KV k="Address" v={contact.address || "—"} />
          <KV k="Tax number" v={contact.tax_number || "—"} />
          <KV k="Payment terms" v={`${contact.payment_terms_days} days`} />
          <KV k="Credit limit" v={money(contact.credit_limit)} />
        </div>
      </Section>
    </div>
  );
}
