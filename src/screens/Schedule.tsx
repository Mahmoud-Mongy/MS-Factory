import { useMemo, useState } from "react";
import { useMutate, useTable } from "../data/queries";
import { dayKey } from "../lib/format";
import { Button, Field, Input, PageHead, Select } from "../ui/primitives";
import { Sheet, useConfirm } from "../ui/Sheet";
import { NumberField } from "../ui/NumberField";
import { useToast } from "../ui/Toast";
import { Icon } from "../ui/Icon";

const startOfWeek = (offset: number): Date => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offset * 7);
  return d;
};

const addDays = (d: Date, n: number): Date => {
  const next = new Date(d);
  next.setDate(next.getDate() + n);
  return next;
};

export function Schedule() {
  const notify = useToast();
  const confirm = useConfirm();
  const [week, setWeek] = useState(0);
  const [draft, setDraft] = useState<{ id?: string; day: string; recipe_name: string; qty: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const schedule = useTable("schedule");
  const recipes = useTable("recipes", { order: { column: "name" } });
  const mutate = useMutate("schedule");

  const monday = startOfWeek(week);
  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(monday, i)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [week],
  );

  const byDay = useMemo(() => {
    const map = new Map<string, typeof schedule.data>();
    for (const row of schedule.data ?? []) map.set(row.day, [...(map.get(row.day) ?? []), row]);
    return map;
  }, [schedule.data]);

  const totalWeek = (schedule.data ?? [])
    .filter((r) => r.day >= dayKey(monday) && r.day <= dayKey(addDays(monday, 6)))
    .reduce((a, r) => a + Number(r.qty), 0);

  const save = async () => {
    if (!draft) return;
    const qty = Math.max(0, Number.parseFloat(draft.qty) || 0);
    if (!draft.recipe_name) {
      notify("Pick a recipe", "error");
      return;
    }
    setSaving(true);
    try {
      if (draft.id) await mutate.update(draft.id, { qty, recipe_name: draft.recipe_name, day: draft.day });
      else await mutate.insert({ day: draft.day, recipe_name: draft.recipe_name, qty });
      setDraft(null);
      notify("Schedule saved", "success");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not save", "error");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string, name: string) => {
    if (await confirm({ title: "Remove from schedule?", message: name, confirmLabel: "Remove", danger: true })) {
      await mutate.remove(id);
    }
  };

  return (
    <div className="stack stack--lg">
      <PageHead
        eyebrow="Operations"
        title="Production schedule"
        sub="Plan the week; batches started from here pre-fill the recipe."
        actions={
          <Button
            size="sm"
            variant="primary"
            icon="plus"
            onClick={() =>
              setDraft({ day: dayKey(new Date()), recipe_name: recipes.data?.[0]?.name ?? "", qty: "4" })
            }
          >
            Add
          </Button>
        }
      />

      <div className="row row--between">
        <Button size="sm" variant="secondary" icon="chevronLeft" onClick={() => setWeek((w) => w - 1)}>
          Previous
        </Button>
        <div style={{ textAlign: "center" }}>
          <strong>
            {monday.toLocaleDateString("en-CA", { month: "short", day: "numeric" })} –{" "}
            {addDays(monday, 6).toLocaleDateString("en-CA", { month: "short", day: "numeric" })}
          </strong>
          <div className="field__hint">{totalWeek} bins planned</div>
        </div>
        <Button size="sm" variant="secondary" icon="chevronRight" onClick={() => setWeek((w) => w + 1)}>
          Next
        </Button>
      </div>

      <div className="grid md:grid--2 lg:grid--3">
        {days.map((day) => {
          const key = dayKey(day);
          const rows = byDay.get(key) ?? [];
          const isToday = key === dayKey(new Date());
          return (
            <div key={key} className="card" style={isToday ? { borderColor: "var(--forest-600)", boxShadow: "var(--shadow-2)" } : undefined}>
              <div className="row row--between" style={{ marginBottom: 8 }}>
                <strong style={{ textTransform: "capitalize" }}>
                  {day.toLocaleDateString("en-CA", { weekday: "long" })}
                </strong>
                <span className="list__sub">{day.getDate()}</span>
              </div>
              {rows.length ? (
                <div className="stack stack--sm">
                  {rows.map((row) => (
                    <div key={row.id} className="row row--between" style={{ gap: 8 }}>
                      <button
                        type="button"
                        className="list__item"
                        style={{ padding: "6px 0", border: 0, flex: 1 }}
                        onClick={() => setDraft({ id: row.id, day: key, recipe_name: row.recipe_name, qty: String(row.qty) })}
                      >
                        <div className="list__main">
                          <span className="list__title">{row.recipe_name}</span>
                          <span className="list__sub">{row.qty} bins</span>
                        </div>
                      </button>
                      <button
                        type="button"
                        className="iconbtn iconbtn--ghost"
                        onClick={() => void remove(row.id, row.recipe_name)}
                        aria-label={`Remove ${row.recipe_name}`}
                      >
                        <Icon name="trash" size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => setDraft({ day: key, recipe_name: recipes.data?.[0]?.name ?? "", qty: "4" })}
                >
                  <Icon name="plus" size={15} /> Add
                </button>
              )}
            </div>
          );
        })}
      </div>

      <Sheet
        open={!!draft}
        title={draft?.id ? "Edit scheduled batch" : "Add to schedule"}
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
            <Field label="Recipe">
              <Select value={draft.recipe_name} onChange={(e) => setDraft({ ...draft, recipe_name: e.target.value })}>
                {(recipes.data ?? []).map((r) => (
                  <option key={r.id} value={r.name}>
                    {r.name} · {r.category}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Day">
              <Input type="date" value={draft.day} onChange={(e) => setDraft({ ...draft, day: e.target.value })} />
            </Field>
            <Field label="Bins planned">
              <NumberField value={draft.qty} onChange={(v) => setDraft({ ...draft, qty: v })} min={0} suffix="bins" />
            </Field>
          </>
        )}
      </Sheet>
    </div>
  );
}
