import { useEffect, useMemo, useState } from "react";
import { useRouter } from "../app/router";
import { useMutate, useTable } from "../data/queries";
import { fmtDate } from "../lib/format";
import { Badge, Button, Empty, PageHead, SearchInput } from "../ui/primitives";
import { Icon } from "../ui/Icon";
import { useToast } from "../ui/Toast";
import { useConfirm } from "../ui/Sheet";
import { weighSteps } from "../lib/recipe";
import type { Category, Recipe, StepKind } from "../data/types";

const STEP_LABEL: Record<StepKind, string> = {
  weigh: "Weigh",
  action: "Action",
  temp: "Temp check",
  check: "Checklist",
  timer: "Timer",
};

const blank = (): Recipe => ({
  id: `new-${Date.now()}`,
  name: "",
  category: "Gelato",
  steps: [{ id: `s-${Date.now()}`, t: "weigh", ing: "", amt: 0, unit: "Kg" }],
  updated_at: new Date().toISOString(),
});

export function Recipes() {
  const { navigate } = useRouter();
  const [query, setQuery] = useState("");
  const recipes = useTable("recipes", { order: { column: "name" } });

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (recipes.data ?? []).filter((r) => !q || r.name.toLowerCase().includes(q));
  }, [query, recipes.data]);

  return (
    <div className="stack stack--lg">
      <PageHead
        eyebrow="Admin"
        title="Recipes"
        sub="The steps the floor follows. Weights are per single batch."
        actions={
          <Button size="sm" variant="primary" icon="plus" onClick={() => navigate(`/admin/recipes/new`)}>
            New recipe
          </Button>
        }
      />

      <SearchInput value={query} onChange={setQuery} placeholder="Find a recipe…" />

      {rows.length ? (
        <div className="list">
          {rows.map((r) => (
            <button key={r.id} type="button" className="list__item" onClick={() => navigate(`/admin/recipes/${r.id}`)}>
              <span className={`avatar${r.category === "Sorbet" ? " avatar--terra" : r.category === "Base" ? " avatar--blue" : ""}`}>
                <Icon name="flask" size={17} />
              </span>
              <div className="list__main">
                <span className="list__title">{r.name}</span>
                <span className="list__sub">
                  {r.steps.length} steps · {weighSteps(r).length} weights · updated {fmtDate(r.updated_at ?? Date.now())}
                </span>
              </div>
              <Badge tone="neutral">{r.category}</Badge>
              <Icon name="chevronRight" size={16} className="list__chev" />
            </button>
          ))}
        </div>
      ) : (
        <div className="card">
          <Empty icon="flask" title="No recipes" action={<Button size="sm" onClick={() => navigate("/admin/recipes/new")}>Create one</Button>} />
        </div>
      )}
    </div>
  );
}

export function RecipeEditor({ id }: { id: string }) {
  const { navigate, back } = useRouter();
  const notify = useToast();
  const confirm = useConfirm();
  const recipes = useTable("recipes");
  const mutate = useMutate("recipes");
  const existing = (recipes.data ?? []).find((r) => r.id === id);
  const isNew = id === "new" || !existing;

  const [draft, setDraft] = useState<Recipe | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (recipes.isLoading) return;
    setDraft((current) => {
      if (current) return current;
      if (existing) return { ...existing, steps: existing.steps.map((s) => ({ ...s })) };
      return isNew ? blank() : null;
    });
  }, [existing, isNew, recipes.isLoading]);

  if (recipes.isLoading) return <div className="card"><div className="skel" style={{ width: "40%" }} /></div>;
  if (!draft) return <div className="card"><Empty icon="alert" title="Recipe not found" action={<Button onClick={back}>Back</Button>} /></div>;

  const patchStep = (index: number, patch: Partial<Recipe["steps"][number]>) =>
    setDraft({ ...draft, steps: draft.steps.map((s, i) => (i === index ? { ...s, ...patch } : s)) });

  const addStep = (kind: StepKind) => {
    const base = { id: `s-${Date.now()}`, t: kind };
    const step =
      kind === "weigh"
        ? { ...base, ing: "", amt: 0, unit: "Kg" }
        : kind === "timer"
          ? { ...base, text: "", minutes: 10 }
          : kind === "check"
            ? { ...base, text: "", items: ["Check 1"] }
            : kind === "temp"
              ? { ...base, text: "", target: "" }
              : { ...base, text: "" };
    setDraft({ ...draft, steps: [...draft.steps, step as Recipe["steps"][number]] });
  };

  const move = (index: number, dir: -1 | 1) => {
    const next = [...draft.steps];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setDraft({ ...draft, steps: next });
  };

  const save = async () => {
    if (!draft.name.trim()) {
      notify("Give the recipe a name", "error");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: draft.name.trim(),
        category: draft.category,
        steps: draft.steps,
        updated_at: new Date().toISOString(),
      };
      if (existing) await mutate.update(existing.id, payload);
      else await mutate.insert(payload);
      notify("Recipe saved", "success");
      navigate("/admin/recipes");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not save", "error");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!existing) return;
    if (!(await confirm({ title: "Delete this recipe?", message: "Batches already made keep their history.", confirmLabel: "Delete", danger: true }))) return;
    await mutate.remove(existing.id);
    navigate("/admin/recipes");
  };

  return (
    <div className="stack stack--lg">
      <PageHead
        eyebrow={existing ? "Edit recipe" : "New recipe"}
        title={draft.name || "Untitled recipe"}
        sub={`${draft.steps.length} steps · ${weighSteps(draft).length} weights`}
        actions={
          <>
            {existing && (
              <Button size="sm" variant="ghost" icon="trash" onClick={() => void remove()}>
                Delete
              </Button>
            )}
            <Button size="sm" variant="primary" icon="check" loading={saving} onClick={() => void save()}>
              Save
            </Button>
          </>
        }
      />

      <div className="card stack">
        <div className="grid grid--2">
          <label className="field">
            <span className="field__label">Name</span>
            <input className="input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Vanilla Tahiti" />
          </label>
          <label className="field">
            <span className="field__label">Category</span>
            <select className="input" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as Category })}>
              <option value="Gelato">Gelato</option>
              <option value="Sorbet">Sorbet</option>
              <option value="Base">Base</option>
            </select>
          </label>
        </div>
      </div>

      <div className="stack stack--sm">
        {draft.steps.map((step, index) => (
          <div key={step.id} className="card stack stack--sm">
            <div className="row row--between">
              <Badge tone={step.t === "weigh" ? "green" : step.t === "check" ? "plum" : step.t === "timer" ? "amber" : step.t === "temp" ? "terra" : "blue"}>
                {index + 1}. {STEP_LABEL[step.t]}
              </Badge>
              <div className="row" style={{ gap: 2 }}>
                <button type="button" className="iconbtn iconbtn--ghost" onClick={() => move(index, -1)} aria-label="Move up">
                  <Icon name="arrowUp" size={16} />
                </button>
                <button type="button" className="iconbtn iconbtn--ghost" onClick={() => move(index, 1)} aria-label="Move down">
                  <Icon name="arrowDown" size={16} />
                </button>
                <button
                  type="button"
                  className="iconbtn iconbtn--ghost"
                  aria-label="Delete step"
                  onClick={() => setDraft({ ...draft, steps: draft.steps.filter((_, i) => i !== index) })}
                >
                  <Icon name="trash" size={16} />
                </button>
              </div>
            </div>

            {step.t === "weigh" ? (
              <div className="grid grid--2 md:grid--3">
                <label className="field" style={{ gridColumn: "span 2" }}>
                  <span className="field__label">Ingredient</span>
                  <input className="input" value={step.ing ?? ""} onChange={(e) => patchStep(index, { ing: e.target.value })} />
                </label>
                <label className="field">
                  <span className="field__label">Amount</span>
                  <input
                    className="input input--num"
                    type="number"
                    value={step.amt ?? 0}
                    onChange={(e) => patchStep(index, { amt: Number(e.target.value) })}
                  />
                </label>
                <label className="field">
                  <span className="field__label">Unit</span>
                  <select className="input" value={step.unit ?? "Kg"} onChange={(e) => patchStep(index, { unit: e.target.value })}>
                    <option value="Kg">Kg</option>
                    <option value="g">g</option>
                    <option value="L">L</option>
                    <option value="ml">ml</option>
                    <option value="each">each</option>
                  </select>
                </label>
              </div>
            ) : (
              <label className="field">
                <span className="field__label">{step.t === "timer" ? "Instruction" : "Text"}</span>
                <textarea className="input" rows={2} value={step.text ?? ""} onChange={(e) => patchStep(index, { text: e.target.value })} />
              </label>
            )}

            {step.t === "temp" && (
              <label className="field">
                <span className="field__label">Target</span>
                <input className="input" value={step.target ?? ""} onChange={(e) => patchStep(index, { target: e.target.value })} placeholder="85 °C" />
              </label>
            )}

            {step.t === "timer" && (
              <label className="field">
                <span className="field__label">Minutes</span>
                <input
                  className="input input--num"
                  type="number"
                  value={step.minutes ?? 10}
                  onChange={(e) => patchStep(index, { minutes: Number(e.target.value) })}
                />
              </label>
            )}

            {step.t === "check" && (
              <label className="field">
                <span className="field__label">Checklist items (one per line)</span>
                <textarea
                  className="input"
                  rows={3}
                  value={(step.items ?? []).join("\n")}
                  onChange={(e) => patchStep(index, { items: e.target.value.split("\n") })}
                />
              </label>
            )}
          </div>
        ))}
      </div>

      <div className="card">
        <div className="field__label">Add a step</div>
        <div className="chips">
          {(["weigh", "action", "temp", "check", "timer"] as StepKind[]).map((kind) => (
            <button key={kind} type="button" className="chip" onClick={() => addStep(kind)}>
              + {STEP_LABEL[kind]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
