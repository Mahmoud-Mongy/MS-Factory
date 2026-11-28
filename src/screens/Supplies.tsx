import { useMemo, useState } from "react";
import { useAuth } from "../app/auth";
import { useMutate, useTable } from "../data/queries";
import { itemOnHand } from "../data/selectors";
import { fmtDateTime, num, round1 } from "../lib/format";
import { Badge, Button, Empty, Field, PageHead, Section, Select, Stat } from "../ui/primitives";
import { NumberField } from "../ui/NumberField";
import { useToast } from "../ui/Toast";

const SUPPLY_TYPES = ["Supply", "Packaging", "Cleaning"];

export function Supplies() {
  const { user } = useAuth();
  const notify = useToast();
  const items = useTable("items", { order: { column: "product" } });
  const moves = useTable("material_moves", { order: { column: "created_at", ascending: false } });
  const employees = useTable("employees", { order: { column: "emp_id" } });
  const insert = useMutate("material_moves");

  const supplies = useMemo(
    () => (items.data ?? []).filter((i) => i.active !== false && SUPPLY_TYPES.includes(i.item_type ?? "")),
    [items.data],
  );

  const [packs, setPacks] = useState<Record<string, string>>({});
  const [takenBy, setTakenBy] = useState("");
  const [saving, setSaving] = useState(false);

  const recent = (moves.data ?? []).filter((m) => m.reason === "to floor").slice(0, 8);

  const record = async () => {
    const entries = supplies
      .map((it) => ({ it, packs: Number.parseFloat(packs[it.id] ?? "") }))
      .filter((x) => x.packs > 0);

    if (!entries.length) {
      notify("Enter how many packs you took", "error");
      return;
    }
    if (!takenBy) {
      notify("Choose who took them", "error");
      return;
    }

    setSaving(true);
    try {
      await insert.insert(
        entries.map(({ it, packs: count }) => {
          const before = round1(itemOnHand(moves.data, it.id));
          const delta = -round1(count * (Number(it.pack_in_base) || 1));
          return {
            item_id: it.id,
            material: it.material,
            delta,
            packs: -count,
            unit: it.base_unit,
            reason: "to floor",
            employee: takenBy,
            note: `To floor by ${takenBy}: ${before} → ${round1(before + delta)} ${it.base_unit ?? ""}`,
          };
        }),
      );
      setPacks({});
      notify(`Recorded by ${takenBy}`, "success");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not record", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="stack stack--lg">
      <PageHead eyebrow="Warehouse" title="Supplies to floor" sub="Take packs out of storage and hand them to production." />

      <div className="grid grid--2 md:grid--3">
        <Stat label="Supply lines" value={supplies.length} sub="Active items" />
        <Stat label="On hand" value={num(supplies.reduce((a, i) => a + itemOnHand(moves.data, i.id), 0))} sub="Base units" />
        <Stat label="Moves today" value={(moves.data ?? []).filter((m) => m.reason === "to floor").length} sub="All time" />
      </div>

      <div className="card stack">
        <Field label="Who is taking them?">
          {employees.data?.length ? (
            <Select value={takenBy} onChange={(e) => setTakenBy(e.target.value)}>
              <option value="">Select employee…</option>
              {employees.data.map((e) => (
                <option key={e.id} value={e.name}>
                  {e.name}
                </option>
              ))}
            </Select>
          ) : (
            <Select value={takenBy} onChange={(e) => setTakenBy(e.target.value)}>
              <option value="">Select…</option>
              <option value={user?.name ?? "Staff"}>{user?.name ?? "Staff"}</option>
            </Select>
          )}
        </Field>

        {supplies.length ? (
          <div className="list">
            {supplies.map((item) => {
              const onHand = round1(itemOnHand(moves.data, item.id));
              return (
                <div key={item.id} className="list__item">
                  <div className="list__main">
                    <span className="list__title">{item.product || item.material}</span>
                    <span className="list__sub">
                      {num(onHand)} {item.base_unit ?? ""} on hand
                      {item.pack_in_base ? ` · 1 pack = ${num(item.pack_in_base)} ${item.base_unit ?? ""}` : ""}
                    </span>
                  </div>
                  <div style={{ width: 150, flex: "none" }}>
                    <NumberField
                      value={packs[item.id] ?? ""}
                      onChange={(v) => setPacks((p) => ({ ...p, [item.id]: v }))}
                      min={0}
                      suffix="packs"
                      ariaLabel={`Packs of ${item.material}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <Empty icon="box" title="No supplies tracked" text="Add items with type Supply or Packaging in the item catalog." />
        )}

        <Button variant="primary" size="lg" block icon="truck" loading={saving} onClick={() => void record()}>
          Record to floor
        </Button>
      </div>

      <Section title="Recent floor moves">
        {recent.length ? (
          <div className="list">
            {recent.map((m) => (
              <div key={m.id} className="list__item">
                <div className="list__main">
                  <span className="list__title">{m.material}</span>
                  <span className="list__sub">{fmtDateTime(m.created_at)} · {m.employee ?? "—"}</span>
                </div>
                <Badge tone="blue">
                  {num(m.delta)} {m.unit}
                </Badge>
              </div>
            ))}
          </div>
        ) : (
          <div className="card">
            <Empty icon="truck" title="No floor moves yet" />
          </div>
        )}
      </Section>
    </div>
  );
}
