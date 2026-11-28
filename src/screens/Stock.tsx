import { useMemo, useState } from "react";
import { useRouter } from "../app/router";
import { useData } from "../erp/store";
import { money, qty } from "../erp/format";
import { lowStock, stockValue } from "../erp/kpi";
import { Badge, Empty, PageHead, SearchInput, Section, Stat } from "../ui/primitives";
import { Icon } from "../ui/Icon";
import { Select } from "../ui/primitives";

export function Stock() {
  const b = useData();
  const { navigate } = useRouter();
  const [q, setQ] = useState("");
  const [warehouse, setWarehouse] = useState("all");

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return b.stock
      .filter((r) => warehouse === "all" || String(r.warehouse_id) === warehouse)
      .filter((r) => !term || r.item_name.toLowerCase().includes(term) || r.item_name_ar.toLowerCase().includes(term) || r.item_code.toLowerCase().includes(term))
      .sort((a, z) => z.value - a.value);
  }, [b.stock, q, warehouse]);

  const total = rows.reduce((s, r) => s + r.value, 0);
  const low = lowStock(b);

  return (
    <div className="stack stack--lg">
      <PageHead eyebrow="Inventory" title="Stock on hand" sub="Valued at FIFO, per item, variant and warehouse." />

      <div className="grid grid--auto">
        <Stat label="Stock value" value={money(stockValue(b))} tone="accent" />
        <Stat label="Rows" value={String(b.stock.length)} />
        <Stat label="Warehouses" value={String(b.warehouses.length)} />
        <Stat label="Below reorder" value={String(low.length)} tone={low.length ? "warn" : undefined} />
      </div>

      <div className="filters">
        <SearchInput value={q} onChange={setQ} placeholder="Search item or code…" />
        <Select value={warehouse} onChange={(e) => setWarehouse(e.target.value)} aria-label="Warehouse">
          <option value="all">All warehouses</option>
          {b.warehouses.filter((w) => !w.is_group).map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </Select>
      </div>

      <Section title={`${rows.length} rows · ${money(total)}`}>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Warehouse</th>
                <th className="num">Quantity</th>
                <th className="num">Unit cost</th>
                <th className="num">Value</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.item_id}-${r.variant_id}-${r.warehouse_id}`}>
                  <td data-label="Item">
                    <button type="button" className="linklike" onClick={() => navigate(`/items/${r.item_id}`)}>
                      {r.item_name_ar || r.item_name}
                    </button>
                    <div className="list__sub">
                      {r.item_code}
                      {r.variant_code ? ` · ${r.variant_code}` : ""}
                    </div>
                  </td>
                  <td data-label="Warehouse">{r.warehouse_name}</td>
                  <td className="num mono" data-label="Quantity">
                    {qty(r.quantity)} {r.unit}
                    {r.reorder_level > 0 && r.quantity <= r.reorder_level && (
                      <Badge tone="amber">low</Badge>
                    )}
                  </td>
                  <td className="num mono" data-label="Unit cost">{money(r.unit_cost)}</td>
                  <td className="num mono" data-label="Value">{money(r.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <Empty icon="box" title="No stock rows" text="Try a different warehouse or clear the search." />}
      </Section>
    </div>
  );
}

export function Movements() {
  const b = useData();
  const { navigate } = useRouter();
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    const names = new Map(b.items.map((i) => [i.id, `${i.name} ${i.name_ar}`.toLowerCase()]));
    return [...b.movements]
      .filter((m) => !term || (m.item_id != null && (names.get(m.item_id) ?? "").includes(term)) || (m.reference ?? "").toLowerCase().includes(term))
      .sort((a, z) => (a.movement_date < z.movement_date ? 1 : a.movement_date > z.movement_date ? -1 : z.id - a.id));
  }, [b.items, b.movements, q]);

  const name = (id: number | null) => {
    const item = b.items.find((i) => i.id === id);
    return item?.name_ar || item?.name || "—";
  };

  return (
    <div className="stack stack--lg">
      <PageHead eyebrow="Inventory" title="Movements" sub="Every in and out: receipts, issues to production, sales, returns and damage." />

      <SearchInput value={q} onChange={setQ} placeholder="Search item or reference…" />

      <div className="list list--cards">
        {rows.length === 0 && <Empty icon="download" title="No movements" />}
        {rows.slice(0, 300).map((m) => (
          <button type="button" className="list__item" key={m.id} onClick={() => m.item_id != null && navigate(`/items/${m.item_id}`)}>
            <span className={`movement-dot movement-dot--${m.quantity >= 0 ? "in" : "out"}`} />
            <span className="list__main">
              <span className="list__title">{name(m.item_id)}</span>
              <span className="list__sub">
                {m.movement_date} · {m.kind.replace(/_/g, " ")}
                {m.reference ? ` · ${m.reference}` : ""}
              </span>
            </span>
            <span className="list__end mono">
              {m.quantity >= 0 ? "+" : ""}
              {qty(m.quantity)}
              <span className="list__sub" style={{ display: "block" }}>{money(m.total_cost ?? m.quantity * m.unit_cost)}</span>
            </span>
            <Icon name="chevronRight" size={16} className="list__chev" />
          </button>
        ))}
      </div>
    </div>
  );
}
