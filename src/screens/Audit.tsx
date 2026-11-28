import { useMemo, useState } from "react";
import { useTable } from "../data/queries";
import { fmtDateTime, money, num } from "../lib/format";
import { Badge, Empty, PageHead, SearchInput, Stat } from "../ui/primitives";
import { Chips } from "../ui/Segmented";
import { Icon } from "../ui/Icon";

type Kind = "all" | "stock" | "material" | "invoice" | "payment" | "batch";

interface Event {
  id: string;
  at: string;
  kind: Kind;
  title: string;
  detail: string;
  amount?: string;
  delta?: number;
}

export function Audit() {
  const [kind, setKind] = useState<Kind>("all");
  const [query, setQuery] = useState("");

  const stockMoves = useTable("stock_moves", { order: { column: "created_at", ascending: false } });
  const materialMoves = useTable("material_moves", { order: { column: "created_at", ascending: false } });
  const invoices = useTable("invoices", { order: { column: "created_at", ascending: false } });
  const payments = useTable("payments", { order: { column: "created_at", ascending: false } });
  const batches = useTable("batches", { order: { column: "start_time", ascending: false } });

  const events = useMemo<Event[]>(() => {
    const rows: Event[] = [
      ...(stockMoves.data ?? []).map((m) => ({
        id: `s-${m.id}`,
        at: m.created_at,
        kind: "stock" as Kind,
        title: `${m.product} · ${m.reason}`,
        detail: [m.client, m.batch_num, m.note, m.employee].filter(Boolean).join(" · "),
        delta: Number(m.delta),
      })),
      ...(materialMoves.data ?? []).map((m) => ({
        id: `m-${m.id}`,
        at: m.created_at,
        kind: "material" as Kind,
        title: `${m.material} · ${m.reason}`,
        detail: [m.supplier, m.batch_num, m.note, m.employee].filter(Boolean).join(" · "),
        delta: Number(m.delta),
        amount: m.unit ?? undefined,
      })),
      ...(invoices.data ?? []).map((i) => ({
        id: `i-${i.id}`,
        at: i.created_at,
        kind: "invoice" as Kind,
        title: `Invoice ${i.number} · ${i.client}`,
        detail: `${i.items.length} lines · ${i.created_by ?? "—"}`,
        amount: money(i.total),
      })),
      ...(payments.data ?? []).map((p) => ({
        id: `p-${p.id}`,
        at: p.created_at,
        kind: "payment" as Kind,
        title: `Payment · ${p.client}`,
        detail: [p.method, p.note, p.created_by].filter(Boolean).join(" · "),
        amount: money(p.amount),
      })),
      ...(batches.data ?? []).map((b) => ({
        id: `b-${b.id}`,
        at: b.start_time,
        kind: "batch" as Kind,
        title: `Batch ${b.batch_num}`,
        detail: `${b.recipe_name} · × ${b.factor} · ${b.employee_name ?? "—"}`,
        amount: b.status,
      })),
    ];
    const q = query.trim().toLowerCase();
    return rows
      .filter((r) => (kind === "all" || r.kind === kind) && (!q || `${r.title} ${r.detail}`.toLowerCase().includes(q)))
      .sort((a, b) => +new Date(b.at) - +new Date(a.at))
      .slice(0, 300);
  }, [batches.data, invoices.data, kind, materialMoves.data, payments.data, query, stockMoves.data]);

  return (
    <div className="stack stack--lg">
      <PageHead eyebrow="Insights" title="Audit log" sub="One chronological record of every change worth knowing about." />

      <div className="grid grid--2 md:grid--3">
        <Stat label="Events" value={num(events.length)} sub="Latest 300" />
        <Stat label="Batch runs" value={num((batches.data ?? []).length)} sub="All time" />
        <Stat label="Movements" value={num((stockMoves.data ?? []).length + (materialMoves.data ?? []).length)} sub="Stock + material" />
      </div>

      <div className="stack stack--sm">
        <SearchInput value={query} onChange={setQuery} placeholder="Search events…" />
        <Chips<Kind>
          value={kind}
          onChange={setKind}
          options={[
            { value: "all", label: "All" },
            { value: "batch", label: "Batches" },
            { value: "stock", label: "Stock" },
            { value: "material", label: "Materials" },
            { value: "invoice", label: "Invoices" },
            { value: "payment", label: "Payments" },
          ]}
        />
      </div>

      {events.length ? (
        <div className="list">
          {events.map((e) => (
            <div key={e.id} className="list__item">
              <span
                className={`avatar${e.kind === "payment" ? " avatar--blue" : e.kind === "invoice" ? " avatar--plum" : e.delta && e.delta < 0 ? " avatar--terra" : ""}`}
              >
                <Icon
                  name={
                    e.kind === "invoice" ? "receipt" : e.kind === "payment" ? "wallet" : e.kind === "batch" ? "flask" : e.delta && e.delta < 0 ? "arrowDown" : "arrowUp"
                  }
                  size={16}
                />
              </span>
              <div className="list__main">
                <span className="list__title">{e.title}</span>
                <span className="list__sub">
                  {fmtDateTime(e.at)}
                  {e.detail ? ` · ${e.detail}` : ""}
                </span>
              </div>
              <div className="list__end" style={{ flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
                {e.delta != null ? (
                  <span className="num" style={{ fontWeight: 700 }}>
                    {e.delta > 0 ? "+" : ""}
                    {num(e.delta)} {e.amount ?? ""}
                  </span>
                ) : (
                  <Badge tone={e.kind === "invoice" ? "plum" : e.kind === "payment" ? "blue" : "neutral"}>{e.amount}</Badge>
                )}
                <span className="list__sub" style={{ textTransform: "capitalize" }}>{e.kind}</span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="card">
          <Empty icon="file" title="No events match" />
        </div>
      )}
    </div>
  );
}
