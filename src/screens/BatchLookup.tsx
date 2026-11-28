import { useMemo, useState } from "react";
import { useRouter } from "../app/router";
import { useTable } from "../data/queries";
import { fmtDateTime, num, plural } from "../lib/format";
import { Badge, Button, Empty, Field, Input, KV, PageHead, Section } from "../ui/primitives";
import { Table } from "../ui/Table";
import { Icon } from "../ui/Icon";

export function BatchLookup() {
  const { navigate } = useRouter();
  const [code, setCode] = useState("");

  const batches = useTable("batches", { order: { column: "start_time", ascending: false } });
  const stockMoves = useTable("stock_moves", { order: { column: "created_at", ascending: false } });
  const materialMoves = useTable("material_moves", { order: { column: "created_at", ascending: false } });
  const recipes = useTable("recipes");

  const term = code.trim().toLowerCase();
  const matches = useMemo(
    () => (batches.data ?? []).filter((b) => b.batch_num.toLowerCase().includes(term)),
    [batches.data, term],
  );
  const batch = matches[0];

  const productMoves = (stockMoves.data ?? []).filter((m) => m.batch_num === batch?.batch_num);
  const rawMoves = (materialMoves.data ?? []).filter((m) => m.batch_num === batch?.batch_num);
  const recipe = (recipes.data ?? []).find((r) => r.name === batch?.recipe_name);

  return (
    <div className="stack stack--lg">
      <PageHead eyebrow="Operations" title="Batch lookup" sub="Type a batch number from a label to see exactly what went in." />

      <Field label="Batch number">
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="MS-20261128-051"
          autoCapitalize="characters"
          className="mono"
        />
      </Field>

      {!term ? (
        <div className="card">
          <Empty icon="search" title="Scan the QR or type the code" text="Batch numbers look like MS-YYYYMMDD-000." />
        </div>
      ) : !batch ? (
        <div className="card">
          <Empty icon="alert" title="No batch matches" text="Check the digits — the code prints under the QR on every label." />
        </div>
      ) : (
        <>
          <div className="card stack">
            <div className="row row--between">
              <div>
                <div className="field__label">Batch</div>
                <div className="mono" style={{ fontSize: 20, fontWeight: 700 }}>
                  {batch.batch_num}
                </div>
              </div>
              <Badge tone={batch.status === "completed" ? "green" : "amber"} dot>
                {batch.status}
              </Badge>
            </div>
            <div className="grid md:grid--2" style={{ gap: 4 }}>
              <KV k="Recipe" v={batch.recipe_name} />
              <KV k="Employee" v={batch.employee_name || "—"} />
              <KV k="Multiplier" v={`× ${batch.factor}`} />
              <KV k="Started" v={fmtDateTime(batch.start_time)} />
              <KV k="Finished" v={batch.end_time ? fmtDateTime(batch.end_time) : "—"} />
              <KV k="Product moved" v={plural(productMoves.reduce((a, m) => a + Number(m.delta), 0), "bin")} />
            </div>
            {recipe && (
              <Button size="sm" variant="secondary" icon="flask" onClick={() => navigate(`/production/${recipe.id}`)}>
                Open recipe
              </Button>
            )}
          </div>

          <Section title="Raw materials used">
            <Table
              rows={rawMoves}
              rowKey={(m) => m.id}
              empty={<div className="card list__sub">No material moves recorded for this batch.</div>}
              columns={[
                { key: "m", header: "Material", render: (m) => m.material },
                { key: "q", header: "Change", align: "end", render: (m) => <span className="num">{num(m.delta)} {m.unit}</span> },
                { key: "t", header: "When", align: "end", render: (m) => <span className="list__sub">{fmtDateTime(m.created_at)}</span> },
              ]}
            />
          </Section>

          {productMoves.length > 0 && (
            <Section title="Finished stock">
              <div className="list">
                {productMoves.map((m) => (
                  <div key={m.id} className="list__item">
                    <span className="avatar">
                      <Icon name="box" size={16} />
                    </span>
                    <div className="list__main">
                      <span className="list__title">{m.product}</span>
                      <span className="list__sub">{m.reason}</span>
                    </div>
                    <span className="num" style={{ fontWeight: 700 }}>
                      {Number(m.delta) > 0 ? "+" : ""}
                      {num(m.delta)}
                    </span>
                  </div>
                ))}
              </div>
            </Section>
          )}
        </>
      )}

      {term && matches.length > 1 && (
        <div className="list">
          {matches.slice(1, 6).map((b) => (
            <button key={b.id} type="button" className="list__item" onClick={() => setCode(b.batch_num)}>
              <span className="list__main">
                <span className="list__title mono">{b.batch_num}</span>
                <span className="list__sub">
                  {b.recipe_name} · {fmtDateTime(b.start_time)}
                </span>
              </span>
              <Icon name="chevronRight" size={16} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
