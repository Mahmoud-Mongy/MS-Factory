import { useMemo, useState } from "react";
import { useRouter } from "../app/router";
import { useMutate, useTable } from "../data/queries";
import { fmtDateTime, num, plural } from "../lib/format";
import { Badge, Button, Empty, Field, PageHead, Select, Stat } from "../ui/primitives";
import { Sheet, useConfirm } from "../ui/Sheet";
import { NumberField } from "../ui/NumberField";
import { useToast } from "../ui/Toast";
import { Icon } from "../ui/Icon";
import type { Order, OrderItem } from "../data/types";

export function Orders() {
  const { navigate } = useRouter();
  const notify = useToast();
  const confirm = useConfirm();

  const orders = useTable("orders", { order: { column: "created_at", ascending: false } });
  const products = useTable("products", { order: { column: "name" } });
  const recipes = useTable("recipes", { order: { column: "name" } });
  const mutate = useMutate("orders");

  const [edit, setEdit] = useState<{ order: Order; items: OrderItem[]; product: string; bins: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const catalog = useMemo(() => {
    const active = (products.data ?? []).filter((p) => p.active !== false).map((p) => p.name);
    return active.length ? active : (recipes.data ?? []).map((r) => r.name);
  }, [products.data, recipes.data]);

  const rows = useMemo(
    () =>
      [...(orders.data ?? [])].sort((a, b) => {
        const rank = (o: Order) => (o.status === "pending" ? 0 : o.status === "invoiced" ? 1 : 2);
        return rank(a) - rank(b) || +new Date(b.created_at) - +new Date(a.created_at);
      }),
    [orders.data],
  );

  const pending = rows.filter((o) => o.status === "pending");

  const cancel = async (order: Order) => {
    if (!(await confirm({ title: "Cancel this order?", message: `${order.client} will see it as cancelled.`, confirmLabel: "Cancel order", danger: true }))) return;
    await mutate.update(order.id, { status: "cancelled" });
    notify("Order cancelled", "success");
  };

  const saveEdit = async () => {
    if (!edit) return;
    const items = edit.items.filter((i) => i.bins > 0);
    if (!items.length) {
      notify("An order needs at least one item", "error");
      return;
    }
    setSaving(true);
    try {
      await mutate.update(edit.order.id, { items });
      setEdit(null);
      notify("Order updated", "success");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not save", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="stack stack--lg">
      <PageHead eyebrow="Sales" title="Client orders" sub="Portal orders waiting to be turned into invoices." />

      <div className="grid grid--2 md:grid--3">
        <Stat label="Pending" value={pending.length} sub="Awaiting review" tone={pending.length ? "warn" : "accent"} />
        <Stat label="Total bins" value={num(pending.reduce((a, o) => a + o.items.reduce((s, i) => s + i.bins, 0), 0))} sub="To invoice" />
        <Stat label="All orders" value={rows.length} sub="Every status" />
      </div>

      {!rows.length ? (
        <div className="card">
          <Empty icon="download" title="No orders yet" text="Orders submitted from the client portal land here." />
        </div>
      ) : (
        <div className="stack">
          {rows.map((order) => {
            const bins = order.items.reduce((a, i) => a + i.bins, 0);
            return (
              <div
                key={order.id}
                className="card"
                style={order.status === "pending" ? { borderColor: "color-mix(in srgb, var(--terra-500) 35%, var(--line))" } : undefined}
              >
                <div className="row row--between">
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 17 }}>{order.client}</div>
                    <div className="list__sub">
                      {fmtDateTime(order.created_at)} · {plural(bins, "bin")}
                      {order.invoice_number ? ` · ${order.invoice_number}` : ""}
                    </div>
                  </div>
                  <Badge tone={order.status === "pending" ? "terra" : order.status === "invoiced" ? "green" : "neutral"} dot>
                    {order.status}
                  </Badge>
                </div>

                <div className="divider" />

                <div className="stack stack--sm">
                  {order.items.map((item, idx) => (
                    <div key={`${item.product}-${idx}`} className="row row--between">
                      <span>{item.product}</span>
                      <span className="num" style={{ fontWeight: 700 }}>
                        {plural(item.bins, "bin")}
                      </span>
                    </div>
                  ))}
                </div>

                {order.note && <p className="list__sub" style={{ marginTop: 10 }}>“{order.note}”</p>}

                {order.status === "pending" && (
                  <div className="row" style={{ marginTop: 12 }}>
                    <Button
                      variant="primary"
                      size="sm"
                      icon="receipt"
                      onClick={() => navigate(`/invoices/new?order=${order.id}&client=${encodeURIComponent(order.client)}`)}
                    >
                      Review &amp; invoice
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon="edit"
                      onClick={() => setEdit({ order, items: order.items.map((i) => ({ ...i })), product: catalog[0] ?? "", bins: "1" })}
                    >
                      Edit
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => void cancel(order)}>
                      Cancel
                    </Button>
                  </div>
                )}

                {order.status === "invoiced" && order.invoice_number && (
                  <div className="row" style={{ marginTop: 12 }}>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon="receipt"
                      onClick={() => {
                        const target = (orders.data ?? []).find((o) => o.id === order.id);
                        if (target) navigate(`/invoices`);
                      }}
                    >
                      {order.invoice_number}
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Sheet
        open={!!edit}
        title="Edit order items"
        onClose={() => setEdit(null)}
        footer={
          <>
            <Button variant="secondary" block onClick={() => setEdit(null)}>
              Cancel
            </Button>
            <Button variant="primary" block loading={saving} onClick={() => void saveEdit()}>
              Save order
            </Button>
          </>
        }
      >
        {edit && (
          <>
            <div className="stack stack--sm">
              {edit.items.map((item, idx) => (
                <div key={`${item.product}-${idx}`} className="row row--nowrap">
                  <span className="list__title" style={{ flex: 1 }}>{item.product}</span>
                  <div style={{ width: 150 }}>
                    <NumberField
                      value={String(item.bins)}
                      onChange={(v) =>
                        setEdit({ ...edit, items: edit.items.map((it, i) => (i === idx ? { ...it, bins: Number(v) || 0 } : it)) })
                      }
                      min={0}
                      suffix="bins"
                    />
                  </div>
                  <button
                    type="button"
                    className="iconbtn iconbtn--ghost"
                    aria-label={`Remove ${item.product}`}
                    onClick={() => setEdit({ ...edit, items: edit.items.filter((_, i) => i !== idx) })}
                  >
                    <Icon name="trash" size={16} />
                  </button>
                </div>
              ))}
            </div>

            <hr className="divider" />
            <div className="grid grid--2">
              <Field label="Add product">
                <Select value={edit.product} onChange={(e) => setEdit({ ...edit, product: e.target.value })}>
                  {catalog.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Bins">
                <NumberField value={edit.bins} onChange={(v) => setEdit({ ...edit, bins: v })} min={1} suffix="bins" />
              </Field>
            </div>
            <Button
              variant="secondary"
              icon="plus"
              onClick={() => {
                const bins = Number(edit.bins) || 0;
                if (!edit.product || bins <= 0) return;
                const existing = edit.items.findIndex((i) => i.product === edit.product);
                const items =
                  existing >= 0
                    ? edit.items.map((i, idx) => (idx === existing ? { ...i, bins: i.bins + bins } : i))
                    : [...edit.items, { product: edit.product, bins }];
                setEdit({ ...edit, items, bins: "1" });
              }}
            >
              Add line
            </Button>
          </>
        )}
      </Sheet>
    </div>
  );
}
