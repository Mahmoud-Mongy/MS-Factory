import { useMemo } from "react";
import { useTable } from "../data/queries";
import { reorderRows } from "../data/selectors";
import { money, num } from "../lib/format";
import { Badge, Button, Empty, PageHead, Stat } from "../ui/primitives";
import { Table } from "../ui/Table";
import { downloadCsv } from "../lib/csv";
import { useToast } from "../ui/Toast";

export function Reorder() {
  const notify = useToast();
  const materials = useTable("materials", { order: { column: "name" } });
  const moves = useTable("material_moves");
  const items = useTable("items");
  const stockMoves = useTable("stock_moves");

  const rows = useMemo(
    () => reorderRows(materials.data ?? [], moves.data ?? [], items.data ?? []),
    [materials.data, moves.data, items.data],
  );

  const upcoming = useMemo(() => {
    const byProduct = (stockMoves.data ?? [])
      .filter((m) => m.reason === "production")
      .reduce<Record<string, number>>((acc, m) => {
        acc[m.product] = (acc[m.product] ?? 0) + Number(m.delta);
        return acc;
      }, {});
    return byProduct;
  }, [stockMoves.data]);

  const total = rows.reduce((a, r) => a + (r.cost ?? 0), 0);

  const exportCsv = () => {
    downloadCsv("reorder-sheet.csv", [
      ["Material", "On hand", "Unit", "Par", "Target", "To order", "Supplier", "Item", "Pack price", "Est. cost"],
      ...rows.map((r) => [r.material.name, r.onHand, r.material.unit, r.material.threshold, r.target, r.toOrder, r.supplier, r.product, r.price, r.cost]),
    ]);
    notify("Reorder sheet exported", "success");
  };

  return (
    <div className="stack stack--lg">
      <PageHead
        eyebrow="Operations"
        title="Reorder sheet"
        sub="Par levels doubled, minus what is on the shelf. Print it, or send it to the supplier."
        actions={
          <div className="row">
            <Button size="sm" variant="secondary" icon="download" onClick={exportCsv}>
              CSV
            </Button>
            <Button size="sm" variant="secondary" icon="print" onClick={() => window.print()}>
              Print
            </Button>
          </div>
        }
      />

      <div className="grid grid--2 md:grid--3">
        <Stat label="Lines to order" value={rows.length} sub={`of ${materials.data?.length ?? 0} materials`} tone={rows.length ? "warn" : undefined} />
        <Stat label="Estimated cost" value={money(total)} sub="Primary item prices" />
        <Stat label="Products tracked" value={Object.keys(upcoming).length} sub="Produced all time" />
      </div>

      {rows.length ? (
        <Table
          rows={rows}
          rowKey={(r) => r.material.id}
          columns={[
            { key: "m", header: "Material", render: (r) => <strong>{r.material.name}</strong> },
            { key: "h", header: "On hand", align: "end", render: (r) => <span className="num">{num(r.onHand)} {r.material.unit}</span> },
            { key: "p", header: "Par", align: "end", render: (r) => <span className="num">{num(r.material.threshold)}</span> },
            { key: "o", header: "To order", align: "end", render: (r) => <Badge tone="amber">{num(r.toOrder)} {r.material.unit}</Badge> },
            { key: "s", header: "Supplier", render: (r) => r.supplier },
            { key: "c", header: "Est. cost", align: "end", render: (r) => <span className="num">{r.cost != null ? money(r.cost) : "—"}</span> },
          ]}
        />
      ) : (
        <div className="card">
          <Empty icon="check" title="Everything is above par" text="Nothing to order right now. Par levels live on each material." />
        </div>
      )}

      {rows.length > 0 && (
        <p className="field__hint">
          Target is 2 × par. Prices come from the primary item in the item catalog; lines without an item show no cost.
        </p>
      )}
    </div>
  );
}
