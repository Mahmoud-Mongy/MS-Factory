import { useMemo, useState } from "react";
import { useRouter } from "../app/router";
import { useMutate, useTable } from "../data/queries";
import { materialOnHand } from "../data/selectors";
import { fmtDateTime, num, pct, relDay } from "../lib/format";
import { Badge, Banner, Button, Empty, Field, Input, PageHead, Progress, SearchInput, Select, Stat, Textarea } from "../ui/primitives";
import { Sheet } from "../ui/Sheet";
import { useToast } from "../ui/Toast";
import { Icon } from "../ui/Icon";
import { downloadCsv } from "../lib/csv";

interface AdjustDraft {
  material: string;
  delta: string;
  reason: string;
  note: string;
}

export function Materials() {
  const { navigate } = useRouter();
  const notify = useToast();
  const [query, setQuery] = useState("");
  const [detail, setDetail] = useState<string | null>(null);
  const [draft, setDraft] = useState<AdjustDraft | null>(null);
  const [saving, setSaving] = useState(false);

  const materials = useTable("materials", { order: { column: "name" } });
  const moves = useTable("material_moves", { order: { column: "created_at", ascending: false } });
  const insert = useMutate("material_moves");

  const onHand = useMemo(() => materialOnHand(moves.data), [moves.data]);
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (materials.data ?? [])
      .filter((m) => !q || m.name.toLowerCase().includes(q))
      .map((m) => {
        const have = onHand.get(m.name) ?? 0;
        const last = (moves.data ?? []).find((mv) => mv.material === m.name);
        return { ...m, have, last };
      })
      .sort((a, b) => a.have / (a.threshold || 1) - b.have / (b.threshold || 1));
  }, [materials.data, moves.data, onHand, query]);

  const lowCount = rows.filter((r) => r.threshold > 0 && r.have <= r.threshold).length;

  const save = async () => {
    if (!draft) return;
    const delta = Number.parseFloat(draft.delta);
    if (!delta) {
      notify("Enter an amount", "error");
      return;
    }
    setSaving(true);
    try {
      const material = (materials.data ?? []).find((m) => m.name === draft.material);
      await insert.insert({
        material: draft.material,
        delta,
        unit: material?.unit ?? null,
        reason: draft.reason,
        note: draft.note || null,
      });
      setDraft(null);
      notify("Material movement saved", "success");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not save", "error");
    } finally {
      setSaving(false);
    }
  };

  const selected = detail ? rows.find((r) => r.name === detail) : null;
  const selectedMoves = (moves.data ?? []).filter((m) => m.material === detail).slice(0, 8);

  return (
    <div className="stack stack--lg">
      <PageHead
        eyebrow="Operations"
        title="Raw materials"
        sub="Live levels for everything the recipes weigh."
        actions={
          <div className="row">
            <Button size="sm" variant="secondary" icon="truck" onClick={() => navigate("/materials/receiving")}>
              Receive
            </Button>
            <Button size="sm" variant="secondary" icon="file" onClick={() => navigate("/materials/reorder")}>
              Reorder
            </Button>
          </div>
        }
      />

      <div className="grid grid--2 md:grid--3">
        <Stat label="Below par" value={lowCount} sub={`${rows.length} tracked materials`} tone={lowCount ? "warn" : undefined} />
        <Stat label="Movements" value={num(moves.data?.length ?? 0)} sub="All time" />
        <Stat
          label="Last receipt"
          value={relDay((moves.data ?? []).find((m) => m.delta > 0)?.created_at ?? Date.now())}
          sub={(moves.data ?? []).find((m) => m.delta > 0)?.material ?? "—"}
        />
      </div>

      {lowCount > 0 && (
        <Banner tone="danger">
          {lowCount} material{lowCount > 1 ? "s" : ""} at or below par — order before the next batch.
          <div style={{ marginTop: 8 }}>
            <Button size="sm" variant="warn" onClick={() => navigate("/materials/reorder")}>
              Build the reorder sheet
            </Button>
          </div>
        </Banner>
      )}

      <div className="row">
        <div style={{ flex: 1, minWidth: 200 }}>
          <SearchInput value={query} onChange={setQuery} placeholder="Find a material…" />
        </div>
        <Button size="sm" variant="ghost" icon="grid" onClick={() => navigate("/materials/items")}>
          Items
        </Button>
        <Button size="sm" variant="ghost" icon="clock" onClick={() => navigate("/materials/log")}>
          Log
        </Button>
      </div>

      {rows.length ? (
        <div className="list">
          {rows.map((m) => {
            const ratio = m.threshold > 0 ? pct(m.have, m.threshold) : 100;
            const low = m.threshold > 0 && m.have <= m.threshold;
            return (
              <button key={m.id} type="button" className="list__item" onClick={() => setDetail(m.name)}>
                <span className={`avatar${low ? " avatar--terra" : ""}`}>
                  <Icon name="leaf" size={17} />
                </span>
                <div className="list__main">
                  <span className="list__title">{m.name}</span>
                  <span className="list__sub">
                    par {num(m.threshold)} {m.unit}
                    {m.last ? ` · last ${relDay(m.last.created_at)}` : " · no movements"}
                  </span>
                  <div style={{ marginTop: 4 }}>
                    <Progress value={Math.min(100, ratio)} />
                  </div>
                </div>
                <div className="list__end" style={{ flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
                  <span className="num" style={{ fontWeight: 700, color: low ? "var(--danger-600)" : undefined }}>
                    {num(m.have)} {m.unit}
                  </span>
                  {low ? <Badge tone="terra">low</Badge> : <span className="list__sub">{ratio}% of par</span>}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="card">
          <Empty icon="leaf" title="No materials yet" text="Materials are created when you receive stock or add them in the item catalog." />
        </div>
      )}

      <Sheet
        open={!!selected}
        title={selected?.name}
        onClose={() => setDetail(null)}
        footer={
          <>
            <Button
              variant="secondary"
              block
              icon="truck"
              onClick={() => {
                setDetail(null);
                navigate(`/materials/receiving?material=${encodeURIComponent(selected?.name ?? "")}`);
              }}
            >
              Receive
            </Button>
            <Button
              variant="primary"
              block
              icon="edit"
              onClick={() => {
                setDraft({ material: selected?.name ?? "", delta: "", reason: "recount", note: "" });
                setDetail(null);
              }}
            >
              Adjust
            </Button>
          </>
        }
      >
        {selected && (
          <>
            <div className="grid grid--2">
              <Stat label="On hand" value={`${num(selected.have)} ${selected.unit}`} tone={selected.have <= selected.threshold ? "warn" : undefined} />
              <Stat label="Par level" value={`${num(selected.threshold)} ${selected.unit}`} />
            </div>
            <div className="section-head" style={{ margin: "4px 0 0" }}>
              <h2>Recent movements</h2>
            </div>
            {selectedMoves.length ? (
              <div className="list">
                {selectedMoves.map((m) => (
                  <div key={m.id} className="list__item">
                    <div className="list__main">
                      <span className="list__title" style={{ textTransform: "capitalize" }}>
                        {m.reason}
                      </span>
                      <span className="list__sub">
                        {fmtDateTime(m.created_at)}
                        {m.supplier ? ` · ${m.supplier}` : ""}
                        {m.note ? ` · ${m.note}` : ""}
                      </span>
                    </div>
                    <span className="num" style={{ fontWeight: 700 }}>
                      {Number(m.delta) > 0 ? "+" : ""}
                      {num(m.delta)} {m.unit}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="list__sub">No movements recorded.</p>
            )}
            <Button
              size="sm"
              variant="ghost"
              icon="download"
              onClick={() =>
                downloadCsv(`${selected.name}-movements.csv`, [
                  ["Date", "Reason", "Change", "Unit", "Supplier", "Note", "Employee"],
                  ...selectedMoves.map((m) => [m.created_at, m.reason, m.delta, m.unit, m.supplier, m.note, m.employee]),
                ])
              }
            >
              Export movements
            </Button>
          </>
        )}
      </Sheet>

      <Sheet
        open={!!draft}
        title="Adjust material"
        onClose={() => setDraft(null)}
        footer={
          <>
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
            <Field label="Material">
              <Select value={draft.material} onChange={(e) => setDraft({ ...draft, material: e.target.value })}>
                {rows.map((m) => (
                  <option key={m.id} value={m.name}>
                    {m.name} · {num(m.have)} {m.unit}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Change" hint="Negative to remove, positive to add.">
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
                <option value="recount">Recount</option>
                <option value="waste">Waste / spill</option>
                <option value="receiving">Receiving</option>
                <option value="transfer">Transfer</option>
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
