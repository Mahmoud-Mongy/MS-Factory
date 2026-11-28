import { useMemo, useState } from "react";
import { useRouter } from "../app/router";
import { useData } from "../erp/store";
import { money, qty } from "../erp/format";
import { Empty, KV, PageHead, SearchInput, Section, Stat } from "../ui/primitives";
import { Icon } from "../ui/Icon";

export function Items() {
  const b = useData();
  const { navigate } = useRouter();
  const [q, setQ] = useState("");

  const stockByItem = useMemo(() => {
    const map = new Map<number, { qty: number; value: number }>();
    for (const r of b.stock) {
      const row = map.get(r.item_id) ?? { qty: 0, value: 0 };
      row.qty += r.quantity;
      row.value += r.value;
      map.set(r.item_id, row);
    }
    return map;
  }, [b.stock]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return b.items
      .filter((i) => !term || i.name.toLowerCase().includes(term) || i.name_ar.toLowerCase().includes(term) || i.code.toLowerCase().includes(term))
      .sort((a, z) => (stockByItem.get(z.id)?.value ?? 0) - (stockByItem.get(a.id)?.value ?? 0));
  }, [b.items, q, stockByItem]);

  const stocked = rows.filter((i) => (stockByItem.get(i.id)?.qty ?? 0) > 0).length;
  const totalValue = [...stockByItem.values()].reduce((s, r) => s + r.value, 0);

  return (
    <div className="stack stack--lg">
      <PageHead eyebrow="Production" title="Items" sub="Everything you buy, make or sell — with its variants and what is on hand." />

      <div className="grid grid--auto">
        <Stat label="Items" value={String(b.items.length)} />
        <Stat label="With stock" value={String(stocked)} />
        <Stat label="Variants" value={String(b.items.reduce((s, i) => s + (i.variants?.length ?? 0), 0))} />
        <Stat label="Stock value" value={money(totalValue)} tone="accent" />
      </div>

      <SearchInput value={q} onChange={setQ} placeholder="Search name or code…" />

      <div className="list list--cards">
        {rows.length === 0 && <Empty icon="grid" title="No items match" />}
        {rows.map((i) => {
          const s = stockByItem.get(i.id);
          return (
            <button type="button" className="list__item" key={i.id} onClick={() => navigate(`/items/${i.id}`)}>
              {i.image_url ? (
                <img src={i.image_url} alt="" className="thumb" />
              ) : (
                <span className="avatar avatar--terra">{i.code.slice(0, 2)}</span>
              )}
              <span className="list__main">
                <span className="list__title">{i.name_ar || i.name}</span>
                <span className="list__sub">
                  {i.code} · {i.variants?.length ? `${i.variants.length} variants` : i.item_type}
                </span>
              </span>
              <span className="list__end mono">
                {s ? `${qty(s.qty)}` : "—"}
                <span className="list__sub" style={{ display: "block" }}>
                  {s ? money(s.value) : ""}
                </span>
              </span>
              <Icon name="chevronRight" size={16} className="list__chev" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ItemDetail({ id }: { id: number }) {
  const b = useData();
  const { back, navigate } = useRouter();
  const item = b.items.find((i) => i.id === id);
  const stock = b.stock.filter((r) => r.item_id === id);
  const movements = b.movements.filter((m) => m.item_id === id).slice(-12).reverse();
  const orders = b.work_orders.filter((w) => w.item_id === id || w.materials?.some((m) => m.item_id === id)).slice(0, 8);

  if (!item) return <Empty icon="alert" title="Item not found" action={<button className="btn btn--secondary" onClick={back}>Back</button>} />;

  const onHand = stock.reduce((s, r) => s + r.quantity, 0);
  const value = stock.reduce((s, r) => s + r.value, 0);

  return (
    <div className="stack stack--lg">
      <PageHead
        eyebrow={item.code}
        title={item.name_ar || item.name}
        sub={item.description || item.notes || undefined}
        actions={<button type="button" className="btn btn--secondary btn--sm" onClick={back}><Icon name="back" size={16} /> Back</button>}
      />

      <div className="grid grid--auto">
        <Stat label="On hand" value={qty(onHand)} sub={stock[0]?.unit ?? ""} />
        <Stat label="Value" value={money(value)} tone="accent" />
        <Stat label="Sale price" value={money(item.sale_price)} />
        <Stat label="Purchase price" value={money(item.purchase_price)} />
      </div>

      <div className="grid grid--2">
        <Section title="Stock by warehouse">
          {stock.length === 0 ? (
            <Empty icon="box" title="No stock on hand" />
          ) : (
            <div className="list">
              {stock.map((r) => (
                <div className="list__item" key={`${r.warehouse_id}-${r.variant_id}`}>
                  <span className="list__main">
                    <span className="list__title">{r.warehouse_name}</span>
                    <span className="list__sub">
                      {r.variant_code ? `${r.variant_code} · ` : ""}
                      avg cost {money(r.unit_cost)}
                    </span>
                  </span>
                  <span className="list__end mono">
                    {qty(r.quantity)} {r.unit}
                    <span className="list__sub" style={{ display: "block" }}>{money(r.value)}</span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section title="Details">
          <div className="card card--pad-lg sum">
            <KV k="Code" v={item.code} />
            <KV k="Type" v={item.item_type} />
            <KV k="Tracks inventory" v={item.track_inventory ? "Yes" : "No"} />
            <KV k="Reorder level" v={qty(item.reorder_level)} />
            <KV k="Variants" v={String(item.variants?.length ?? 0)} />
          </div>
        </Section>
      </div>

      {item.variants?.length > 0 && (
        <Section title="Variants">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Size</th>
                  <th>Colour</th>
                  <th>Barcode</th>
                </tr>
              </thead>
              <tbody>
                {item.variants.map((v) => (
                  <tr key={v.id}>
                    <td className="mono" data-label="Code">{v.code}</td>
                    <td data-label="Size">{v.size || "—"}</td>
                    <td data-label="Colour">{v.colour || "—"}</td>
                    <td className="mono" data-label="Barcode">{v.barcode || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}

      <div className="grid grid--2">
        <Section title="Recent movements">
          <div className="list">
            {movements.length === 0 && <Empty icon="download" title="No movements" />}
            {movements.map((m) => (
              <div className="list__item" key={m.id}>
                <span className={`movement-dot movement-dot--${m.quantity >= 0 ? "in" : "out"}`} />
                <span className="list__main">
                  <span className="list__title">{m.movement_date}</span>
                  <span className="list__sub">{m.kind.replace(/_/g, " ")}</span>
                </span>
                <span className="list__end mono">{qty(m.quantity)}</span>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Work orders">
          <div className="list">
            {orders.length === 0 && <Empty icon="flask" title="Not used in work orders" />}
            {orders.map((w) => (
              <button type="button" className="list__item" key={w.id} onClick={() => navigate(`/work-orders/${w.id}`)}>
                <span className="list__main">
                  <span className="list__title">{w.number}</span>
                  <span className="list__sub">{w.status.replace(/_/g, " ")} · {qty(w.quantity)} units</span>
                </span>
                <Icon name="chevronRight" size={16} className="list__chev" />
              </button>
            ))}
          </div>
        </Section>
      </div>
    </div>
  );
}
