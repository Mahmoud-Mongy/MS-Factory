import { useMemo, useState } from "react";
import { useRouter } from "../app/router";
import { useAuth } from "../app/auth";
import { useMutate, useTable } from "../data/queries";
import { stockByProduct } from "../data/selectors";
import { dayKey, num } from "../lib/format";
import { Banner, Button, Empty, Field, Input, PageHead, SearchInput, Select, Stat, Textarea } from "../ui/primitives";
import { Sheet } from "../ui/Sheet";
import { useToast } from "../ui/Toast";
import { Icon } from "../ui/Icon";

interface Draft {
  product: string;
  delta: string;
  reason: string;
  note: string;
}

export function Inventory() {
  const { navigate } = useRouter();
  const { isAdmin } = useAuth();
  const notify = useToast();
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const stockMoves = useTable("stock_moves", { order: { column: "created_at", ascending: false } });
  const insert = useMutate("stock_moves");
  const products = useTable("products", { order: { column: "name" } });
  const recipes = useTable("recipes", { order: { column: "name" } });

  const stock = useMemo(() => stockByProduct(stockMoves.data), [stockMoves.data]);

  const sellable = useMemo(() => {
    const names = new Set<string>([
      ...(products.data ?? []).filter((p) => p.active !== false).map((p) => p.name),
      ...(recipes.data ?? []).filter((r) => r.category !== "Base" || !/milk base/i.test(r.name)).map((r) => r.name),
    ]);
    return [...names];
  }, [products.data, recipes.data]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sellable
      .filter((name) => !q || name.toLowerCase().includes(q))
      .map((name) => ({ name, qty: stock.get(name) ?? 0 }))
      .sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name));
  }, [query, sellable, stock]);

  const total = rows.reduce((a, r) => a + r.qty, 0);
  const shippedToday = (stockMoves.data ?? [])
    .filter((m) => m.reason === "shipment" && dayKey(m.created_at) === dayKey(Date.now()))
    .reduce((a, m) => a + Math.abs(Number(m.delta)), 0);
  const producedToday = (stockMoves.data ?? [])
    .filter((m) => m.reason === "production" && dayKey(m.created_at) === dayKey(Date.now()))
    .reduce((a, m) => a + Number(m.delta), 0);

  const save = async () => {
    if (!draft) return;
    const delta = Number.parseFloat(draft.delta);
    if (!delta) {
      notify("Enter a quantity", "error");
      return;
    }
    setSaving(true);
    try {
      await insert.insert({
        product: draft.product,
        delta,
        reason: draft.reason,
        note: draft.note || null,
      });
      setDraft(null);
      notify("Stock adjusted", "success");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not adjust stock", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="stack stack--lg">
      <PageHead
        eyebrow="Operations"
        title="Finished stock"
        sub="Bins on hand, updated by production and shipments."
        actions={
          <Button variant="secondary" size="sm" icon="clock" onClick={() => navigate("/inventory/history")}>
            Movements
          </Button>
        }
      />

      <div className="grid grid--2 md:grid--3">
        <Stat label="Bins on hand" value={num(total)} sub="All products" tone="accent" />
        <Stat label="Produced today" value={num(producedToday)} sub="From batches" />
        <Stat label="Shipped today" value={num(shippedToday)} sub="To clients" />
      </div>

      <div className="row">
        <div style={{ flex: 1, minWidth: 200 }}>
          <SearchInput value={query} onChange={setQuery} placeholder="Find a product…" />
        </div>
        <Button variant="ghost" size="sm" icon="search" onClick={() => navigate("/inventory/lookup")}>
          Batch lookup
        </Button>
      </div>

      {rows.length ? (
        <div className="list">
          {rows.map((row) => {
            const empty = row.qty <= 0;
            return (
              <div key={row.name} className="list__item">
                <span className={`avatar${empty ? "" : row.qty < 5 ? " avatar--terra" : " avatar--blue"}`}>
                  <Icon name="box" size={17} />
                </span>
                <div className="list__main">
                  <span className="list__title">{row.name}</span>
                  <span className="list__sub">{empty ? "Out of stock" : `${num(row.qty)} × 5 L bins`}</span>
                </div>
                <div className="list__end">
                  <span className="num" style={{ fontSize: 18, fontWeight: 700, minWidth: 34, textAlign: "end" }}>
                    {num(row.qty)}
                  </span>
                  <Button
                    size="sm"
                    variant="quiet"
                    onClick={() => setDraft({ product: row.name, delta: "-1", reason: "waste", note: "" })}
                  >
                    Adjust
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card">
          <Empty icon="box" title="No products yet" text="Products appear from your recipes once a batch is packed." />
        </div>
      )}

      {isAdmin && (
        <Banner tone="info">
          Shipments are recorded through invoices so stock and balances always agree.{" "}
          <button type="button" className="lnk" style={{ background: "none", border: 0, color: "var(--forest-700)", fontWeight: 700 }} onClick={() => navigate("/invoices/new")}>
            New invoice →
          </button>
        </Banner>
      )}

      <Sheet
        open={!!draft}
        title="Adjust stock"
        onClose={() => setDraft(null)}
        footer={
          <>
            <Button variant="secondary" block onClick={() => setDraft(null)}>
              Cancel
            </Button>
            <Button variant="primary" block loading={saving} onClick={() => void save()}>
              Save movement
            </Button>
          </>
        }
      >
        {draft && (
          <>
            <Field label="Product">
              <Select value={draft.product} onChange={(e) => setDraft({ ...draft, product: e.target.value })}>
                {rows.map((r) => (
                  <option key={r.name} value={r.name}>
                    {r.name} · {num(r.qty)} on hand
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Change" hint="Use a negative number to remove bins.">
              <Input
                className="input--num"
                type="number"
                inputMode="decimal"
                value={draft.delta}
                onChange={(e) => setDraft({ ...draft, delta: e.target.value })}
              />
            </Field>
            <Field label="Reason">
              <Select value={draft.reason} onChange={(e) => setDraft({ ...draft, reason: e.target.value })}>
                <option value="waste">Waste / spoilage</option>
                <option value="sample">Sample</option>
                <option value="recount">Recount</option>
                <option value="other">Other</option>
              </Select>
            </Field>
            <Field label="Note">
              <Textarea value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder="Optional" />
            </Field>
          </>
        )}
      </Sheet>
    </div>
  );
}
