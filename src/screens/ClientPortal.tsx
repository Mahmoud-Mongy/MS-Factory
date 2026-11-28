import { useMemo, useState } from "react";
import { useAuth } from "../app/auth";
import { useRouter } from "../app/router";
import { useMutate, useTable } from "../data/queries";
import { clientBalance, priceForClient } from "../data/selectors";
import { fmtDateTime, money, num } from "../lib/format";
import { Badge, Banner, Button, Empty, PageHead, Stat, Tile } from "../ui/primitives";
import { NumberField } from "../ui/NumberField";
import { useToast } from "../ui/Toast";
import { Icon } from "../ui/Icon";

const useClientData = () => {
  const { client } = useAuth();
  const products = useTable("products", { order: { column: "name" } });
  const recipes = useTable("recipes", { order: { column: "name" } });
  const invoices = useTable("invoices", { order: { column: "created_at", ascending: false } });
  const payments = useTable("payments");
  const orders = useTable("orders", { order: { column: "created_at", ascending: false } });
  const business = useTable("business", { eq: { id: 1 } });

  const catalog = useMemo(() => {
    const visible = (products.data ?? []).filter((p) => p.active !== false);
    if (visible.length) return visible.map((p) => ({ name: p.name, category: p.category }));
    return (recipes.data ?? [])
      .filter((r) => r.category !== "Base" || !/milk base/i.test(r.name))
      .map((r) => ({ name: r.name, category: r.category }));
  }, [products.data, recipes.data]);

  const myInvoices = (invoices.data ?? []).filter((i) => i.client === client?.name);
  const myPayments = (payments.data ?? []).filter((p) => p.client === client?.name);
  const myOrders = (orders.data ?? []).filter((o) => o.client === client?.name);
  const owed = client ? clientBalance(client.name, invoices.data ?? [], payments.data ?? []) : 0;

  return { client, catalog, myInvoices, myPayments, myOrders, owed, business: business.data?.[0] };
};

export function ClientHome() {
  const { navigate } = useRouter();
  const { client, catalog, myOrders, owed, myInvoices } = useClientData();

  return (
    <div className="stack stack--lg">
      <section className="hero">
        <div className="hero__eyebrow">{client?.name ?? "Client portal"}</div>
        <h1>Good day{client ? `, ${client.name}` : ""}.</h1>
        <p style={{ color: "#b9d3c4", marginTop: 6 }}>
          Order gelato and sorbet by the bin — we invoice when the order ships.
        </p>
        <div className="hero__stats">
          <div>
            <span>Balance</span>
            <strong className="num">{money(owed)}</strong>
          </div>
          <div>
            <span>Open orders</span>
            <strong className="num">{myOrders.filter((o) => o.status === "pending").length}</strong>
          </div>
          <div>
            <span>Invoices</span>
            <strong className="num">{myInvoices.length}</strong>
          </div>
          <div>
            <span>Flavours</span>
            <strong className="num">{catalog.length}</strong>
          </div>
        </div>
      </section>

      {owed > 0 ? (
        <Banner tone="warn">
          You have {money(owed)} outstanding. Payment details are on each invoice.
        </Banner>
      ) : (
        <Banner tone="info">Your account is settled.</Banner>
      )}

      <Button variant="primary" size="lg" block icon="plus" onClick={() => navigate("/client/order")}>
        Place an order
      </Button>

      <div className="grid grid--2">
        <Tile icon="download" title="My orders" sub={`${myOrders.length} placed`} tone="blue" onClick={() => navigate("/client/orders")} />
        <Tile icon="receipt" title="Invoices" sub={`${myInvoices.length} issued`} tone="plum" onClick={() => navigate("/client/orders")} />
      </div>

      {client && (
        <div className="card">
          <strong>Your prices</strong>
          <div className="stack stack--sm" style={{ marginTop: 8 }}>
            {catalog.map((p) => (
              <div key={p.name} className="kv">
                <span className="kv__k">{p.name}</span>
                <span className="kv__v num">
                  {money(priceForClient(client, p.name, p.category))} / bin
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function ClientOrder() {
  const { navigate } = useRouter();
  const { client, catalog } = useClientData();
  const notify = useToast();
  const insert = useMutate("orders");

  const [qty, setQty] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const lines = catalog
    .map((p) => ({ product: p.name, bins: Number.parseFloat(qty[p.name] ?? "") || 0 }))
    .filter((l) => l.bins > 0);
  const total = client ? lines.reduce((a, l) => a + l.bins * priceForClient(client, l.product, catalog.find((c) => c.name === l.product)?.category ?? ""), 0) : 0;

  const submit = async () => {
    if (!client) {
      notify("Client profile missing — contact the factory", "error");
      return;
    }
    if (!lines.length) {
      notify("Choose at least one flavour", "error");
      return;
    }
    setSaving(true);
    try {
      await insert.insert({
        client: client.name,
        items: lines,
        status: "pending",
        note: note || null,
      });
      notify("Order sent — we'll confirm shortly", "success");
      navigate("/client/orders");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not send the order", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="stack stack--lg">
      <PageHead eyebrow="Order" title="Build your order" sub="Pick flavours and how many 5 L bins you need." />

      <div className="stack stack--sm">
        {catalog.map((p) => (
          <div key={p.name} className="card row row--nowrap" style={{ padding: 12 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="list__title">{p.name}</div>
              <div className="list__sub">
                {p.category} · {money(priceForClient(client, p.name, p.category))} / bin
              </div>
            </div>
            <div style={{ width: 150, flex: "none" }}>
              <NumberField
                value={qty[p.name] ?? ""}
                onChange={(v) => setQty((q) => ({ ...q, [p.name]: v }))}
                min={0}
                suffix="bins"
                ariaLabel={`Bins of ${p.name}`}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="card">
        <label className="field">
          <span className="field__label">Note for the factory</span>
          <textarea className="input" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Delivery day, contact, PO…" />
        </label>
      </div>

      <div className="card">
        <div className="row row--between">
          <strong>{lines.length} lines</strong>
          <span className="num" style={{ fontSize: 20, fontWeight: 700 }}>{money(total)}</span>
        </div>
        <p className="field__hint">Final price is confirmed on the invoice.</p>
        <Button variant="primary" size="lg" block icon="check" style={{ marginTop: 10 }} loading={saving} onClick={() => void submit()}>
          Send order
        </Button>
      </div>
    </div>
  );
}

export function ClientOrders() {
  const { myOrders, myInvoices } = useClientData();

  return (
    <div className="stack stack--lg">
      <PageHead eyebrow="History" title="My orders & invoices" sub="Everything you ordered, and what was billed." />

      <div className="grid grid--2 md:grid--3">
        <Stat label="Orders" value={myOrders.length} sub="All time" />
        <Stat label="Pending" value={myOrders.filter((o) => o.status === "pending").length} sub="Awaiting confirmation" tone="warn" />
        <Stat label="Invoices" value={myInvoices.length} sub="Issued" />
      </div>

      {myOrders.length ? (
        <div className="stack">
          {myOrders.map((o) => (
            <div key={o.id} className="card">
              <div className="row row--between">
                <span className="list__sub">{fmtDateTime(o.created_at)}</span>
                <Badge tone={o.status === "pending" ? "amber" : o.status === "invoiced" ? "green" : "neutral"} dot>
                  {o.status}
                </Badge>
              </div>
              <div className="stack stack--sm" style={{ marginTop: 8 }}>
                {o.items.map((i, idx) => (
                  <div key={`${i.product}-${idx}`} className="row row--between">
                    <span>{i.product}</span>
                    <span className="num">{num(i.bins)} bins</span>
                  </div>
                ))}
              </div>
              {o.invoice_number && (
                <div className="row" style={{ marginTop: 8 }}>
                  <Icon name="receipt" size={16} />
                  <span className="mono">{o.invoice_number}</span>
                </div>
              )}
              {o.note && <p className="list__sub" style={{ marginTop: 6 }}>“{o.note}”</p>}
            </div>
          ))}
        </div>
      ) : (
        <div className="card">
          <Empty icon="download" title="No orders yet" text="Your orders will appear here with their status." />
        </div>
      )}

      {myInvoices.length > 0 && (
        <div className="card">
          <strong>Invoices</strong>
          <div className="stack stack--sm" style={{ marginTop: 8 }}>
            {myInvoices.map((i) => (
              <div key={i.id} className="kv">
                <span className="kv__k">
                  <span className="mono">{i.number}</span> · {fmtDateTime(i.created_at)}
                </span>
                <span className="kv__v num">{money(i.total)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function ClientNav() {
  const { path, navigate } = useRouter();
  const { client, signOut } = useAuth();
  const tabs = [
    { to: "/client", label: "Home", icon: "home" },
    { to: "/client/order", label: "Order", icon: "plus" },
    { to: "/client/orders", label: "History", icon: "file" },
  ];
  return (
    <>
      <header className="topbar">
        <img src="/logo.jpg" alt="" width={32} height={32} style={{ borderRadius: 9 }} />
        <span className="topbar__title">
          <span className="topbar__eyebrow">{client?.name ?? "Client"}</span>
          <span className="topbar__h">Malak &amp; Sons</span>
        </span>
        <button type="button" className="iconbtn iconbtn--ghost" onClick={() => void signOut()} aria-label="Sign out">
          <Icon name="logout" />
        </button>
      </header>
      <nav className="tabbar" aria-label="Client">
        {tabs.map((t) => (
          <button key={t.to} type="button" className="tabbar__item" aria-current={path === t.to ? "page" : undefined} onClick={() => navigate(t.to)}>
            <Icon name={t.icon} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </>
  );
}

export function ClientPortal({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell shell--client">
      <div className="main">
        <ClientNav />
        <main className="page">{children}</main>
      </div>
    </div>
  );
}
