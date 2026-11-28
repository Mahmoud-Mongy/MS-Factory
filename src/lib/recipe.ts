import { canonMaterial, defaultBins, fromBase, scaleWeight, toBase, type Dim } from "./units";
import type { Material, MaterialMove, Recipe, Step } from "../data/types";
import { materialOnHand } from "../data/selectors";

export interface NeedRow {
  material: string;
  need: number;
  unit: string;
  onHand: number;
  short: boolean;
}

export const weighSteps = (recipe: Recipe): Step[] => (recipe.steps ?? []).filter((s) => s.t === "weigh" && s.ing);

/** Aggregates every weigh step into base units (g / ml / each), like the old app did. */
export const aggregateWeights = (recipe: Recipe, factor: number): Map<string, { dim: Dim; base: number }> => {
  const agg = new Map<string, { dim: Dim; base: number }>();
  for (const s of weighSteps(recipe)) {
    const name = canonMaterial(s.ing ?? "");
    const { dim, base } = toBase((Number(s.amt) || 0) * factor, s.unit);
    const prev = agg.get(name);
    agg.set(name, { dim, base: (prev?.base ?? 0) + base });
  }
  return agg;
};

export const needsFor = (
  recipe: Recipe,
  factor: number,
  materials: Material[],
  moves: MaterialMove[],
): NeedRow[] => {
  const onHand = materialOnHand(moves);
  const rows: NeedRow[] = [];
  for (const [name, { dim, base }] of aggregateWeights(recipe, factor)) {
    const material = materials.find((m) => m.name === name);
    if (!material) continue;
    const need = Math.round(fromBase(base, dim, material.unit) * 100) / 100;
    const have = Math.round((onHand.get(name) ?? 0) * 100) / 100;
    rows.push({ material: name, need, unit: material.unit, onHand: have, short: have + 0.0001 < need });
  }
  return rows.sort((a, b) => Number(b.short) - Number(a.short) || a.material.localeCompare(b.material));
};

export const expectedBins = (recipe: Recipe, factor: number): number =>
  Math.max(1, Math.round(defaultBins(recipe.category) * factor));

export const scaledIngredients = (recipe: Recipe, factor: number): { ing: string; amount: number; unit: string }[] =>
  weighSteps(recipe).map((s) => ({
    ing: s.ing ?? "",
    amount: scaleWeight(Number(s.amt) || 0, s.unit ?? "", factor),
    unit: s.unit ?? "",
  }));
