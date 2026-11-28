import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "../app/router";
import { useAuth } from "../app/auth";
import { useTable } from "../data/queries";
import { backend } from "../data/backend";
import { expectedBins, needsFor } from "../lib/recipe";
import { num } from "../lib/format";
import { isMilkBase, scaleWeight } from "../lib/units";
import { Badge, Banner, Button, Empty, Progress, Stat } from "../ui/primitives";
import { NumberField } from "../ui/NumberField";
import { useConfirm } from "../ui/Sheet";
import { useToast } from "../ui/Toast";
import { Icon } from "../ui/Icon";
import type { Step } from "../data/types";

function Timer({ minutes }: { minutes: number }) {
  const total = Math.max(1, Math.round(minutes * 60));
  const [left, setLeft] = useState(total);
  const [run, setRun] = useState(false);

  useEffect(() => {
    if (!run) return;
    const t = window.setInterval(() => setLeft((l) => (l > 0 ? l - 1 : 0)), 1000);
    return () => window.clearInterval(t);
  }, [run]);

  useEffect(() => {
    if (left === 0) setRun(false);
  }, [left]);

  const done = left === 0;
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");

  return (
    <div className="stack stack--sm" style={{ alignItems: "center" }}>
      <div className="big-number" style={{ color: done ? "var(--terra-500)" : "var(--ink)" }}>
        {done ? "TIME" : `${mm}:${ss}`}
      </div>
      <div className="row">
        {!done && (
          <Button variant="secondary" size="sm" icon={run ? "close" : "clock"} onClick={() => setRun((r) => !r)}>
            {run ? "Pause" : left === total ? "Start" : "Resume"}
          </Button>
        )}
        <Button
          variant="quiet"
          size="sm"
          onClick={() => {
            setRun(false);
            setLeft(total);
          }}
        >
          Reset
        </Button>
      </div>
    </div>
  );
}

export function BatchRun({ id, search }: { id: string; search: URLSearchParams }) {
  const { navigate } = useRouter();
  const { user } = useAuth();
  const notify = useToast();
  const confirm = useConfirm();

  const recipes = useTable("recipes");
  const materials = useTable("materials");
  const materialMoves = useTable("material_moves");
  const items = useTable("items");

  const factor = Math.max(0.05, Number.parseFloat(search.get("factor") ?? "1") || 1);
  const employee = search.get("emp") ?? user?.name ?? "";
  const batchNum = search.get("batch") ?? "MS-BATCH";

  const recipe = (recipes.data ?? []).find((r) => r.id === id);
  const steps = useMemo<Step[]>(() => recipe?.steps ?? [], [recipe]);

  const [idx, setIdx] = useState(0);
  const [checks, setChecks] = useState<Record<string, Record<number, boolean>>>({});
  const [binsMade, setBinsMade] = useState("");
  const [saving, setSaving] = useState(false);
  const startedAt = useRef(Date.now());

  const done = idx >= steps.length;
  const step = steps[idx];

  useEffect(() => {
    if (!recipe) return;
    setBinsMade((current) => current || (isMilkBase(recipe) ? "" : String(expectedBins(recipe, factor))));
  }, [recipe, factor]);

  const canAdvance = useMemo(() => {
    if (!step || done) return true;
    if (step.t === "check") return (step.items ?? []).every((_, i) => checks[step.id]?.[i]);
    return true;
  }, [checks, done, step]);

  if (recipes.isLoading) {
    return (
      <div className="card stack stack--sm">
        <div className="skel" style={{ width: "45%" }} />
        <div className="skel" style={{ width: "75%" }} />
      </div>
    );
  }

  if (!recipe) {
    return (
      <div className="card">
        <Empty icon="flask" title="Batch not found" action={<Button onClick={() => navigate("/production")}>Back</Button>} />
      </div>
    );
  }

  const abandon = async () => {
    if (await confirm({ title: "Abandon this batch?", message: "Nothing is saved and no stock moves are recorded.", confirmLabel: "Abandon", danger: true })) {
      navigate("/production");
    }
  };

  const finish = async () => {
    setSaving(true);
    const warnings: string[] = [];
    const now = new Date().toISOString();
    const milkBase = isMilkBase(recipe);
    const produced = Math.max(0, Number.parseFloat(binsMade) || 0);

    try {
      await backend.insert("batches", {
        batch_num: batchNum,
        recipe_name: recipe.name,
        employee_name: employee,
        factor,
        start_time: new Date(startedAt.current).toISOString(),
        end_time: now,
        status: "completed",
      });
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not save the batch", "error");
      setSaving(false);
      return;
    }

    if (milkBase) {
      if (produced > 0) {
        try {
          await backend.insert("material_moves", {
            material: "Milk Base",
            delta: produced,
            unit: "L",
            reason: "production",
            batch_num: batchNum,
            employee,
          });
        } catch (e) {
          warnings.push(e instanceof Error ? e.message : "Milk Base stock not recorded");
        }
      }
    } else if (produced > 0) {
      try {
        await backend.insert("stock_moves", {
          product: recipe.name,
          delta: produced,
          reason: "production",
          batch_num: batchNum,
          employee,
        });
      } catch (e) {
        warnings.push(e instanceof Error ? e.message : "Finished stock not recorded");
      }
    }

    const needs = needsFor(recipe, factor, materials.data ?? [], materialMoves.data ?? []);
    const moves = needs
      .filter((n) => n.need > 0)
      .map((n) => ({
        material: n.material,
        delta: -n.need,
        unit: n.unit,
        reason: "production",
        batch_num: batchNum,
        employee,
        item_id: (items.data ?? []).find((i) => i.material === n.material && i.is_primary && i.active !== false)?.id ?? null,
      }));
    if (moves.length) {
      try {
        await backend.insert("material_moves", moves);
      } catch (e) {
        warnings.push(e instanceof Error ? e.message : "Raw materials not deducted");
      }
    }

    setSaving(false);
    if (warnings.length) notify(`Batch saved with ${warnings.length} warning(s): ${warnings[0]}`, "error");
    else notify("Batch saved", "success");

    navigate(
      `/production/${recipe.id}/label?batch=${encodeURIComponent(batchNum)}&recipe=${encodeURIComponent(recipe.name)}&cat=${encodeURIComponent(recipe.category)}&bins=${produced}&milk=${milkBase ? 1 : 0}&at=${encodeURIComponent(now)}`,
    );
  };

  const stepLabel = step?.t === "weigh" ? "Weigh" : step?.t === "temp" ? "Temp check" : step?.t === "check" ? "Checklist" : step?.t === "timer" ? "Timer" : "Do";

  return (
    <div className="stack run">
      <div className="row row--between">
        <div>
          <div className="page-head__eyebrow">{batchNum}</div>
          <h1 style={{ fontSize: 22 }}>{recipe.name}</h1>
        </div>
        <Button variant="ghost" size="sm" icon="close" onClick={() => void abandon()}>
          Abandon
        </Button>
      </div>

      {!done && step ? (
        <>
          <div className="stack stack--sm">
            <div className="row row--between">
              <span className="list__sub">
                Step {idx + 1} of {steps.length}
              </span>
              <Badge tone="neutral">× {factor}</Badge>
            </div>
            <Progress value={(idx / steps.length) * 100} />
          </div>

          <div className="stepcard">
            <Badge tone={step.t === "weigh" ? "green" : step.t === "temp" ? "terra" : step.t === "timer" ? "amber" : step.t === "check" ? "plum" : "blue"}>
              {stepLabel}
            </Badge>

            {step.t === "weigh" && (
              <>
                <div className="scale-display">
                  <div className="scale-display__ing">{step.ing}</div>
                  <span className="scale-display__n">{num(scaleWeight(Number(step.amt) || 0, step.unit ?? "", factor))}</span>
                  <span className="scale-display__u">{step.unit}</span>
                </div>
                <p className="muted" style={{ fontSize: 13 }}>
                  Weigh this exactly. The stock is deducted from {step.ing} when you finish the batch.
                </p>
              </>
            )}

            {step.t === "action" && <div className="stepcard__text">{step.text}</div>}

            {step.t === "temp" && (
              <>
                <div className="stepcard__text">{step.text}</div>
                {step.target && step.target !== "—" && (
                  <div className="big-number" style={{ color: "var(--terra-500)", textAlign: "center" }}>
                    {step.target}
                  </div>
                )}
              </>
            )}

            {step.t === "timer" && (
              <>
                <div className="stepcard__text">{step.text}</div>
                <Timer minutes={step.minutes ?? 1} />
              </>
            )}

            {step.t === "check" && (
              <>
                <div className="stepcard__text">{step.text}</div>
                <div className="stack stack--sm">
                  {(step.items ?? []).map((item, i) => {
                    const on = !!checks[step.id]?.[i];
                    return (
                      <button
                        key={i}
                        type="button"
                        className="checkrow"
                        aria-pressed={on}
                        onClick={() => setChecks((c) => ({ ...c, [step.id]: { ...(c[step.id] ?? {}), [i]: !on } }))}
                      >
                        <span className="tick" data-on={on}>
                          {on && <Icon name="check" size={16} />}
                        </span>
                        {item}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {step.note && <Banner tone="info">{step.note}</Banner>}
          </div>

          <div className="stack stack--sm">
            <Button variant="primary" size="lg" block disabled={!canAdvance} onClick={() => setIdx((i) => i + 1)}>
              {step.t === "weigh" ? "Weighed" : step.t === "temp" ? "Confirmed" : step.t === "check" ? "Confirm" : "Done"}
            </Button>
            <Button variant="quiet" block disabled={idx === 0} onClick={() => setIdx((i) => Math.max(0, i - 1))}>
              Previous step
            </Button>
          </div>
        </>
      ) : (
        <div className="stack stack--lg">
          <div className="card card--pad-lg stack" style={{ textAlign: "center", alignItems: "center" }}>
            <span className="tile__icon" style={{ width: 56, height: 56, borderRadius: 18 }}>
              <Icon name="check" size={28} />
            </span>
            <h2>All steps complete</h2>
            <p className="muted" style={{ fontSize: 13 }}>
              Started {new Date(startedAt.current).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" })} · × {factor} · {employee}
            </p>
          </div>

          <div className="card stack">
            <div className="field__label">{isMilkBase(recipe) ? "Milk Base produced" : "Bins produced"}</div>
            <NumberField
              value={binsMade}
              onChange={setBinsMade}
              min={0}
              step={1}
              suffix={isMilkBase(recipe) ? "L" : "bins"}
              placeholder={String(isMilkBase(recipe) ? 100 : expectedBins(recipe, factor))}
              ariaLabel="Produced"
            />
            {!isMilkBase(recipe) && (
              <div className="chips">
                {[3, 4, 5, 6].map((n) => (
                  <button key={n} type="button" className="chip" aria-pressed={binsMade === String(n)} onClick={() => setBinsMade(String(n))}>
                    {n} bins
                  </button>
                ))}
              </div>
            )}
            <p className="field__hint">
              {isMilkBase(recipe)
                ? "Added to Milk Base stock — gelato batches draw from it automatically."
                : `Added to finished stock for ${recipe.name}.`}
            </p>
          </div>

          <div className="grid grid--2">
            <Stat label="Steps" value={steps.length} sub="completed" />
            <Stat label="Size" value={`× ${factor}`} sub={employee || "unassigned"} />
          </div>

          <Button variant="primary" size="lg" block icon="qr" loading={saving} onClick={() => void finish()}>
            Finish &amp; get label
          </Button>
          <Button variant="quiet" block onClick={() => setIdx(Math.max(0, steps.length - 1))}>
            Back to last step
          </Button>
        </div>
      )}
    </div>
  );
}
