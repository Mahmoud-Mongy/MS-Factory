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
    title: "Overview",
    items: [
      { to: "/", label: "Dashboard", icon: "home" },
      { to: "/summary", label: "Summary", icon: "chart" },
    ],
  },
  {
    title: "Production",
    items: [
      { to: "/work-orders", label: "Work orders", icon: "flask" },
      { to: "/items", label: "Items", icon: "grid" },
    ],
  },
  {
    title: "Inventory",
    items: [
      { to: "/stock", label: "Stock on hand", icon: "box" },
      { to: "/movements", label: "Movements", icon: "download" },
    ],
  },
  {
    title: "Trade",
    items: [
      { to: "/invoices", label: "Invoices", icon: "receipt" },
      { to: "/payments", label: "Payments", icon: "wallet" },
      { to: "/contacts", label: "Customers & suppliers", icon: "users" },
    ],
  },
  {
    title: "Books",
    items: [
      { to: "/reports", label: "Reports", icon: "chart" },
      { to: "/accounts", label: "Chart of accounts", icon: "file" },
    ],
  },
  {
    title: "Company",
    items: [{ to: "/settings", label: "Settings", icon: "settings", adminOnly: true }],
  },
];

export const TABS: NavItem[] = [
  { to: "/", label: "Home", icon: "home" },
  { to: "/work-orders", label: "Orders", icon: "flask" },
  { to: "/stock", label: "Stock", icon: "box" },
  { to: "/invoices", label: "Invoices", icon: "receipt" },
];

const TITLES: { pattern: string; title: string; eyebrow?: string }[] = [
  { pattern: "/", title: "Dashboard", eyebrow: "Overview" },
  { pattern: "/summary", title: "Summary", eyebrow: "Overview" },
  { pattern: "/work-orders", title: "Work orders", eyebrow: "Production" },
  { pattern: "/work-orders/:id", title: "Work order", eyebrow: "Production" },
  { pattern: "/items", title: "Items", eyebrow: "Production" },
  { pattern: "/items/:id", title: "Item", eyebrow: "Production" },
  { pattern: "/stock", title: "Stock on hand", eyebrow: "Inventory" },
  { pattern: "/movements", title: "Movements", eyebrow: "Inventory" },
  { pattern: "/invoices", title: "Invoices", eyebrow: "Trade" },
  { pattern: "/invoices/:id", title: "Invoice", eyebrow: "Trade" },
  { pattern: "/payments", title: "Payments", eyebrow: "Trade" },
  { pattern: "/contacts", title: "Customers & suppliers", eyebrow: "Trade" },
  { pattern: "/contacts/:id", title: "Account", eyebrow: "Trade" },
  { pattern: "/reports", title: "Reports", eyebrow: "Books" },
  { pattern: "/accounts", title: "Chart of accounts", eyebrow: "Books" },
  { pattern: "/settings", title: "Settings", eyebrow: "Company" },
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
  return { title: "MS-Factory" };
};
