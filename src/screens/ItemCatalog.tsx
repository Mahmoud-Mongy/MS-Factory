import { useMemo, useState } from "react";
import { useMutate, useTable } from "../data/queries";
import { materialOnHand } from "../data/selectors";
import { money, num } from "../lib/format";
import { Badge, Button, Empty, Field, Input, PageHead, SearchInput, Section, Select, Textarea } from "../ui/primitives";
import { Sheet, useConfirm } from "../ui/Sheet";
import { useToast } from "../ui/Toast";
import type { Item } from "../data/types";

type Draft = Partial<Item> & { material: string };

const blank = (material: string): Draft => ({
  material,
  supplier: "",
  brand: "",
  product: "",
  pack_qty: 1,
  pack_unit: "",
  base_unit: "",
  pack_in_base: 1,
  price: null,
  par_packs: 0,
  item_type: "Ingredient",
  notes: "",
  is_primary: false,
  active: true,
});

export function ItemCatalog() {
  const notify = useToast();
  const confirm = useConfirm();
  const materials = useTable("materials", { order: { column: "name" } });
  const items = useTable("items", { order: { column: "material" } });
  const moves = useTable("material_moves");
  const mutate = useMutate("items");

  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const onHand = useMemo(() => materialOnHand(moves.data), [moves.data]);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (items.data ?? []).filter(
      (i) => !q || `${i.material} ${i.supplier ?? ""} ${i.product ?? ""} ${i.brand ?? ""}`.toLowerCase().includes(q),
    );
    const map = new Map<string, Item[]>();
    for (const item of list) map.set(item.material, [...(map.get(item.material) ?? []), item]);
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [items.data, query]);

  const save = async () => {
    if (!draft) return;
    if (!draft.material.trim()) {
      notify("Choose a material", "error");
      return;
    }
    setSaving(true);
    try {
      const payload: Partial<Item> = {
        material: draft.material.trim(),
        supplier: draft.supplier || null,
        brand: draft.brand || null,
        product: draft.product || null,
        pack_qty: draft.pack_qty != null ? Number(draft.pack_qty) : null,
        pack_unit: draft.pack_unit || null,
        base_unit: draft.base_unit || null,
        pack_in_base: draft.pack_in_base != null ? Number(draft.pack_in_base) : 1,
        price: draft.price != null && String(draft.price) !== "" ? Number(draft.price) : null,
        par_packs: draft.par_packs != null ? Number(draft.par_packs) : 0,
        item_type: draft.item_type || "Ingredient",
        notes: draft.notes || null,
        is_primary: !!draft.is_primary,
        active: draft.active !== false,
      };
      if (draft.id) await mutate.update(draft.id, payload);
      else await mutate.insert(payload);
      setDraft(null);
      notify("Item saved", "success");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not save", "error");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (item: Item) => {
    if (await confirm({ title: "Delete this item?", message: item.product ?? item.material, confirmLabel: "Delete", danger: true })) {
      try {
        await mutate.remove(item.id);
        notify("Item deleted", "success");
      } catch (e) {
        notify(e instanceof Error ? e.message : "Could not delete", "error");
      }
    }
  };

  return (
    <div className="stack stack--lg">
      <PageHead
        eyebrow="Operations"
        title="Item catalog"
        sub="Packs and suppliers behind each material. Receiving uses the primary item."
        actions={
          <Button
            variant="primary"
            size="sm"
            icon="plus"
            onClick={() => setDraft(blank(materials.data?.[0]?.name ?? ""))}
          >
            New item
          </Button>
        }
      />

      <SearchInput value={query} onChange={setQuery} placeholder="Search items, suppliers or brands…" />

      {!groups.length ? (
        <div className="card">
          <Empty icon="grid" title="No items yet" text="Add the packs you buy so receiving can convert packs into stock." />
        </div>
      ) : (
        groups.map(([material, list]) => (
          <Section key={material} title={material} action={<span className="list__sub">{num(onHand.get(material) ?? 0)} on hand</span>}>
            <div className="list">
              {list.map((item) => (
                <button key={item.id} type="button" className="list__item" onClick={() => setDraft({ ...item })}>
                  <span className={`avatar${item.is_primary ? " avatar--green" : ""}`}>
                    <span style={{ fontSize: 11, fontWeight: 800 }}>{item.is_primary ? "1°" : "·"}</span>
                  </span>
                  <div className="list__main">
                    <span className="list__title">{item.product || item.material}</span>
                    <span className="list__sub">
                      {[item.supplier, item.brand, item.pack_in_base ? `${num(item.pack_in_base)} ${item.base_unit ?? ""} per pack` : null]
                        .filter(Boolean)
                        .join(" · ") || "No pack details"}
                    </span>
                  </div>
                  <div className="list__end" style={{ flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
                    <span className="num" style={{ fontWeight: 700 }}>{item.price != null ? money(item.price) : "—"}</span>
                    {item.active === false ? <Badge>inactive</Badge> : item.is_primary ? <Badge tone="green">primary</Badge> : null}
                  </div>
                </button>
              ))}
            </div>
          </Section>
        ))
      )}

      <Sheet
        open={!!draft}
        title={draft?.id ? "Edit item" : "New item"}
        wide
        onClose={() => setDraft(null)}
        footer={
          <>
            {draft?.id && (
              <Button
                variant="danger"
                onClick={() => {
                  const item = items.data?.find((i) => i.id === draft.id);
                  if (item) void remove(item);
                  setDraft(null);
                }}
              >
                Delete
              </Button>
            )}
            <Button variant="secondary" block onClick={() => setDraft(null)}>
              Cancel
            </Button>
            <Button variant="primary" block loading={saving} onClick={() => void save()}>
              Save
            </Button>
          </>
        }
      >
        {draft && (
          <>
            <Field label="Material" hint="Stock is tracked against this name.">
              <Input
                list="materials-list"
                value={draft.material}
                onChange={(e) => setDraft({ ...draft, material: e.target.value })}
              />
              <datalist id="materials-list">
                {(materials.data ?? []).map((m) => (
                  <option key={m.id} value={m.name} />
                ))}
              </datalist>
            </Field>
            <div className="grid grid--2">
              <Field label="Supplier">
                <Input value={draft.supplier ?? ""} onChange={(e) => setDraft({ ...draft, supplier: e.target.value })} />
              </Field>
              <Field label="Brand">
                <Input value={draft.brand ?? ""} onChange={(e) => setDraft({ ...draft, brand: e.target.value })} />
              </Field>
            </div>
            <Field label="Product name">
              <Input value={draft.product ?? ""} onChange={(e) => setDraft({ ...draft, product: e.target.value })} />
            </Field>
            <div className="grid grid--2 md:grid--3">
              <Field label="Pack size">
                <Input
                  type="number"
                  value={draft.pack_qty ?? ""}
                  onChange={(e) => setDraft({ ...draft, pack_qty: Number(e.target.value) })}
                />
              </Field>
              <Field label="Pack unit">
                <Input value={draft.pack_unit ?? ""} onChange={(e) => setDraft({ ...draft, pack_unit: e.target.value })} placeholder="L" />
              </Field>
              <Field label="Base unit">
                <Input value={draft.base_unit ?? ""} onChange={(e) => setDraft({ ...draft, base_unit: e.target.value })} placeholder="L" />
              </Field>
            </div>
            <div className="grid grid--2 md:grid--3">
              <Field label="Base per pack">
                <Input
                  type="number"
                  value={draft.pack_in_base ?? ""}
                  onChange={(e) => setDraft({ ...draft, pack_in_base: Number(e.target.value) })}
                />
              </Field>
              <Field label="Pack price">
                <Input
                  type="number"
                  value={draft.price ?? ""}
                  onChange={(e) => setDraft({ ...draft, price: e.target.value === "" ? null : Number(e.target.value) })}
                />
              </Field>
              <Field label="Par packs">
                <Input
                  type="number"
                  value={draft.par_packs ?? ""}
                  onChange={(e) => setDraft({ ...draft, par_packs: Number(e.target.value) })}
                />
              </Field>
            </div>
            <div className="grid grid--2">
              <Field label="Type">
                <Select value={draft.item_type ?? "Ingredient"} onChange={(e) => setDraft({ ...draft, item_type: e.target.value })}>
                  <option>Ingredient</option>
                  <option>Packaging</option>
                  <option>Cleaning</option>
                  <option>Other</option>
                </Select>
              </Field>
              <Field label="Notes">
                <Textarea value={draft.notes ?? ""} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
              </Field>
            </div>
            <label className="checkbox">
              <input type="checkbox" checked={!!draft.is_primary} onChange={(e) => setDraft({ ...draft, is_primary: e.target.checked })} />
              Primary item (used first when receiving and costing)
            </label>
            <label className="checkbox">
              <input type="checkbox" checked={draft.active !== false} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} />
              Active
            </label>
          </>
        )}
      </Sheet>
    </div>
  );
}
