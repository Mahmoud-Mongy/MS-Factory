import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../app/auth";
import { useMutate, useTable } from "../data/queries";
import { materialOnHand } from "../data/selectors";
import { fmtDateTime, num } from "../lib/format";
import { Badge, Button, Field, Input, PageHead, Section, Select, Stat, Textarea, Empty } from "../ui/primitives";
import { useToast } from "../ui/Toast";
import { NumberField } from "../ui/NumberField";

export function Receiving({ search }: { search: URLSearchParams }) {
  const { user } = useAuth();
  const notify = useToast();

  const materials = useTable("materials", { order: { column: "name" } });
  const items = useTable("items", { order: { column: "material" } });
  const moves = useTable("material_moves", { order: { column: "created_at", ascending: false } });
  const insert = useMutate("material_moves");

  const [material, setMaterial] = useState(search.get("material") ?? "");
  const [itemId, setItemId] = useState("");
  const [packs, setPacks] = useState("1");
  const [manual, setManual] = useState("");
  const [supplier, setSupplier] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!material && materials.data?.length) setMaterial(materials.data[0].name);
  }, [material, materials.data]);

  const materialRow = (materials.data ?? []).find((m) => m.name === material);
  const itemOptions = useMemo(
    () => (items.data ?? []).filter((i) => i.material === material && i.active !== false),
    [items.data, material],
  );
  const item = itemOptions.find((i) => i.id === itemId) ?? itemOptions.find((i) => i.is_primary) ?? itemOptions[0];
  const packInBase = Number(item?.pack_in_base) || 0;
  const amount = manual ? Number.parseFloat(manual) || 0 : (Number.parseFloat(packs) || 0) * packInBase;
  const unit = materialRow?.unit ?? item?.base_unit ?? "";

  const onHand = materialOnHand(moves.data).get(material) ?? 0;

  useEffect(() => {
    if (item && !supplier && item.supplier) setSupplier(item.supplier);
  }, [item, supplier]);

  const save = async () => {
    if (!material || amount <= 0) {
      notify("Pick a material and enter how much arrived", "error");
      return;
    }
    setSaving(true);
    try {
      await insert.insert({
        material,
        delta: Math.round(amount * 1000) / 1000,
        unit: unit || null,
        reason: "receiving",
        supplier: supplier || item?.supplier || null,
        note: note || null,
        employee: user?.email ?? null,
        item_id: item?.id ?? null,
        packs: manual ? null : Number.parseFloat(packs) || null,
      });
      notify(`${num(amount)} ${unit} of ${material} received`, "success");
      setPacks("1");
      setManual("");
      setNote("");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not save", "error");
    } finally {
      setSaving(false);
    }
  };

  const recent = (moves.data ?? []).filter((m) => m.reason === "receiving").slice(0, 8);

  return (
    <div className="stack stack--lg">
      <PageHead eyebrow="Operations" title="Receiving" sub="Log a delivery once — stock and the item ledger update together." />

      <div className="grid lg:cols-main">
        <div className="card card--pad-lg stack">
          <Field label="Material">
            <Select
              value={material}
              onChange={(e) => {
                setMaterial(e.target.value);
                setItemId("");
                setSupplier("");
              }}
            >
              {(materials.data ?? []).map((m) => (
                <option key={m.id} value={m.name}>
                  {m.name} · {num(onHand)} {m.unit} on hand
                </option>
              ))}
            </Select>
          </Field>

          {itemOptions.length > 0 && (
            <Field label="Item / pack" hint={packInBase ? `1 pack = ${num(packInBase)} ${unit}` : undefined}>
              <Select
                value={item?.id ?? ""}
                onChange={(e) => {
                  setItemId(e.target.value);
                  const next = itemOptions.find((i) => i.id === e.target.value);
                  setSupplier(next?.supplier ?? "");
                }}
              >
                {itemOptions.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.product || i.material}
                    {i.supplier ? ` — ${i.supplier}` : ""}
                    {i.pack_in_base ? ` (${num(i.pack_in_base)} ${i.base_unit ?? unit})` : ""}
                  </option>
                ))}
              </Select>
            </Field>
          )}

          <div className="grid grid--2">
            <Field label="Packs received" hint={packInBase ? `${num((Number.parseFloat(packs) || 0) * packInBase)} ${unit} total` : undefined}>
              <NumberField value={packs} onChange={setPacks} min={0} step={1} suffix="packs" />
            </Field>
            <Field label="Or enter quantity" hint="Overrides packs">
              <Input
                type="number"
                inputMode="decimal"
                placeholder="0"
                value={manual}
                onChange={(e) => setManual(e.target.value)}
              />
            </Field>
          </div>

          <div className="row" style={{ gap: 10 }}>
            <Stat label="Arriving" value={`${num(amount)} ${unit}`} tone="accent" />
            <Stat label="After" value={`${num(onHand + amount)} ${unit}`} />
          </div>

          <Field label="Supplier">
            <Input value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="e.g. Dairyland" />
          </Field>
          <Field label="Note / PO">
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="PO number, lot, condition…" />
          </Field>

          <Button variant="primary" size="lg" block icon="truck" loading={saving} onClick={() => void save()}>
            Record delivery
          </Button>
        </div>

        <Section title="Recent deliveries">
          {recent.length ? (
            <div className="list">
              {recent.map((m) => (
                <div key={m.id} className="list__item">
                  <div className="list__main">
                    <span className="list__title">{m.material}</span>
                    <span className="list__sub">
                      {fmtDateTime(m.created_at)}
                      {m.supplier ? ` · ${m.supplier}` : ""}
                      {m.note ? ` · ${m.note}` : ""}
                    </span>
                  </div>
                  <Badge tone="green">
                    +{num(m.delta)} {m.unit}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <div className="card">
              <Empty icon="truck" title="Nothing received yet" text="Deliveries you log will show here and in the material log." />
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}
