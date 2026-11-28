import { useMemo, useState } from "react";
import { useTable } from "../data/queries";
import { fmtDateTime, num, relDay } from "../lib/format";
import { Chips, Empty, PageHead, SearchInput } from "../ui/primitives";
import { Icon } from "../ui/Icon";

type Reason = "all" | "receiving" | "production" | "to floor" | "waste" | "recount";

export function MaterialLog() {
  const [reason, setReason] = useState<Reason>("all");
  const [query, setQuery] = useState("");
  const moves = useTable("material_moves", { order: { column: "created_at", ascending: false } });

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (moves.data ?? []).filter(
      (m) =>
        (reason === "all" || m.reason === reason) &&
        (!q || `${m.material} ${m.supplier ?? ""} ${m.note ?? ""} ${m.batch_num ?? ""}`.toLowerCase().includes(q)),
    );
  }, [moves.data, query, reason]);

  const groups = useMemo(() => {
    const map = new Map<string, typeof rows>();
    for (const r of rows) map.set(relDay(r.created_at), [...(map.get(relDay(r.created_at)) ?? []), r]);
    return [...map.entries()];
  }, [rows]);

  return (
    <div className="stack stack--lg">
      <PageHead eyebrow="Operations" title="Material movements" sub="Every receipt, batch deduction and floor move." />
      <div className="stack stack--sm">
        <SearchInput value={query} onChange={setQuery} placeholder="Filter by material, supplier or note…" />
        <Chips<Reason>
          value={reason}
          onChange={setReason}
          options={[
            { value: "all", label: "All" },
            { value: "receiving", label: "Receiving" },
            { value: "production", label: "Batches" },
            { value: "to floor", label: "To floor" },
            { value: "waste", label: "Waste" },
            { value: "recount", label: "Recounts" },
          ]}
        />
      </div>

      {!rows.length ? (
        <div className="card">
          <Empty icon="clock" title="No movements in this filter" />
        </div>
      ) : (
        groups.map(([day, list]) => (
          <section key={day} className="stack stack--sm">
            <div className="field__label">{day}</div>
            <div className="list">
              {list.map((m) => (
                <div key={m.id} className="list__item">
                  <span className={`avatar${Number(m.delta) < 0 ? " avatar--terra" : ""}`}>
                    <Icon name={Number(m.delta) < 0 ? "arrowDown" : "arrowUp"} size={16} />
                  </span>
                  <div className="list__main">
                    <span className="list__title">{m.material}</span>
                    <span className="list__sub">
                      {m.reason}
                      {m.supplier ? ` · ${m.supplier}` : ""}
                      {m.batch_num ? ` · ${m.batch_num}` : ""}
                      {m.note ? ` · ${m.note}` : ""}
                    </span>
                  </div>
                  <div className="list__end" style={{ flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
                    <span className="num" style={{ fontWeight: 700 }}>
                      {Number(m.delta) > 0 ? "+" : ""}
                      {num(m.delta)} {m.unit ?? ""}
                    </span>
                    <span className="list__sub">{fmtDateTime(m.created_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
