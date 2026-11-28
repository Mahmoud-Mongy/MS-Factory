import type { Backend, QueryOptions } from "./backend";
import type { TableName } from "./types";

/**
 * In-browser dataset used for design reviews and offline demos
 * (VITE_DEMO=1). It never touches Supabase and never ships real data.
 */
type Row = Record<string, unknown>;
type Store = Record<string, Row[]>;

const KEY = "msf.demo.v1";
const now = Date.now();
const hoursAgo = (h: number) => new Date(now - h * 3_600_000).toISOString();
const daysAgo = (d: number) => new Date(now - d * 86_400_000).toISOString();
const dayKey = (offset: number) => {
  const d = new Date(now + offset * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

let seq = 1000;
const uid = (prefix: string) => `${prefix}-${++seq}`;

const step = (id: string, s: Record<string, unknown>) => ({ id, ...s });

const seed = (): Store => ({
  business: [
    {
      id: 1,
      name: "Malak & Sons",
      address: "1420 Orchard Park Rd, Unit 7 · Toronto, ON",
      phone: "+1 (416) 555-0142",
      email: "orders@malakandsons.com",
      pay_etransfer: "pay@malakandsons.com",
      pay_bank: "TD · Transit 04212 · Acct 8891 0043",
      pay_cheque: "Malak & Sons Inc.",
      pay_note: "Net 15 days. Please include the invoice number.",
      pay_card_on: false,
      geo_on: true,
      geo_lat: 43.6483,
      geo_lng: -79.3806,
      geo_radius_m: 300,
    },
  ],
  admins: [{ email: "demo@malakandsons.com" }, { email: "owner@malakandsons.com" }],
  recipes: [
    {
      id: "r-base",
      name: "Milk Base — 110 L",
      category: "Base",
      updated_at: daysAgo(20),
      steps: [
        step("s1", { t: "action", text: "Sanitize the pasteurizer and all utensils before starting." }),
        step("s2", { t: "weigh", ing: "3.25% Milk", amt: 72, unit: "L" }),
        step("s3", { t: "weigh", ing: "35% Cream", amt: 14, unit: "L" }),
        step("s4", { t: "weigh", ing: "Sugar", amt: 15.86, unit: "Kg" }),
        step("s5", { t: "weigh", ing: "Dextrose", amt: 2, unit: "Kg" }),
        step("s6", { t: "weigh", ing: "Skim Milk", amt: 5, unit: "Kg" }),
        step("s7", { t: "weigh", ing: "Sahlab (guar gum)", amt: 350, unit: "g" }),
        step("s8", { t: "temp", text: "Heat to 85 °C, then cool / age to 20 °C before emptying.", target: "20 °C" }),
        step("s9", { t: "action", text: "Empty into buckets, close the lids, and store in the fridge." }),
      ],
    },
    {
      id: "r-vanilla",
      name: "Vanilla Tahiti",
      category: "Gelato",
      updated_at: daysAgo(14),
      steps: [
        step("v1", { t: "weigh", ing: "Milk Base", amt: 10, unit: "L" }),
        step("v2", { t: "weigh", ing: "3.25% Milk", amt: 2.6, unit: "L" }),
        step("v3", { t: "weigh", ing: "Vanilla Tahiti Paste", amt: 500, unit: "g" }),
        step("v4", { t: "check", text: "Batch freezer set-up", items: ["Machine lubed", "Lid closed", "Bins ready"] }),
        step("v5", { t: "timer", text: "Churn until the product reaches −7 °C.", minutes: 18 }),
        step("v6", { t: "action", text: "Empty into 5 L bins, level off, and label." }),
      ],
    },
    {
      id: "r-pistachio",
      name: "Pistachio Green",
      category: "Gelato",
      updated_at: daysAgo(9),
      steps: [
        step("p1", { t: "weigh", ing: "Milk Base", amt: 12, unit: "L" }),
        step("p2", { t: "weigh", ing: "Pistachio Crema Paste", amt: 1100, unit: "g" }),
        step("p3", { t: "weigh", ing: "Vellutina", amt: 50, unit: "g" }),
        step("p4", { t: "weigh", ing: "Grounded Pistachio", amt: 0.5, unit: "Kg" }),
        step("p5", { t: "action", text: "Blend well, then churn." }),
      ],
    },
    {
      id: "r-choc",
      name: "Chocolate",
      category: "Gelato",
      updated_at: daysAgo(30),
      steps: [
        step("c1", { t: "weigh", ing: "Milk Base", amt: 10, unit: "L" }),
        step("c2", { t: "weigh", ing: "Cacao Powder", amt: 600, unit: "g" }),
        step("c3", { t: "weigh", ing: "Sugar", amt: 800, unit: "g" }),
        step("c4", { t: "action", text: "Blend and churn." }),
      ],
    },
    {
      id: "r-mango",
      name: "Mango Alfonso",
      category: "Sorbet",
      updated_at: daysAgo(7),
      steps: [
        step("m1", { t: "weigh", ing: "Water", amt: 6, unit: "L" }),
        step("m2", { t: "weigh", ing: "Mango", amt: 4, unit: "Kg" }),
        step("m3", { t: "weigh", ing: "Sugar", amt: 2, unit: "Kg" }),
        step("m4", { t: "weigh", ing: "Citric Acid", amt: 30, unit: "g" }),
        step("m5", { t: "temp", text: "Confirm the mix is below 6 °C before churning.", target: "6 °C" }),
      ],
    },
    {
      id: "r-raspberry",
      name: "Raspberry",
      category: "Sorbet",
      updated_at: daysAgo(12),
      steps: [
        step("rb1", { t: "weigh", ing: "Water", amt: 10, unit: "L" }),
        step("rb2", { t: "weigh", ing: "Raspberry", amt: 2.5, unit: "Kg" }),
        step("rb3", { t: "weigh", ing: "Sugar", amt: 2, unit: "Kg" }),
        step("rb4", { t: "action", text: "Blend, then churn." }),
      ],
    },
    {
      id: "r-lemon",
      name: "Lemon",
      category: "Sorbet",
      updated_at: daysAgo(16),
      steps: [
        step("l1", { t: "weigh", ing: "Water", amt: 10, unit: "L" }),
        step("l2", { t: "weigh", ing: "Lemon Pregel", amt: 500, unit: "g" }),
        step("l3", { t: "weigh", ing: "Sugar", amt: 2.5, unit: "Kg" }),
        step("l4", { t: "action", text: "Blend until the sugar dissolves, then churn." }),
      ],
    },
  ],
  materials: [
    { id: "mat1", name: "Milk 3.25%", unit: "L", threshold: 120, category: "Dairy" },
    { id: "mat2", name: "Cream 35%", unit: "L", threshold: 40, category: "Dairy" },
    { id: "mat3", name: "Sugar", unit: "Kg", threshold: 60, category: "Dry" },
    { id: "mat4", name: "Dextrose", unit: "Kg", threshold: 20, category: "Dry" },
    { id: "mat5", name: "Skim Milk Powder", unit: "Kg", threshold: 15, category: "Dry" },
    { id: "mat6", name: "Sahlab", unit: "Kg", threshold: 8, category: "Stabilizer" },
    { id: "mat7", name: "Milk Base", unit: "L", threshold: 30, category: "Semi-finished" },
    { id: "mat8", name: "Pregel Tahiti Vanilla", unit: "Kg", threshold: 4, category: "Paste" },
    { id: "mat9", name: "Pregel Crema Pistachio", unit: "Kg", threshold: 4, category: "Paste" },
    { id: "mat10", name: "Cocoa Powder", unit: "Kg", threshold: 6, category: "Dry" },
    { id: "mat11", name: "Mango (Frozen)", unit: "Kg", threshold: 10, category: "Fruit" },
    { id: "mat12", name: "Citric Acid", unit: "Kg", threshold: 2, category: "Stabilizer" },
  ],
  items: [
    {
      id: "it1",
      material: "Milk 3.25%",
      supplier: "Dairyland",
      brand: "Dairyland",
      product: "Homo 3.25% 4 L jug",
      pack_qty: 4,
      pack_unit: "L",
      base_unit: "L",
      pack_in_base: 4,
      price: 6.49,
      par_packs: 40,
      item_type: "Ingredient",
      notes: null,
      is_primary: true,
      active: true,
    },
    {
      id: "it2",
      material: "Sugar",
      supplier: "Costco",
      brand: "Kirkland",
      product: "Granulated sugar 20 kg",
      pack_qty: 20,
      pack_unit: "Kg",
      base_unit: "Kg",
      pack_in_base: 20,
      price: 28.9,
      par_packs: 6,
      item_type: "Ingredient",
      notes: null,
      is_primary: true,
      active: true,
    },
  ],
  material_moves: [
    { id: "mm1", material: "Milk 3.25%", delta: 160, unit: "L", reason: "receiving", batch_num: null, supplier: "Dairyland", note: "PO-2291", employee: "demo@malakandsons.com", item_id: "it1", packs: 40, created_at: hoursAgo(26) },
    { id: "mm2", material: "Sugar", delta: 120, unit: "Kg", reason: "receiving", batch_num: null, supplier: "Costco", note: null, employee: "demo@malakandsons.com", item_id: "it2", packs: 6, created_at: hoursAgo(30) },
    { id: "mm3", material: "Milk 3.25%", delta: -72, unit: "L", reason: "production", batch_num: "MS-20261127-104", note: null, employee: "production", item_id: null, packs: null, created_at: hoursAgo(4) },
    { id: "mm4", material: "Milk Base", delta: 108, unit: "L", reason: "production", batch_num: "MS-20261127-104", note: null, employee: "production", item_id: null, packs: null, created_at: hoursAgo(3) },
    { id: "mm5", material: "Milk Base", delta: -12, unit: "L", reason: "production", batch_num: "MS-20261128-051", note: null, employee: "production", item_id: null, packs: null, created_at: hoursAgo(1) },
    { id: "mm6", material: "Pregel Crema Pistachio", delta: -1.1, unit: "Kg", reason: "production", batch_num: "MS-20261128-051", note: null, employee: "production", item_id: null, packs: null, created_at: hoursAgo(1) },
  ],
  products: [
    { id: "pr1", name: "Vanilla Tahiti", category: "Gelato", active: true },
    { id: "pr2", name: "Pistachio Green", category: "Gelato", active: true },
    { id: "pr3", name: "Chocolate", category: "Gelato", active: true },
    { id: "pr4", name: "Mango Alfonso", category: "Sorbet", active: true },
    { id: "pr5", name: "Raspberry", category: "Sorbet", active: true },
    { id: "pr6", name: "Lemon", category: "Sorbet", active: false },
  ],
  stock_moves: [
    { id: "sm1", product: "Vanilla Tahiti", delta: 4, reason: "production", batch_num: "MS-20261127-101", client: null, note: null, employee: "production", created_at: hoursAgo(28) },
    { id: "sm2", product: "Pistachio Green", delta: 4, reason: "production", batch_num: "MS-20261128-051", client: null, note: null, employee: "production", created_at: hoursAgo(1) },
    { id: "sm3", product: "Mango Alfonso", delta: 5, reason: "production", batch_num: "MS-20261128-050", client: null, note: null, employee: "production", created_at: hoursAgo(2) },
    { id: "sm4", product: "Chocolate", delta: 3, reason: "production", batch_num: "MS-20261126-098", client: null, note: null, employee: "production", created_at: hoursAgo(47) },
    { id: "sm5", product: "Vanilla Tahiti", delta: -2, reason: "shipment", batch_num: null, client: "Terroni Sud", note: "INV-00031", employee: "demo@malakandsons.com", created_at: hoursAgo(6) },
    { id: "sm6", product: "Mango Alfonso", delta: -3, reason: "shipment", batch_num: null, client: "Piano Piano", note: "INV-00032", employee: "demo@malakandsons.com", created_at: hoursAgo(5) },
  ],
  batches: [
    { id: "b1", batch_num: "MS-20261128-051", recipe_name: "Pistachio Green", employee_name: "Marco", factor: 1, start_time: hoursAgo(2), end_time: hoursAgo(1), status: "completed" },
    { id: "b2", batch_num: "MS-20261128-050", recipe_name: "Mango Alfonso", employee_name: "Sara", factor: 1, start_time: hoursAgo(3), end_time: hoursAgo(2), status: "completed" },
    { id: "b3", batch_num: "MS-20261127-104", recipe_name: "Milk Base — 110 L", employee_name: "Marco", factor: 1, start_time: hoursAgo(5), end_time: hoursAgo(3), status: "completed" },
  ],
  employees: [
    { id: "e1", emp_id: "1042", name: "Marco Rossi" },
    { id: "e2", emp_id: "1043", name: "Sara Haddad" },
    { id: "e3", emp_id: "1044", name: "Luca Bianchi" },
    { id: "e4", emp_id: "1045", name: "Amelia Chen" },
    { id: "e5", emp_id: "1046", name: "Youssef Adel" },
  ],
  punches: [
    { id: "p1", emp_id: "1042", emp_name: "Marco Rossi", clock_in: hoursAgo(6), clock_out: null, breaks: [{ start: now - 2 * 3_600_000, end: now - 1.75 * 3_600_000 }], lunches: [], in_lat: 43.6483, in_lng: -79.3806, in_dist: 12, out_lat: null, out_lng: null, out_dist: null, geo_flag: false },
    { id: "p2", emp_id: "1043", emp_name: "Sara Haddad", clock_in: hoursAgo(5), clock_out: hoursAgo(1), breaks: [], lunches: [{ start: now - 3 * 3_600_000, end: now - 2.5 * 3_600_000 }], in_lat: 43.6483, in_lng: -79.3806, in_dist: 8, out_lat: 43.6483, out_lng: -79.3806, out_dist: 10, geo_flag: false },
    { id: "p3", emp_id: "1044", emp_name: "Luca Bianchi", clock_in: daysAgo(1), clock_out: daysAgo(1), breaks: [], lunches: [], in_lat: null, in_lng: null, in_dist: null, out_lat: null, out_lng: null, out_dist: null, geo_flag: true },
  ],
  schedule: [
    { id: "sc1", day: dayKey(0), recipe_name: "Pistachio Green", qty: 4 },
    { id: "sc2", day: dayKey(0), recipe_name: "Mango Alfonso", qty: 5 },
    { id: "sc3", day: dayKey(1), recipe_name: "Vanilla Tahiti", qty: 4 },
    { id: "sc4", day: dayKey(2), recipe_name: "Milk Base — 110 L", qty: 1 },
    { id: "sc5", day: dayKey(3), recipe_name: "Raspberry", qty: 5 },
  ],
  clients: [
    { id: "c1", name: "Terroni Sud", phone: "+1 (416) 555-0110", email: "orders@terroni.ca", portal_id: "TERRONI", address: "57 Adelaide St E, Toronto", prices: { "Vanilla Tahiti": 62, "Mango Alfonso": 52 } },
    { id: "c2", name: "Piano Piano", phone: "+1 (416) 555-0133", email: "hello@pianopiano.ca", portal_id: "PIANO", address: "88 Harbord St, Toronto", prices: {} },
    { id: "c3", name: "Oretta", phone: "+1 (416) 555-0166", email: "ops@oretta.ca", portal_id: "ORETTA", address: "633 King St W, Toronto", prices: { "Pistachio Green": 64 } },
    { id: "c4", name: "Giulietta", phone: "+1 (416) 555-0188", email: "info@giulietta.ca", portal_id: "GIULIETTA", address: "1214 Queen St W, Toronto", prices: null },
  ],
  invoices: [
    { id: "i1", number: "INV-00031", client: "Terroni Sud", client_info: { name: "Terroni Sud", address: "57 Adelaide St E, Toronto", phone: "+1 (416) 555-0110", email: "orders@terroni.ca" }, items: [{ product: "Vanilla Tahiti", qty: 2, price: 62, total: 124 }, { product: "Mango Alfonso", qty: 1, price: 52, total: 52 }], subtotal: 176, total: 176, note: "Deliver Thursday before 10am.", created_by: "demo@malakandsons.com", created_at: hoursAgo(6) },
    { id: "i2", number: "INV-00032", client: "Piano Piano", client_info: { name: "Piano Piano" }, items: [{ product: "Mango Alfonso", qty: 3, price: 47, total: 141 }], subtotal: 141, total: 141, note: null, created_by: "demo@malakandsons.com", created_at: hoursAgo(5) },
    { id: "i3", number: "INV-00030", client: "Oretta", client_info: { name: "Oretta" }, items: [{ product: "Pistachio Green", qty: 4, price: 64, total: 256 }], subtotal: 256, total: 256, note: null, created_by: "demo@malakandsons.com", created_at: daysAgo(9) },
    { id: "i4", number: "INV-00029", client: "Terroni Sud", client_info: { name: "Terroni Sud" }, items: [{ product: "Chocolate", qty: 2, price: 57, total: 114 }], subtotal: 114, total: 114, note: null, created_by: "demo@malakandsons.com", created_at: daysAgo(21) },
  ],
  payments: [
    { id: "pm1", client: "Oretta", amount: 256, method: "e-transfer", note: "INV-00030", created_by: "demo@malakandsons.com", created_at: daysAgo(4) },
    { id: "pm2", client: "Terroni Sud", amount: 100, method: "cheque", note: "partial", created_by: "demo@malakandsons.com", created_at: daysAgo(2) },
  ],
  orders: [
    { id: "o1", client: "Piano Piano", items: [{ product: "Vanilla Tahiti", bins: 2 }, { product: "Lemon", bins: 1 }], status: "pending", invoice_number: null, note: "Need it Friday.", created_at: hoursAgo(9) },
    { id: "o2", client: "Giulietta", items: [{ product: "Pistachio Green", bins: 1 }], status: "invoiced", invoice_number: "INV-00028", note: null, created_at: daysAgo(12) },
  ],
});

const load = (): Store => {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Store;
  } catch {
    /* corrupted demo storage — reseed */
  }
  const fresh = seed();
  save(fresh);
  return fresh;
};

const save = (store: Store) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* private mode: keep in memory only */
  }
};

const compare = (a: unknown, b: unknown): number => {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a ?? "").localeCompare(String(b ?? ""));
};

const apply = (rows: Row[], opts?: QueryOptions): Row[] => {
  let out = rows;
  if (opts?.eq) {
    out = out.filter((r) => Object.entries(opts.eq ?? {}).every(([k, v]) => r[k] === v));
  }
  if (opts?.order) {
    const { column, ascending = true } = opts.order;
    out = [...out].sort((a, b) => (ascending ? 1 : -1) * compare(a[column], b[column]));
  }
  if (opts?.limit) out = out.slice(0, opts.limit);
  return out;
};

let store = load();

export const demoBackend: Backend = {
  async list(tableName: TableName, opts?: QueryOptions) {
    return apply(store[tableName] ?? [], opts).map((r) => ({ ...r })) as never[];
  },

  async first(tableName: TableName, opts?: QueryOptions) {
    const rows = apply(store[tableName] ?? [], { ...opts, limit: 1 });
    return (rows[0] ? { ...rows[0] } : null) as never;
  },

  async insert(tableName: TableName, row) {
    const rows = (Array.isArray(row) ? row : [row]) as Row[];
    const created = rows.map((r) => ({ id: r.id ?? uid(tableName), created_at: r.created_at ?? new Date().toISOString(), ...r }));
    store[tableName] = [...(store[tableName] ?? []), ...created];
    save(store);
    return created as never[];
  },

  async update(tableName: TableName, id: string | number, patch) {
    store[tableName] = (store[tableName] ?? []).map((r) => (String(r.id) === String(id) ? { ...r, ...patch } : r));
    save(store);
  },

  async remove(tableName: TableName, id: string | number) {
    store[tableName] = (store[tableName] ?? []).filter((r) => String(r.id) !== String(id));
    save(store);
  },
};

export const resetDemo = (): void => {
  store = seed();
  save(store);
};

export type DemoStore = Store;
