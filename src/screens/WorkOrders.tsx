import { useMemo, useState } from "react";
import { useRouter } from "../app/router";
import { useData } from "../erp/store";
import { day, money, qty } from "../erp/format";
import { itemById, itemLabel, warehouseLabel } from "../erp/kpi";
import { Badge, Empty, PageHead, SearchInput, Section, Stat, KV } from "../ui/primitives";
import { Icon } from "../ui/Icon";
import { Segmented } from "../ui/Segmented";

const STATUS: Record<string, { label: string; tone: "green" | "amber" | "blue" | "neutral" }> = {
  completed: { label: "Completed", tone: "green" },
  in_progress: { label: "In progress", tone: "blue" },
  planned: { label: "Planned", tone: "amber" },
  draft: { label: "Draft", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const statusBadge = (status: string) => {
  const s = STATUS[status] ?? { label: status.replace(/_/g, " "), tone: "neutral" as const };
  return <Badge tone={s.tone} dot>{s.label}</Badge>;
};

export function WorkOrders() {
  const b = useData();
  const { navigate } = useRouter();
  const [filter, setFilter] = useState<"all" | "open" | "completed">("all");
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return [...b.work_orders]
      .filter((w) => (filter === "all" ? true : filter === "completed" ? w.status === "completed" : w.status !== "completed" && w.status !== "cancelled"))
      .filter((w) => !term || w.number.toLowerCase().includes(term) || itemLabel(b, w.item_id).toLowerCase().includes(term))
      .sort((a, z) => z.id - a.id);
  }, [b, filter, q]);

  const open = b.work_orders.filter((w) => w.status !== "completed" && w.status !== "cancelled").length;
  const produced = b.work_orders.reduce((s, w) => s + w.produced_quantity, 0);

  return (
    <div className="stack stack--lg">
      <PageHead eyebrow="Production" title="Work orders" sub="Every run of the floor: planned units, materials consumed and the cost per unit." />

      <div className="grid grid--auto">
        <Stat label="Orders" value={String(b.work_orders.length)} />
        <Stat label="Open" value={String(open)} tone={open ? "warn" : undefined} />
        <Stat label="Units produced" value={qty(produced)} />
        <Stat label="Average unit cost" value={money(produced ? b.work_orders.reduce((s, w) => s + w.material_cost, 0) / produced : 0)} />
      </div>

      <div className="filters">
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All" },
            { value: "open", label: "Open" },
            { value: "completed", label: "Completed" },
          ]}
        />
        <SearchInput value={q} onChange={setQ} placeholder="Search number or item…" />
      </div>

      <div className="list list--cards">
        {rows.length === 0 && <Empty icon="flask" title="No work orders" text="Adjust the filter or clear the search." />}
        {rows.map((w) => {
          const item = itemById(b, w.item_id);
          const planned = w.quantity || 0;
          const done = w.produced_quantity || 0;
          const progress = planned ? Math.min(100, Math.round((done / planned) * 100)) : 0;
          return (
            <button type="button" className="list__item list__item--tall" key={w.id} onClick={() => navigate(`/work-orders/${w.id}`)}>
              <span className="list__main">
                <span className="list__title">
                  {w.number} <Badge>{day(w.start_date ?? w.completed_at)}</Badge>
                </span>
                <span className="list__sub">{item?.name_ar || item?.name || itemLabel(b, w.item_id)}</span>
                <span className="progress" aria-hidden>
                  <span style={{ width: `${progress}%` }} />
                </span>
                <span className="list__sub">
                  {qty(done)} / {qty(planned)} produced · materials {money(w.material_cost)} · unit {money(w.unit_cost)}
                </span>
              </span>
              <span className="list__end">
                {statusBadge(w.status)}
              </span>
              <Icon name="chevronRight" size={16} className="list__chev" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function WorkOrderDetail({ id }: { id: number }) {
  const b = useData();
  const { back, navigate } = useRouter();
  const wo = b.work_orders.find((w) => w.id === id);

  if (!wo) {
    return <Empty icon="alert" title="Work order not found" action={<button className="btn btn--secondary" onClick={back}>Back</button>} />;
  }

  const item = itemById(b, wo.item_id);
  const materials = wo.materials ?? [];
  const costs = wo.costs ?? [];
  const outputs = wo.outputs ?? [];

  return (
    <div className="stack stack--lg">
      <PageHead
        eyebrow="Production"
        title={wo.number}
        sub={item?.name_ar || item?.name || itemLabel(b, wo.item_id)}
        actions={
          <button type="button" className="btn btn--secondary btn--sm" onClick={back}>
            <Icon name="back" size={16} /> Back
          </button>
        }
      />

      <div className="grid grid--auto">
        <Stat label="Status" value={statusBadge(wo.status)} sub={day(wo.completed_at ?? wo.start_date)} />
        <Stat label="Planned" value={qty(wo.quantity)} sub="units" />
        <Stat label="Produced" value={qty(wo.produced_quantity)} sub="units" />
        <Stat label="Unit cost" value={money(wo.unit_cost)} sub={`Materials ${money(wo.material_cost)}`} tone="accent" />
      </div>

      <Section title="Materials consumed">
        {materials.length === 0 ? (
          <Empty icon="leaf" title="No material lines" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Warehouse</th>
                  <th className="num">Quantity</th>
                  <th className="num">Cost</th>
                </tr>
              </thead>
              <tbody>
                {materials.map((m) => (
                  <tr key={m.id}>
                    <td data-label="Item">
                      <button type="button" className="linklike" onClick={() => navigate(`/items/${m.item_id}`)}>
                        {itemLabel(b, m.item_id)}
                      </button>
                      {m.notes && <div className="list__sub">{m.notes}</div>}
                    </td>
                    <td data-label="Warehouse">{warehouseLabel(b, m.warehouse_id)}</td>
                    <td className="num mono" data-label="Quantity">{qty(m.quantity)}</td>
                    <td className="num mono" data-label="Cost">{money(m.cost_amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      {outputs.length > 0 && (
        <Section title="Outputs">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Variant</th>
                  <th>Warehouse</th>
                  <th className="num">Planned</th>
                  <th className="num">Produced</th>
                </tr>
              </thead>
              <tbody>
                {outputs.map((o) => (
                  <tr key={o.id}>
                    <td data-label="Item">{itemLabel(b, o.item_id)}</td>
                    <td data-label="Variant">{o.variant ? `${o.variant.code} · ${o.variant.size || o.variant.colour || "—"}` : "—"}</td>
                    <td data-label="Warehouse">{warehouseLabel(b, o.warehouse_id)}</td>
                    <td className="num mono" data-label="Planned">{qty(o.planned_quantity)}</td>
                    <td className="num mono" data-label="Produced">{qty(o.produced_quantity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}

      {costs.length > 0 && (
        <Section title="Extra costs">
          <div className="card card--pad-lg sum">
            {costs.map((c) => (
              <div className="sum__row" key={c.id}>
                <span>{c.notes || "Cost"}</span>
                <span className="mono">{money(c.amount)}</span>
              </div>
            ))}
          </div>
        </Section>
      )}

      <Section title="Details">
        <div className="card card--pad-lg sum">
          <KV k="Warehouse" v={warehouseLabel(b, wo.warehouse_id)} />
          <KV k="Start" v={day(wo.start_date)} />
          <KV k="Due" v={day(wo.due_date)} />
          <KV k="Completed" v={day(wo.completed_at)} />
          {wo.notes && <KV k="Notes" v={wo.notes} />}
        </div>
      </Section>
    </div>
  );
}
