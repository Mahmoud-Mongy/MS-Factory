import { useMemo, useState } from "react";
import { useData } from "../erp/store";
import { day, money } from "../erp/format";
import { contactLabel } from "../erp/kpi";
import { Badge, Empty, PageHead, SearchInput, Stat } from "../ui/primitives";
import { Segmented } from "../ui/Segmented";

export function Payments() {
  const b = useData();
  const [kind, setKind] = useState<"all" | "receive" | "pay">("all");
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return b.payments
      .filter((p) => (kind === "all" ? true : p.kind === kind))
      .filter((p) => !term || p.number.toLowerCase().includes(term) || contactLabel(b, p.contact_id).toLowerCase().includes(term) || (p.reference ?? "").toLowerCase().includes(term))
      .sort((a, z) => (a.date < z.date ? 1 : a.date > z.date ? -1 : z.id - a.id));
  }, [b, kind, q]);

  const received = rows.filter((p) => p.kind === "receive").reduce((s, p) => s + p.amount, 0);
  const paid = rows.filter((p) => p.kind === "pay").reduce((s, p) => s + p.amount, 0);

  return (
    <div className="stack stack--lg">
      <PageHead eyebrow="Trade" title="Payments" sub="Money received from customers and paid to suppliers, with the invoices they settle." />

      <div className="grid grid--auto">
        <Stat label="Payments" value={String(rows.length)} />
        <Stat label="Received" value={money(received)} tone="accent" />
        <Stat label="Paid" value={money(paid)} />
        <Stat label="Net" value={money(received - paid)} />
      </div>

      <div className="filters">
        <Segmented
          value={kind}
          onChange={setKind}
          options={[
            { value: "all", label: "All" },
            { value: "receive", label: "Received" },
            { value: "pay", label: "Paid" },
          ]}
        />
        <SearchInput value={q} onChange={setQ} placeholder="Search number, contact or reference…" />
      </div>

      <div className="list list--cards">
        {rows.length === 0 && <Empty icon="wallet" title="No payments" />}
        {rows.slice(0, 300).map((p) => (
          <div className="list__item" key={p.id}>
            <span className={`movement-dot movement-dot--${p.kind === "receive" ? "in" : "out"}`} />
            <span className="list__main">
              <span className="list__title">
                {p.number}{" "}
                <Badge tone={p.kind === "receive" ? "green" : "blue"}>{p.kind === "receive" ? "received" : "paid"}</Badge>
                {p.reversed_at && <Badge tone="danger">reversed</Badge>}
              </span>
              <span className="list__sub">
                {day(p.date)} · {contactLabel(b, p.contact_id)}
                {p.allocations?.length ? ` · settles ${p.allocations.length} invoice${p.allocations.length > 1 ? "s" : ""}` : ""}
              </span>
            </span>
            <span className="list__end mono">{money(p.amount)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
