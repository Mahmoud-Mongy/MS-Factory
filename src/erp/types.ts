export type InvoiceKind = "sales" | "purchase" | "sales_return" | "purchase_return";

export interface Variant {
  id: number;
  code: string;
  size: string;
  colour: string;
  barcode: string;
  item_id: number;
  is_active: boolean;
}

export interface Item {
  id: number;
  code: string;
  name: string;
  name_ar: string;
  description: string | null;
  notes: string | null;
  image_url: string | null;
  item_type: string;
  item_group_id: number | null;
  base_unit_id: number | null;
  track_inventory: boolean;
  has_variants: boolean;
  purchase_price: number;
  sale_price: number;
  tax_code_id: number | null;
  reorder_level: number;
  default_warehouse_id: number | null;
  is_active: boolean;
  variants: Variant[];
}

export interface StockRow {
  item_id: number;
  variant_id: number | null;
  item_code: string;
  item_name: string;
  item_name_ar: string;
  variant_code: string | null;
  size: string;
  colour: string;
  unit: string;
  quantity: number;
  unit_cost: number;
  value: number;
  reorder_level: number;
  warehouse_id: number;
  warehouse_name: string;
}

export interface Unit {
  id: number;
  code: string;
  name: string;
  name_ar: string;
  is_active: boolean;
}

export interface Warehouse {
  id: number;
  code: string;
  name: string;
  name_ar: string | null;
  kind: string | null;
  is_group: boolean;
  is_active: boolean;
}

export interface Contact {
  id: number;
  name: string;
  kind: "customer" | "supplier";
  email: string;
  phone: string;
  address: string;
  city: string | null;
  governorate: string | null;
  tax_number: string;
  trade_type: string | null;
  credit_limit: number;
  payment_terms_days: number;
  is_active: boolean;
}

export interface InvoiceLine {
  id: number;
  invoice_id: number;
  item_id: number | null;
  variant_id: number | null;
  description: string;
  quantity: number;
  unit_price: number;
  discount_rate: number;
  tax_rate: number;
  account_id: number | null;
  cost_amount: number;
}

export interface Invoice {
  id: number;
  kind: InvoiceKind;
  number: string;
  contact_id: number | null;
  issue_date: string;
  due_date: string | null;
  status: string;
  notes: string | null;
  currency: string;
  subtotal: number;
  discount_total: number;
  tax_total: number;
  total: number;
  amount_paid: number;
  voided_at: string | null;
  void_reason: string | null;
  return_of_id: number | null;
  journal_entry_id: number | null;
  lines: InvoiceLine[];
}

export interface PaymentAllocation {
  id: number;
  payment_id: number;
  invoice_id: number;
  amount: number;
}

export interface Payment {
  id: number;
  kind: "receive" | "pay";
  number: string;
  contact_id: number | null;
  date: string;
  amount: number;
  reference: string | null;
  bank_account_id: number | null;
  batch_key: string | null;
  reversed_at: string | null;
  allocations: PaymentAllocation[];
}

export interface VariantRef {
  id: number;
  code: string;
  size: string;
  colour: string;
}

export interface WorkOrderMaterial {
  id: number;
  work_order_id: number;
  item_id: number;
  variant_id: number | null;
  warehouse_id: number | null;
  quantity: number;
  cost_amount: number;
  notes: string | null;
}

export interface WorkOrderOutput {
  id: number;
  work_order_id: number;
  item_id: number;
  variant_id: number | null;
  warehouse_id: number | null;
  planned_quantity: number;
  produced_quantity: number;
  variant: VariantRef | null;
}

export interface WorkOrderCost {
  id: number;
  work_order_id: number;
  account_id: number | null;
  amount: number;
  notes: string | null;
}

export interface WorkOrder {
  id: number;
  number: string;
  status: string;
  item_id: number;
  variant_id: number | null;
  warehouse_id: number | null;
  quantity: number;
  produced_quantity: number;
  start_date: string | null;
  due_date: string | null;
  completed_at: string | null;
  notes: string | null;
  material_cost: number;
  unit_cost: number;
  outputs: WorkOrderOutput[];
  materials: WorkOrderMaterial[];
  costs: WorkOrderCost[];
}

export interface Movement {
  id: number;
  movement_date: string;
  kind: string;
  item_id: number | null;
  variant_id: number | null;
  warehouse_id: number | null;
  quantity: number;
  unit_cost: number;
  total_cost: number;
  source_type: string | null;
  source_id: number | null;
  reference: string | null;
  notes: string | null;
  reverses_movement_id: number | null;
  reversed_by_movement_id: number | null;
}

export interface Account {
  id: number;
  code: string;
  name: string;
  name_ar: string;
  type: "asset" | "liability" | "equity" | "income" | "expense";
  is_group: boolean;
  is_active: boolean;
  parent_id: number | null;
}

export interface JournalLine {
  id: number;
  entry_id: number;
  account_id: number;
  contact_id: number | null;
  description: string;
  debit: number;
  credit: number;
}

export interface JournalEntry {
  id: number;
  entry_date: string;
  reference: string | null;
  memo: string | null;
  source_type: string | null;
  source_id: number | null;
  lines: JournalLine[];
}

export interface Period {
  id: number;
  year: number;
  month: number;
  status: string;
}

export interface CompanySettings {
  logo?: string;
  app_name?: string;
  currency?: string;
  vat_rate?: string;
  vat_enabled?: string;
  company_name?: string;
  costing_method?: string;
  invoice_footer?: string;
  fiscal_year_start?: string;
  invoice_terms_days?: string;
}

export interface TeamMember {
  id?: number;
  full_name?: string;
  username?: string;
  email?: string;
  role?: string;
}

export interface Bootstrap {
  settings: CompanySettings;
  team: TeamMember[];
  items: Item[];
  stock: StockRow[];
  units: Unit[];
  warehouses: Warehouse[];
  contacts: Contact[];
  invoices: Invoice[];
  payments: Payment[];
  work_orders: WorkOrder[];
  movements: Movement[];
  accounts: Account[];
  journal: JournalEntry[];
  periods: Period[];
  damage_events: unknown[];
  item_groups: unknown[];
}
