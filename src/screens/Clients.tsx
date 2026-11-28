import { useMemo, useState } from "react";
import { useRouter } from "../app/router";
import { useMutate, useTable } from "../data/queries";
import { balances } from "../data/selectors";
import { money } from "../lib/format";
import { Badge, Button, Empty, Field, Input, PageHead, SearchInput, Select, Textarea } from "../ui/primitives";
import { Sheet, useConfirm } from "../ui/Sheet";
import { useToast } from "../ui/Toast";
import { Icon } from "../ui/Icon";
import type { Client } from "../data/types";

type Draft = Partial<Client> & { name: string };

export function Clients() {
  const { navigate } = useRouter();
  const notify = useToast();
  const confirm = useConfirm();

  const clients = useTable("clients", { order: { column: "name" } });
  const invoices = useTable("invoices");
  const payments = useTable("payments");
  const orders = useTable("orders");
  const products = useTable("products", { order: { column: "name" } });
  const mutate = useMutate("clients");

  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const open = (c: Client) => {
    setDraft({ ...c });
    setPrices(Object.fromEntries(Object.entries(c.prices ?? {}).map(([k, v]) => [k, String(v)])));
  };

  const rows = useMemo(() => {
    const book = balances(invoices.data ?? [], payments.data ?? []);
    const q = query.trim().toLowerCase();
    return (clients.data ?? [])
      .filter((c) => !q || `${c.name} ${c.phone ?? ""} ${c.email ?? ""} ${c.portal_id ?? ""}`.toLowerCase().includes(q))
      .map((c) => ({
        ...c,
        owed: book.find((b) => b.client === c.name)?.owed ?? 0,
        orders: (orders.data ?? []).filter((o) => o.client === c.name && o.status === "pending").length,
      }))
      .sort((a, b) => b.owed - a.owed || a.name.localeCompare(b.name));
  }, [clients.data, invoices.data, orders.data, payments.data, query]);

  const save = async () => {
    if (!draft?.name.trim()) {
      notify("Client needs a name", "error");
      return;
    }
    setSaving(true);
    try {
      const priceMap: Record<string, number> = {};
      for (const [name, raw] of Object.entries(prices)) {
        if (raw.trim() !== "" && Number.isFinite(Number(raw))) priceMap[name] = Number(raw);
      }
      const payload: Partial<Client> = {
        name: draft.name.trim(),
        phone: draft.phone || null,
        email: draft.email || null,
        portal_id: draft.portal_id?.toUpperCase() || null,
        address: draft.address || null,
        prices: priceMap,
      };
      if (draft.id) await mutate.update(draft.id, payload);
      else await mutate.insert(payload);
      setDraft(null);
      notify("Client saved", "success");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not save", "error");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!draft?.id) return;
    if (!(await confirm({ title: "Delete client?", message: draft.name, confirmLabel: "Delete", danger: true }))) return;
    await mutate.remove(draft.id);
    setDraft(null);
    notify("Client deleted", "success");
  };

  return (
    <div className="stack stack--lg">
      <PageHead
        eyebrow="Sales"
        title="Clients"
        sub="Prices, portal access and what each account owes."
        actions={
          <Button size="sm" variant="primary" icon="plus" onClick={() => setDraft({ name: "", prices: {} })}>
            New client
          </Button>
        }
      />

      <SearchInput value={query} onChange={setQuery} placeholder="Search clients…" />

      {rows.length ? (
        <div className="list">
          {rows.map((c) => (
            <div key={c.id} className="list__item">
              <span className="avatar">{c.name.slice(0, 2).toUpperCase()}</span>
              <button
                type="button"
                className="list__main"
                style={{ background: "none", border: 0, textAlign: "start", padding: 0 }}
                onClick={() => navigate(`/clients/${c.id}`)}
              >
                <span className="list__title">{c.name}</span>
                <span className="list__sub">{[c.phone, c.portal_id ? `portal ${c.portal_id}` : null].filter(Boolean).join(" · ") || c.email || "—"}</span>
              </button>
              <div className="list__end" style={{ flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
                {c.owed > 0 ? <Badge tone="terra">{money(c.owed)}</Badge> : <Badge tone="green">settled</Badge>}
                {c.orders > 0 && <span className="list__sub">{c.orders} pending</span>}
              </div>
              <button type="button" className="iconbtn iconbtn--ghost" aria-label={`Edit ${c.name}`} onClick={() => open(c)}>
                <Icon name="edit" size={16} />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="card">
          <Empty icon="users" title="No clients yet" text="Add a client to start invoicing and giving them portal access." action={<Button size="sm" onClick={() => setDraft({ name: "" })}>New client</Button>} />
        </div>
      )}

      <Sheet
        open={!!draft}
        wide
        title={draft?.id ? "Edit client" : "New client"}
        onClose={() => setDraft(null)}
        footer={
          <>
            {draft?.id && (
              <Button variant="danger" onClick={() => void remove()}>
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
            <Field label="Name">
              <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <div className="grid grid--2">
              <Field label="Phone">
                <Input value={draft.phone ?? ""} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} />
              </Field>
              <Field label="Email">
                <Input type="email" value={draft.email ?? ""} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
              </Field>
            </div>
            <Field label="Portal ID" hint="Clients sign in with this ID instead of an email.">
              <Input
                value={draft.portal_id ?? ""}
                onChange={(e) => setDraft({ ...draft, portal_id: e.target.value.toUpperCase() })}
                placeholder="TERRONI"
              />
            </Field>
            <Field label="Address">
              <Textarea value={draft.address ?? ""} onChange={(e) => setDraft({ ...draft, address: e.target.value })} />
            </Field>
            <hr className="divider" />
            <div className="field__label">Custom prices per bin</div>
            <p className="field__hint">Leave blank to use the category default.</p>
            <div className="stack stack--sm">
              {(products.data ?? []).map((p) => (
                <div key={p.id} className="row row--nowrap">
                  <span className="list__title" style={{ flex: 1, fontSize: 14 }}>
                    {p.name}
                  </span>
                  <Input
                    style={{ width: 110 }}
                    type="number"
                    inputMode="decimal"
                    placeholder="—"
                    value={prices[p.name] ?? ""}
                    onChange={(e) => setPrices((prev) => ({ ...prev, [p.name]: e.target.value }))}
                  />
                </div>
              ))}
            </div>
          </>
        )}
      </Sheet>
    </div>
  );
}

export function ClientSelect({
  value,
  onChange,
  clients,
}: {
  value: string;
  onChange: (v: string) => void;
  clients: Client[];
}) {
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Select client…</option>
      {clients.map((c) => (
        <option key={c.id} value={c.name}>
          {c.name}
        </option>
      ))}
    </Select>
  );
}
