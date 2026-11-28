import { useEffect, useMemo, useState } from "react";
import { useRouter } from "../app/router";
import { useAuth } from "../app/auth";
import { backend } from "../data/backend";
import { useTable } from "../data/queries";
import { nextInvoiceNumber, priceForClient, stockByProduct } from "../data/selectors";
import { money, plural } from "../lib/format";
import { Banner, Button, Empty, Field, Input, PageHead, Select, Textarea } from "../ui/primitives";
import { NumberField } from "../ui/NumberField";
import { useToast } from "../ui/Toast";
import { Icon } from "../ui/Icon";

interface Line {
  product: string;
  qty: string;
  price: string;
}

export function InvoiceNew({ search }: { search: URLSearchParams }) {
  const { navigate } = useRouter();
  const { user, isAdmin } = useAuth();
  const notify = useToast();

  const clients = useTable("clients", { order: { column: "name" } });
  const recipes = useTable("recipes", { order: { column: "name" } });
  const products = useTable("products", { order: { column: "name" } });
  const invoices = useTable("invoices", { order: { column: "created_at", ascending: false } });
  const stockMoves = useTable("stock_moves");
  const orders = useTable("orders");

  const orderId = search.get("order") ?? "";
  const order = (orders.data ?? []).find((o) => o.id === orderId);

  const catalog = useMemo(() => {
    const names = (products.data ?? []).filter((p) => p.active !== false).map((p) => p.name);
    const recipeNames = (recipes.data ?? [])
      .filter((r) => r.category === "Gelato" || r.category === "Sorbet" || (r.category === "Base" && !/milk base/i.test(r.name)))
      .map((r) => r.name);
    return [...new Set([...names, ...recipeNames])];
  }, [products.data, recipes.data]);

  const [clientName, setClientName] = useState(search.get("client") ?? "");
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [saving, setSaving] = useState(false);

  const client = (clients.data ?? []).find((c) => c.name === clientName);
  const stock = stockByProduct(stockMoves.data);

  const priceFor = (product: string): string => {
    const category = (recipes.data ?? []).find((r) => r.name === product)?.category ?? "";
    return String(priceForClient(client, product, category));
  };

  useEffect(() => {
    if (order && !lines.length) {
      setLines(order.items.map((i) => ({ product: i.product, qty: String(i.bins), price: "" })));
    } else if (!lines.length && search.get("product")) {
      setLines([{ product: search.get("product") ?? "", qty: search.get("qty") ?? "1", price: "" }]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order]);

  useEffect(() => {
    setLines((prev) =>
      prev.map((l) => (l.price === "" ? { ...l, price: priceFor(l.product) } : l)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientName, recipes.data]);

  const computed = lines.map((l) => ({
    ...l,
    qtyNum: Number.parseFloat(l.qty) || 0,
    priceNum: Number.parseFloat(l.price) || 0,
  }));
  const clean = computed.filter((l) => l.product && l.qtyNum > 0);
  const subtotal = clean.reduce((a, l) => a + l.qtyNum * l.priceNum, 0);

  const issue = async () => {
    if (!isAdmin) {
      notify("Only an owner account can issue invoices", "error");
      return;
    }
    if (!clientName || !clean.length) {
      notify("Pick a client and add at least one line", "error");
      return;
    }

    setSaving(true);
    let number = nextInvoiceNumber(invoices.data ?? []);
    const info = {
      name: clientName,
      address: client?.address ?? "",
      phone: client?.phone ?? "",
      email: client?.email ?? "",
    };
    const payloadItems = clean.map((l) => ({
      product: l.product,
      qty: l.qtyNum,
      price: l.priceNum,
      total: Math.round(l.qtyNum * l.priceNum * 100) / 100,
    }));

    let created: { id: string } | null = null;
    for (let attempt = 0; attempt < 4 && !created; attempt++) {
      try {
        const rows = await backend.insert("invoices", {
          number,
          client: clientName,
          client_info: info,
          items: payloadItems,
          subtotal,
          total: subtotal,
          note: note || null,
          created_by: user?.email ?? null,
        });
        created = (rows[0] as { id: string }) ?? null;
      } catch (e) {
        const message = e instanceof Error ? e.message : "";
        if (/duplicate|unique/i.test(message) && attempt < 3) {
          const m = /(\d+)\s*$/.exec(number);
          number = `INV-${String(Number(m?.[1] ?? 0) + 1).padStart(5, "0")}`;
          continue;
        }
        notify(message || "Could not save the invoice", "error");
        setSaving(false);
        return;
      }
    }

    const warnings: string[] = [];
    try {
      await backend.insert(
        "stock_moves",
        payloadItems.map((l) => ({
          product: l.product,
          delta: -l.qty,
          reason: "shipment",
          client: clientName,
          note: number,
          employee: user?.email ?? null,
        })),
      );
    } catch (e) {
      warnings.push(e instanceof Error ? e.message : "stock not reduced");
    }

    if (client) {
      const prices = { ...(client.prices ?? {}) };
      for (const l of payloadItems) prices[l.product] = l.price;
      try {
        await backend.update("clients", client.id, { prices });
      } catch (e) {
        warnings.push(e instanceof Error ? e.message : "client prices not updated");
      }
    }

    if (order) {
      try {
        await backend.update("orders", order.id, { status: "invoiced", invoice_number: number });
      } catch (e) {
        warnings.push(e instanceof Error ? e.message : "order not marked invoiced");
      }
    }

    setSaving(false);
    if (warnings.length) notify(`Invoice ${number} saved, but: ${warnings[0]}`, "error");
    else notify(`Invoice ${number} issued`, "success");
    navigate(`/invoices/${created?.id ?? ""}`);
  };

  if (!isAdmin) {
    return (
      <div className="card">
        <Empty icon="receipt" title="Owners only" text="Staff accounts cannot issue invoices." action={<Button onClick={() => navigate("/")}>Back</Button>} />
      </div>
    );
  }

  return (
    <div className="stack stack--lg">
      <PageHead eyebrow={order ? "From client order" : "New invoice"} title="Bill a client" sub="Issuing an invoice ships the bins and updates the client's balance in one step." />

      <div className="grid lg:cols-main">
        <div className="stack">
          <div className="card stack">
            <Field label="Client">
              <Select value={clientName} onChange={(e) => setClientName(e.target.value)}>
                <option value="">Select client…</option>
                {(clients.data ?? []).map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>

            <div className="stack stack--sm">
              <div className="field__label">Lines</div>
              {lines.length === 0 && <p className="list__sub">No lines yet — add one below.</p>}
              {lines.map((line, idx) => {
                const lineTotal = (Number.parseFloat(line.qty) || 0) * (Number.parseFloat(line.price) || 0);
                return (
                  <div key={idx} className="card card--flat" style={{ padding: 12 }}>
                    <div className="stack stack--sm">
                      <div className="row row--nowrap">
                        <Select
                          value={line.product}
                          onChange={(e) => {
                            const product = e.target.value;
                            setLines((prev) =>
                              prev.map((l, i) => (i === idx ? { ...l, product, price: priceFor(product) } : l)),
                            );
                          }}
                        >
                          {catalog.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </Select>
                        <button
                          type="button"
                          className="iconbtn iconbtn--ghost"
                          aria-label="Remove line"
                          onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                        >
                          <Icon name="trash" size={16} />
                        </button>
                      </div>
                      <div className="row row--nowrap">
                        <div style={{ flex: 1 }}>
                          <NumberField
                            value={line.qty}
                            onChange={(v) => setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, qty: v } : l)))}
                            min={0}
                            suffix="bins"
                          />
                        </div>
                        <Input
                          style={{ width: 110 }}
                          type="number"
                          inputMode="decimal"
                          value={line.price}
                          aria-label="Price per bin"
                          onChange={(e) => setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, price: e.target.value } : l)))}
                        />
                      </div>
                      <div className="row row--between">
                        <span className="list__sub">
                          {plural(stock.get(line.product) ?? 0, "bin")} on hand
                        </span>
                        <strong className="num">{money(lineTotal)}</strong>
                      </div>
                    </div>
                  </div>
                );
              })}

              <Button
                variant="secondary"
                icon="plus"
                onClick={() => {
                  const product = catalog[0] ?? "";
                  setLines((prev) => [...prev, { product, qty: "1", price: priceFor(product) }]);
                }}
              >
                Add line
              </Button>
            </div>

            <Field label="Note on invoice">
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Delivery instructions, PO…" />
            </Field>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="row row--between" style={{ marginBottom: 8 }}>
              <strong>Summary</strong>
              <span className="mono" style={{ fontSize: 12 }}>
                {nextInvoiceNumber(invoices.data ?? [])}
              </span>
            </div>
            {clean.map((l) => (
              <div key={l.product} className="kv">
                <span className="kv__k">
                  {l.qtyNum} × {l.product}
                </span>
                <span className="kv__v num">{money(l.qtyNum * l.priceNum)}</span>
              </div>
            ))}
            <div className="kv">
              <span className="kv__k">Subtotal</span>
              <span className="kv__v num">{money(subtotal)}</span>
            </div>
            <div className="row row--between" style={{ marginTop: 10 }}>
              <strong>Total</strong>
              <span className="num" style={{ fontSize: 22, fontWeight: 700 }}>
                {money(subtotal)}
              </span>
            </div>
            <Button variant="primary" size="lg" block icon="receipt" style={{ marginTop: 12 }} loading={saving} onClick={() => void issue()}>
              Issue invoice
            </Button>
          </div>

          <Banner tone="info">
            Stock is reduced by the bins shipped, and the client's price list is updated to what you charged.
          </Banner>
        </div>
      </div>
    </div>
  );
}
