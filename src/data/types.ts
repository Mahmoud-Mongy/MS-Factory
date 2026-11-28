export type Category = "Gelato" | "Sorbet" | "Base";

export type StepKind = "weigh" | "action" | "temp" | "check" | "timer";

export interface Step {
  id: string;
  t: StepKind;
  /** weigh */
  ing?: string;
  amt?: number;
  unit?: string;
  /** action | temp | check | timer */
  text?: string;
  target?: string;
  items?: string[];
  minutes?: number;
  note?: string;
}

export interface Recipe {
  id: string;
  name: string;
  category: Category;
  steps: Step[];
  updated_at?: string | null;
}

export interface Batch {
  id: string;
  batch_num: string;
  recipe_name: string;
  employee_name: string | null;
  factor: number;
  start_time: string;
  end_time: string | null;
  status: "running" | "completed";
}

export interface BreakSpan {
  start: number;
  end?: number;
}

export interface Punch {
  id: string;
  emp_id: string;
  emp_name: string;
  clock_in: string;
  clock_out: string | null;
  breaks: BreakSpan[];
  lunches: BreakSpan[];
  in_lat: number | null;
  in_lng: number | null;
  in_dist: number | null;
  out_lat: number | null;
  out_lng: number | null;
  out_dist: number | null;
  geo_flag: boolean;
}

export interface Employee {
  id: string;
  emp_id: string;
  name: string;
}

export interface ScheduleRow {
  id: string;
  day: string;
  recipe_name: string;
  qty: number;
}

export interface StockMove {
  id: string;
  product: string;
  delta: number;
  reason: string;
  batch_num: string | null;
  client: string | null;
  note: string | null;
  employee: string | null;
  invoice_number?: string | null;
  status?: string | null;
  created_at: string;
}

export interface Material {
  id: string;
  name: string;
  unit: string;
  threshold: number;
  category: string | null;
}

export interface Item {
  id: string;
  material: string;
  supplier: string | null;
  brand: string | null;
  product: string | null;
  pack_qty: number | null;
  pack_unit: string | null;
  base_unit: string | null;
  pack_in_base: number | null;
  price: number | null;
  par_packs: number | null;
  item_type: string | null;
  notes: string | null;
  is_primary: boolean | null;
  active: boolean | null;
}

export interface MaterialMove {
  id: string;
  material: string;
  delta: number;
  unit: string | null;
  reason: string;
  batch_num: string | null;
  supplier: string | null;
  note: string | null;
  employee: string | null;
  item_id: string | null;
  packs: number | null;
  created_at: string;
}

export interface Client {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  portal_id: string | null;
  address: string | null;
  prices: Record<string, number> | null;
}

export interface InvoiceLine {
  product: string;
  qty: number;
  price: number;
  total: number;
}

export interface Invoice {
  id: string;
  number: string;
  client: string;
  client_info: { name?: string; address?: string; phone?: string; email?: string } | null;
  items: InvoiceLine[];
  subtotal: number;
  total: number;
  note: string | null;
  created_by: string | null;
  created_at: string;
}

export interface Payment {
  id: string;
  client: string;
  amount: number;
  method: string | null;
  note: string | null;
  created_by: string | null;
  created_at: string;
}

export interface OrderItem {
  product: string;
  bins: number;
}

export interface Order {
  id: string;
  client: string;
  items: OrderItem[];
  status: "pending" | "invoiced" | "cancelled";
  invoice_number: string | null;
  note: string | null;
  created_at: string;
}

export interface Product {
  id: string;
  name: string;
  category: Category;
  active: boolean;
}

export interface Business {
  id: number;
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  pay_etransfer: string | null;
  pay_bank: string | null;
  pay_cheque: string | null;
  pay_note: string | null;
  pay_card_on: boolean;
  geo_on: boolean;
  geo_lat: number | null;
  geo_lng: number | null;
  geo_radius_m: number;
}

export interface Admin {
  email: string;
}

export interface Schema {
  recipes: Recipe;
  batches: Batch;
  punches: Punch;
  employees: Employee;
  schedule: ScheduleRow;
  stock_moves: StockMove;
  materials: Material;
  items: Item;
  material_moves: MaterialMove;
  clients: Client;
  invoices: Invoice;
  payments: Payment;
  orders: Order;
  products: Product;
  business: Business;
  admins: Admin;
}

export type TableName = keyof Schema;
