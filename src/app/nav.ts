export interface NavItem {
  to: string;
  label: string;
  icon: string;
  adminOnly?: boolean;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export const NAV: NavSection[] = [
  {
    title: "Operations",
    items: [
      { to: "/", label: "Dashboard", icon: "home" },
      { to: "/summary", label: "Summary", icon: "chart" },
      { to: "/production", label: "Production", icon: "flask" },
      { to: "/inventory", label: "Finished stock", icon: "box" },
      { to: "/materials", label: "Raw materials", icon: "leaf" },
      { to: "/supplies", label: "Supplies", icon: "truck" },
      { to: "/schedule", label: "Schedule", icon: "calendar" },
      { to: "/timeclock", label: "Time clock", icon: "clock" },
    ],
  },
  {
    title: "Sales",
    items: [
      { to: "/clients", label: "Clients", icon: "users", adminOnly: true },
      { to: "/orders", label: "Orders", icon: "download", adminOnly: true },
      { to: "/invoices", label: "Invoices", icon: "receipt", adminOnly: true },
      { to: "/balances", label: "Balances", icon: "wallet", adminOnly: true },
      { to: "/catalog", label: "Catalog", icon: "grid", adminOnly: true },
    ],
  },
  {
    title: "Insights",
    items: [
      { to: "/reports", label: "Reports", icon: "chart" },
      { to: "/audit", label: "Audit log", icon: "file" },
    ],
  },
  {
    title: "Company",
    items: [
      { to: "/info", label: "Business info", icon: "info" },
      { to: "/admin", label: "Admin", icon: "settings", adminOnly: true },
    ],
  },
];

export const TABS: NavItem[] = [
  { to: "/", label: "Home", icon: "home" },
  { to: "/production", label: "Production", icon: "flask" },
  { to: "/inventory", label: "Stock", icon: "box" },
  { to: "/invoices", label: "Billing", icon: "receipt", adminOnly: true },
];

const TITLES: { pattern: string; title: string; eyebrow?: string }[] = [
  { pattern: "/", title: "Dashboard" },
  { pattern: "/summary", title: "Summary" },
  { pattern: "/production", title: "Production" },
  { pattern: "/production/:id", title: "Batch setup" },
  { pattern: "/production/:id/run", title: "Running batch" },
  { pattern: "/inventory", title: "Finished stock" },
  { pattern: "/inventory/history", title: "Stock movements" },
  { pattern: "/inventory/lookup", title: "Batch lookup" },
  { pattern: "/materials", title: "Raw materials" },
  { pattern: "/materials/receiving", title: "Receiving" },
  { pattern: "/materials/reorder", title: "Reorder sheet" },
  { pattern: "/materials/items", title: "Item catalog" },
  { pattern: "/materials/log", title: "Material movements" },
  { pattern: "/supplies", title: "Supplies" },
  { pattern: "/schedule", title: "Production schedule" },
  { pattern: "/timeclock", title: "Time clock" },
  { pattern: "/clients", title: "Clients" },
  { pattern: "/clients/:id", title: "Client" },
  { pattern: "/orders", title: "Client orders" },
  { pattern: "/invoices", title: "Invoices" },
  { pattern: "/invoices/new", title: "New invoice" },
  { pattern: "/invoices/:id", title: "Invoice" },
  { pattern: "/balances", title: "Balances" },
  { pattern: "/catalog", title: "Product catalog" },
  { pattern: "/reports", title: "Reports" },
  { pattern: "/audit", title: "Audit log" },
  { pattern: "/info", title: "Business info" },
  { pattern: "/admin", title: "Admin" },
  { pattern: "/admin/recipes", title: "Recipes" },
  { pattern: "/admin/recipes/:id", title: "Recipe editor" },
  { pattern: "/admin/employees", title: "Employees" },
  { pattern: "/client", title: "Client portal" },
  { pattern: "/client/order", title: "New order" },
  { pattern: "/client/orders", title: "My orders" },
];

export const titleFor = (path: string): { title: string; eyebrow?: string } => {
  for (const t of TITLES) {
    if (t.pattern === path) return { title: t.title, eyebrow: t.eyebrow };
    if (t.pattern.includes(":")) {
      const p = path.split("/").filter(Boolean);
      const q = t.pattern.split("/").filter(Boolean);
      if (p.length === q.length && q.every((seg, i) => seg.startsWith(":") || seg === p[i])) {
        return { title: t.title, eyebrow: t.eyebrow };
      }
    }
  }
  return { title: "Malak & Sons" };
};
