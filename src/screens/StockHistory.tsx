import { useMemo, useState } from "react";
import { useTable } from "../data/queries";
import { fmtDateTime, num, relDay } from "../lib/format";
import { Badge, Empty, PageHead, SearchInput, Chips } from "../ui/primitives";
import { Icon } from "../ui/Icon";

type Reason = "all" | "production" | "shipment" | "waste" | "recount";

export function StockHistory() {
  const [reason, setReason] = useState<Reason>("all");
  const [query, setQuery] = useState("");
  const moves = useTable("stock_moves", { order: { column: "created_at", ascending: false } });

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (moves.data ?? []).filter(
      (m) => (reason === "all" || m.reason === reason) && (!q || m.product.toLowerCase().includes(q)),
    );
  }, [moves.data, query, reason]);

  const groups = useMemo(() => {
    const map = new Map<string, typeof rows>();
    for (const row of rows) {
      const key = relDay(row.created_at);
      map.set(key, [...(map.get(key) ?? []), row]);
    }
    return [...map.entries()];
  }, [rows]);

  return (
    <div className="stack stack--lg">
      <PageHead eyebrow="Operations" title="Stock movements" sub="Every bin in or out, with who did it and why." />
      <div className="stack stack--sm">
        <SearchInput value={query} onChange={setQuery} placeholder="Filter by product…" />
        <Chips<Reason>
          value={reason}
          onChange={setReason}
          options={[
            { value: "all", label: "All" },
            { value: "production", label: "Production" },
            { value: "shipment", label: "Shipments" },
            { value: "waste", label: "Waste" },
            { value: "recount", label: "Recounts" },
          ]}
        />
      </div>

      {!rows.length ? (
        <div className="card">
          <Empty icon="clock" title="No movements" text="Stock entries appear as batches finish and invoices are issued." />
        </div>
      ) : (
        groups.map(([day, list]) => (
          <section key={day} className="stack stack--sm">
            <div className="field__label">
              {day} · {num(list.reduce((a, r) => a + Number(r.delta), 0))} net
            </div>
            <div className="list">
              {list.map((m) => (
                <div key={m.id} className="list__item">
                  <span className={`avatar${Number(m.delta) < 0 ? " avatar--terra" : ""}`}>
                    <Icon name={Number(m.delta) < 0 ? "arrowDown" : "arrowUp"} size={16} />
                  </span>
                  <div className="list__main">
                    <span className="list__title">{m.product}</span>
                    <span className="list__sub">
                      {m.reason}
                      {m.client ? ` · ${m.client}` : ""}
                      {m.batch_num ? ` · ${m.batch_num}` : ""}
                      {m.note ? ` · ${m.note}` : ""}
                    </span>
                  </div>
                  <div className="list__end" style={{ flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
                    <span className="num" style={{ fontWeight: 700 }}>
                      {Number(m.delta) > 0 ? "+" : ""}
                      {num(m.delta)}
                    </span>
                    <span className="list__sub">{fmtDateTime(m.created_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))
      )}

      <div className="card">
        <div className="row row--between">
          <strong>Net change</strong>
          <Badge tone="green">{num(rows.reduce((a, r) => a + Number(r.delta), 0))} bins</Badge>
        </div>
        <p className="list__sub" style={{ marginTop: 4 }}>
          For the current filter ({rows.length} entries).
        </p>
      </div>
    </div>
  );
}
