export type Dim = "mass" | "vol" | "each";

const FACTORS: Record<string, { dim: Dim; toBase: number }> = {
  g: { dim: "mass", toBase: 1 },
  kg: { dim: "mass", toBase: 1000 },
  mg: { dim: "mass", toBase: 0.001 },
  ml: { dim: "vol", toBase: 1 },
  l: { dim: "vol", toBase: 1000 },
  ea: { dim: "each", toBase: 1 },
  pcs: { dim: "each", toBase: 1 },
};

const ALIASES: Record<string, string> = { lt: "l", ml: "ml", gr: "g", kgs: "kg", ltr: "l" };

export const normalizeUnit = (unit: string | null | undefined): string => {
  const u = String(unit ?? "").trim().toLowerCase();
  return ALIASES[u] ?? u;
};

export const toBase = (amt: number, unit: string | null | undefined): { dim: Dim; base: number } => {
  const f = FACTORS[normalizeUnit(unit)];
  return f ? { dim: f.dim, base: amt * f.toBase } : { dim: "each", base: amt };
};

export const fromBase = (base: number, dim: Dim, unit: string | null | undefined): number => {
  const f = FACTORS[normalizeUnit(unit)];
  if (!f || f.dim !== dim) return base;
  return base / f.toBase;
};

export const convert = (amount: number, from: string, to: string): number | null => {
  const a = FACTORS[normalizeUnit(from)];
  const b = FACTORS[normalizeUnit(to)];
  if (!a || !b || a.dim !== b.dim) return null;
  return (amount * a.toBase) / b.toBase;
};

const MATERIAL_ALIASES: Record<string, string> = {
  "homo milk (3.25%)": "Milk 3.25%",
  "3.25% milk": "Milk 3.25%",
  "cream 35%": "Cream 35%",
  "35% cream": "Cream 35%",
  sugar: "Sugar",
  dextrose: "Dextrose",
  "guar gum": "Guar Gum",
  sahlab: "Sahlab",
  "sahlab (guar gum)": "Sahlab",
  "xanthan gum": "Xanthan Gum",
  "skim milk": "Skim Milk Powder",
  salt: "Salt",
  neutro: "Neutro",
  "cacao powder": "Cocoa Powder",
  "vanilla tahiti": "Pregel Tahiti Vanilla",
  "vanilla tahiti paste": "Pregel Tahiti Vanilla",
  mistika: "Mistika for Ashta",
  pistachio: "Pistachios",
  "grounded pistachio": "Grounded Pistachio",
  "oreo cookies": "Oreo",
  vellutina: "Pregel Vellutina",
  "pistachio crema paste": "Pregel Crema Pistachio",
  "hazelnut p. fine": "Pregel Hazelnut Fine",
  "coconut paste": "Coconut Paste",
  "caramellatte paste": "Caramellatte Paste",
  "tiramisu paste": "Pregel Tiramisu",
  amaretto: "Amaretto",
  "chocolate stracciatela": "Chocolate Stracciatela",
  "gianduiotto rock paste": "Gianduiotto Rock Paste",
  "mint green paste": "Pregel Green Mint",
  "coffee costa d'oro paste": "Pregel Coffee Costa",
  "citric acid": "Citric Acid",
  mango: "Mango (Frozen)",
  "mango pregel": "Pregel Mango",
  raspberry: "Raspberries",
  "raspberry jam": "Raspberry Jam",
  strawberry: "Strawberries (Frozen)",
  "strawberry jam": "Strawberry Jam",
  "lemon pregel": "Pregel Lemon 50",
  mixberry: "Mixed Berries",
  "mixberry jam": "Mixberry Jam",
  pineapple: "Pineapple",
  "pineapple pregel": "Pineapple Pregel",
  fructose: "Fructose",
};

/** Recipe ingredients are written loosely; stock rows use one canonical name. */
export const canonMaterial = (name: string): string => {
  const n = String(name ?? "")
    .trim()
    .replace(/\s*\(bowl\s*\d+\)\s*/i, "")
    .trim();
  return MATERIAL_ALIASES[n.toLowerCase()] ?? n;
};

/** Scale a recipe weight for a multiplier; grams keep kitchen-friendly rounding. */
export const scaleWeight = (amt: number, unit: string, factor: number): number => {
  const v = amt * factor;
  if (normalizeUnit(unit) === "g") return v >= 200 ? Math.round(v / 5) * 5 : Math.round(v * 10) / 10;
  return Math.round(v * 100) / 100;
};

export const BIN_LITRES = 5;

export const defaultBins = (category: string): number => (category === "Sorbet" ? 5 : category === "Gelato" ? 4 : 0);

export const defaultPrice = (category: string): number =>
  category === "Sorbet" ? 47 : category === "Gelato" ? 57 : category === "Base" ? 67 : 0;

export const isMilkBase = (r: { name: string; category: string } | null | undefined): boolean =>
  !!r && r.category === "Base" && /milk base/i.test(r.name);

export const batchNumber = (when = new Date()): string => {
  const ymd = `${when.getFullYear()}${String(when.getMonth() + 1).padStart(2, "0")}${String(
    when.getDate(),
  ).padStart(2, "0")}`;
  return `MS-${ymd}-${String(Math.floor(Math.random() * 1000)).padStart(3, "0")}`;
};
