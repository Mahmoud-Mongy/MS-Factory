import { useMemo, useState } from "react";
import { useTable } from "../data/queries";
import { money, num, pct, plural } from "../lib/format";
import { Badge, Button, Empty, PageHead, Section, Segmented, Stat } from "../ui/primitives";
import { Progress } from "../ui/primitives";
import { downloadCsv } from "../lib/csv";
import { punchWorkedMs } from "../data/selectors";
import { useToast } from "../ui/Toast";

type Range = "7" | "30" | "90";

export function Reports() {
  const notify = useToast();
  const [range, setRange] = useState<Range>("30");
  const days = Number(range);

  const stockMoves = useTable("stock_moves", { order: { column: "created_at", ascending: false } });
  const materialMoves = useTable("material_moves", { order: { column: "created_at", ascending: false } });
  const invoices = useTable("invoices", { order: { column: "created_at", ascending: false } });
  const batches = useTable("batches", { order: { column: "start_time", ascending: false } });
  const punches = useTable("punches", { order: { column: "clock_in", ascending: false } });

  const since = Date.now() - days * 86_400_000;
  const within = (value: string) => +new Date(value) >= since;

  const produced = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of stockMoves.data ?? []) {
      if (m.reason === "production" && within(m.created_at)) map.set(m.product, (map.get(m.product) ?? 0) + Number(m.delta));
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [stockMoves.data, since]);

  const shipped = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of stockMoves.data ?? []) {
      if (m.reason === "shipment" && within(m.created_at)) map.set(m.product, (map.get(m.product) ?? 0) + Math.abs(Number(m.delta)));
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [stockMoves.data, since]);

  const used = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of materialMoves.data ?? []) {
      if (m.reason === "production" && within(m.created_at)) map.set(m.material, (map.get(m.material) ?? 0) + Math.abs(Number(m.delta)));
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [materialMoves.data, since]);

  const revenue = useMemo(() => {
    const rows = (invoices.data ?? []).filter((i) => within(i.created_at));
    const byClient = new Map<string, number>();
    for (const i of rows) byClient.set(i.client, (byClient.get(i.client) ?? 0) + Number(i.total));
    return {
      total: rows.reduce((a, i) => a + Number(i.total), 0),
      count: rows.length,
      clients: [...byClient.entries()].sort((a, b) => b[1] - a[1]),
    };
  }, [invoices.data, since]);

  const batchCount = (batches.data ?? []).filter((b) => within(b.start_time)).length;
  const hours = (punches.data ?? []).filter((p) => within(p.clock_in)).reduce((a, p) => a + punchWorkedMs(p), 0) / 3_600_000;
  const maxProduced = produced[0]?.[1] ?? 1;

  const exportReport = () => {
    downloadCsv(`report-${days}d.csv`, [
      ["Section", "Name", "Value"],
      ["Production", "Batches", batchCount],
      ...produced.map(([name, qty]) => ["Produced bins", name, qty]),
      ...shipped.map(([name, qty]) => ["Shipped bins", name, qty]),
      ...used.map(([name, qty]) => ["Material used", name, qty]),
      ["Revenue", "Invoiced", revenue.total],
      ...revenue.clients.map(([name, amount]) => ["Revenue by client", name, amount]),
      ["Labour", "Hours", Math.round(hours * 100) / 100],
    ]);
    notify("Report exported", "success");
  };

  return (
    <div className="stack stack--lg">
      <PageHead
        eyebrow="Insights"
        title="Reports"
        sub="Production, material burn, revenue and labour for the selected window."
        actions={
          <Button size="sm" variant="secondary" icon="download" onClick={exportReport}>
            CSV
          </Button>
        }
      />

      <Segmented<Range>
        value={range}
        onChange={setRange}
        options={[
          { value: "7", label: "7 days" },
          { value: "30", label: "30 days" },
          { value: "90", label: "90 days" },
        ]}
      />

      <div className="grid grid--2 md:grid--3">
        <Stat label="Bins produced" value={num(produced.reduce((a, p) => a + p[1], 0))} sub={`${batchCount} batches`} tone="accent" />
        <Stat label="Invoiced" value={money(revenue.total)} sub={plural(revenue.count, "invoice")} />
        <Stat label="Labour hours" value={num(Math.round(hours * 10) / 10)} sub="From time clock" />
      </div>

      <div className="grid lg:cols-main">
        <div className="stack">
          <Section title="Production by flavour">
            {produced.length ? (
              <div className="card stack stack--sm">
                {produced.map(([name, qty]) => (
                  <div key={name}>
                    <div className="row row--between" style={{ fontSize: 13.5 }}>
                      <span>{name}</span>
                      <strong className="num">{num(qty)} bins</strong>
                    </div>
                    <div style={{ marginTop: 4 }}>
                      <Progress value={pct(qty, maxProduced)} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="card"><Empty icon="flask" title="No batches in this window" /></div>
            )}
          </Section>

          <Section title="Material usage">
            {used.length ? (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Material</th>
                      <th style={{ textAlign: "end" }}>Used</th>
                    </tr>
                  </thead>
                  <tbody>
                    {used.map(([name, qty]) => (
                      <tr key={name}>
                        <td data-label="Material">{name}</td>
                        <td data-label="Used" style={{ textAlign: "end" }} className="num">{num(qty)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="card"><Empty icon="leaf" title="No material moves" /></div>
            )}
          </Section>
        </div>

        <div className="stack">
          <Section title="Revenue by client">
            {revenue.clients.length ? (
              <div className="list">
                {revenue.clients.map(([name, amount]) => (
                  <div key={name} className="list__item">
                    <div className="list__main">
                      <span className="list__title">{name}</span>
                      <span className="list__sub">{pct(amount, revenue.total)}% of invoiced</span>
                    </div>
                    <span className="num" style={{ fontWeight: 700 }}>{money(amount)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="card"><Empty icon="receipt" title="No invoices in this window" /></div>
            )}
          </Section>

          <Section title="Shipped">
            {shipped.length ? (
              <div className="card stack stack--sm">
                {shipped.slice(0, 8).map(([name, qty]) => (
                  <div key={name} className="kv">
                    <span className="kv__k">{name}</span>
                    <span className="kv__v num">
                      <Badge tone="blue">{num(qty)} bins</Badge>
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="card"><Empty icon="truck" title="No shipments" /></div>
            )}
          </Section>
        </div>
      </div>
    </div>
  );
}
