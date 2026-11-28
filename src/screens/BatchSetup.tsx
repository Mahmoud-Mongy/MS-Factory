import { useEffect, useMemo, useState } from "react";
import { useRouter } from "../app/router";
import { useAuth } from "../app/auth";
import { useTable } from "../data/queries";
import { expectedBins, needsFor, scaledIngredients } from "../lib/recipe";
import { num } from "../lib/format";
import { batchNumber, isMilkBase } from "../lib/units";
import { Badge, Banner, Button, Empty, Field, Input, PageHead, Select, Section } from "../ui/primitives";
import { Table } from "../ui/Table";
import { NumberField } from "../ui/NumberField";

export function BatchSetup({ id }: { id: string }) {
  const { navigate } = useRouter();
  const { user } = useAuth();
  const recipes = useTable("recipes");
  const employees = useTable("employees", { order: { column: "emp_id" } });
  const materials = useTable("materials", { order: { column: "name" } });
  const materialMoves = useTable("material_moves");

  const recipe = (recipes.data ?? []).find((r) => r.id === id);
  const [factor, setFactor] = useState("1");
  const [employee, setEmployee] = useState("");
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    if (!employee && employees.data?.length) setEmployee(employees.data[0].name);
  }, [employee, employees.data]);

  const f = Math.max(0.05, Number.parseFloat(factor) || 1);
  const needs = useMemo(
    () => (recipe ? needsFor(recipe, f, materials.data ?? [], materialMoves.data ?? []) : []),
    [recipe, f, materials.data, materialMoves.data],
  );
  const shortages = needs.filter((n) => n.short);
  const ingredients = useMemo(() => (recipe ? scaledIngredients(recipe, f) : []), [recipe, f]);

  if (recipes.isLoading) {
    return (
      <div className="card stack stack--sm">
        <div className="skel" style={{ width: "50%" }} />
        <div className="skel" style={{ width: "70%" }} />
      </div>
    );
  }

  if (!recipe) {
    return (
      <div className="card">
        <Empty icon="flask" title="Recipe not found" text="It may have been renamed or removed." action={<Button onClick={() => navigate("/production")}>Back to production</Button>} />
      </div>
    );
  }

  const bins = isMilkBase(recipe) ? null : expectedBins(recipe, f);

  return (
    <div className="stack stack--lg">
      <PageHead
        eyebrow={`${recipe.category} · ${recipe.steps.length} steps`}
        title={recipe.name}
        sub="Choose the batch size and who is running it. Weights scale automatically."
      />

      <div className="grid lg:cols-main">
        <div className="stack">
          <div className="card card--pad-lg stack">
            <Field label="Batch multiplier" hint="Recipe amounts are multiplied by this value.">
              <div className="chips">
                {["0.5", "1", "1.5", "2", "2.5", "3"].map((v) => (
                  <button key={v} type="button" className="chip" aria-pressed={factor === v} onClick={() => setFactor(v)}>
                    × {v}
                  </button>
                ))}
              </div>
            </Field>
            <NumberField value={factor} onChange={setFactor} min={0.25} step={0.25} suffix="×" ariaLabel="Batch multiplier" />
            <div className="row" style={{ gap: 10 }}>
              <Badge tone="green">{isMilkBase(recipe) ? "Milk Base yield entered at the end" : `≈ ${bins} bins of 5 L`}</Badge>
              <span className="list__sub">
                {isMilkBase(recipe) ? "You will record the litres produced when the batch finishes." : `≈ ${(bins ?? 0) * 5} L total`}
              </span>
            </div>
          </div>

          <div className="card stack">
            <Field label="Who is running this batch?" hint={employees.data?.length ? undefined : "No employee list yet — type a name."}>
              {employees.data?.length ? (
                <Select value={employee} onChange={(e) => setEmployee(e.target.value)}>
                  {employees.data.map((e) => (
                    <option key={e.id} value={e.name}>
                      {e.name} · #{e.emp_id}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input value={employee} onChange={(e) => setEmployee(e.target.value)} placeholder="Name" />
              )}
            </Field>
          </div>

          <Section title="Ingredients at this size">
            <div className="list">
              {(showAll ? ingredients : ingredients.slice(0, 8)).map((ing, i) => (
                <div key={`${ing.ing}-${i}`} className="list__item">
                  <span className="avatar">
                    <IconDot />
                  </span>
                  <div className="list__main">
                    <span className="list__title">{ing.ing}</span>
                  </div>
                  <span className="num" style={{ fontWeight: 700 }}>
                    {num(ing.amount)} {ing.unit}
                  </span>
                </div>
              ))}
            </div>
            {ingredients.length > 8 && (
              <Button size="sm" variant="ghost" onClick={() => setShowAll((v) => !v)}>
                {showAll ? "Show less" : `Show all ${ingredients.length} ingredients`}
              </Button>
            )}
          </Section>
        </div>

        <div className="stack">
          {shortages.length > 0 && (
            <Banner tone="danger">
              <strong>{shortages.length} ingredient{shortages.length > 1 ? "s" : ""} short for this size.</strong> You can still run the batch;
              record receiving first if the count is wrong.
            </Banner>
          )}

          <div className="card">
            <div className="row row--between" style={{ marginBottom: 8 }}>
              <strong>Stock check</strong>
              <Badge tone={shortages.length ? "terra" : "green"}>{shortages.length ? "Short" : "Ready"}</Badge>
            </div>
            <Table
              rows={needs}
              rowKey={(n) => n.material}
              empty={<div className="list__sub">No tracked ingredients match this recipe.</div>}
              columns={[
                { key: "m", header: "Material", render: (n) => n.material },
                { key: "n", header: "Need", align: "end", render: (n) => <span className="num">{num(n.need)} {n.unit}</span> },
                {
                  key: "h",
                  header: "On hand",
                  align: "end",
                  render: (n) => (
                    <span className="num" style={n.short ? { color: "var(--danger-600)", fontWeight: 700 } : undefined}>
                      {num(n.onHand)} {n.unit}
                    </span>
                  ),
                },
              ]}
            />
          </div>

          <div className="card stack stack--sm">
            <strong>Before you start</strong>
            <ul className="checklist">
              <li>Sanitize utensils, machines and tables.</li>
              <li>Check the batch freezer and bins are ready.</li>
              <li>Weigh each ingredient as it appears — no skipping ahead.</li>
            </ul>
          </div>

          <Button
            variant="primary"
            size="lg"
            block
            icon="flask"
            onClick={() =>
              navigate(
                `/production/${recipe.id}/run?factor=${encodeURIComponent(f)}&emp=${encodeURIComponent(employee || user?.name || "")}&batch=${encodeURIComponent(batchNumber())}`,
              )
            }
          >
            Start batch
          </Button>
        </div>
      </div>
    </div>
  );
}

function IconDot() {
  return <span style={{ width: 6, height: 6, borderRadius: 99, background: "currentColor", display: "block" }} />;
}
