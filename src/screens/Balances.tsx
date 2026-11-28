import { useMemo } from "react";
import { useRouter } from "../app/router";
import { useTable } from "../data/queries";
import { balances } from "../data/selectors";
import { money } from "../lib/format";
import { Badge, Button, Empty, PageHead, Stat } from "../ui/primitives";
import { Table } from "../ui/Table";
import { downloadCsv } from "../lib/csv";
import { useToast } from "../ui/Toast";

export function Balances() {
  const { navigate } = useRouter();
  const notify = useToast();
  const invoices = useTable("invoices");
  const payments = useTable("payments", { order: { column: "created_at", ascending: false } });

  const book = useMemo(() => balances(invoices.data ?? [], payments.data ?? []).sort((a, b) => b.owed - a.owed), [invoices.data, payments.data]);
  const total = book.reduce((a, b) => a + b.owed, 0);

  const buckets = [
    { label: "0–30 days", min: 0, max: 30 },
    { label: "31–60 days", min: 31, max: 60 },
    { label: "60+ days", min: 61, max: Number.POSITIVE_INFINITY },
  ].map((b) => ({
    ...b,
    amount: book.filter((r) => r.owed > 0 && r.oldestDays >= b.min && r.oldestDays <= b.max).reduce((a, r) => a + r.owed, 0),
  }));

  return (
    <div className="stack stack--lg">
      <PageHead
        eyebrow="Sales"
        title="Balances"
        sub="Aging of everything invoiced, minus everything paid."
        actions={
          <Button
            size="sm"
            variant="secondary"
            icon="download"
            onClick={() => {
              downloadCsv("balances.csv", [
                ["Client", "Invoiced", "Paid", "Owed", "Oldest days"],
                ...book.map((b) => [b.client, b.invoiced, b.paid, b.owed, b.oldestDays]),
              ]);
              notify("Balances exported", "success");
            }}
          >
            CSV
          </Button>
        }
      />

      <div className="grid grid--2 md:grid--3">
        <Stat label="Total owed" value={money(total)} sub={`${book.filter((b) => b.owed > 0).length} clients`} tone={total > 0 ? "warn" : "accent"} />
        {buckets.map((b) => (
          <Stat key={b.label} label={b.label} value={money(b.amount)} sub="Outstanding" />
        ))}
      </div>

      {book.length ? (
        <Table
          rows={book}
          rowKey={(b) => b.client}
          onRowClick={(b) => {
            const client = (invoices.data ?? []).find((i) => i.client === b.client);
            if (client) navigate("/clients");
          }}
          columns={[
            { key: "c", header: "Client", render: (b) => <strong>{b.client}</strong> },
            { key: "i", header: "Invoiced", align: "end", render: (b) => <span className="num">{money(b.invoiced)}</span> },
            { key: "p", header: "Paid", align: "end", render: (b) => <span className="num">{money(b.paid)}</span> },
            {
              key: "o",
              header: "Owed",
              align: "end",
              render: (b) => <span className="num" style={{ fontWeight: 700, color: b.owed > 0 ? "var(--danger-600)" : "var(--forest-600)" }}>{money(b.owed)}</span>,
            },
            {
              key: "a",
              header: "Age",
              align: "end",
              render: (b) => (b.owed > 0 ? <Badge tone={b.oldestDays > 60 ? "danger" : b.oldestDays > 30 ? "amber" : "green"}>{b.oldestDays}d</Badge> : <Badge tone="green">paid</Badge>),
            },
          ]}
        />
      ) : (
        <div className="card">
          <Empty icon="wallet" title="Nothing to reconcile" text="Issue an invoice and it will show up here." />
        </div>
      )}

      <div className="card">
        <div className="row row--between">
          <strong>Recent payments</strong>
          <span className="list__sub">{(payments.data ?? []).length} total</span>
        </div>
        {(payments.data ?? []).slice(0, 6).map((p) => (
          <div key={p.id} className="kv">
            <span className="kv__k">
              {p.client} · {p.method ?? "—"}
            </span>
            <span className="kv__v num">{money(p.amount)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
