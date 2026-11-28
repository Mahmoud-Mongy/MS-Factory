const NF0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const NF2 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const NFQ = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

export const money = (v: number | null | undefined, currency = "EGP"): string =>
  `${NF0.format(Math.round(Number(v ?? 0)))} ${currency}`;

export const money2 = (v: number | null | undefined): string => NF2.format(Number(v ?? 0));

export const compact = (v: number | null | undefined): string => {
  const n = Number(v ?? 0);
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${NFQ.format(n / 1_000_000)}M`;
  if (abs >= 10_000) return `${NF0.format(Math.round(n / 1000))}k`;
  return NF0.format(Math.round(n));
};

export const qty = (v: number | null | undefined): string => NFQ.format(Number(v ?? 0));

export const pct = (v: number | null | undefined): string => `${NFQ.format(Number(v ?? 0))}%`;

export const day = (iso: string | null | undefined): string => (iso ? iso.slice(0, 10) : "—");

export const monthKey = (iso: string): string => iso.slice(0, 7);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const monthLabel = (key: string): string => {
  const [y, m] = key.split("-");
  return `${MONTHS[Number(m) - 1]} ${y}`;
};

export const todayISO = (): string => new Date().toISOString().slice(0, 10);

export const startOfMonth = (key: string): string => `${key}-01`;

export const endOfMonth = (key: string): string => {
  const [y, m] = key.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${key}-${String(last).padStart(2, "0")}`;
};

export const addMonths = (key: string, delta: number): string => {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

export const daysBetween = (a: string, b: string): number =>
  Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86_400_000);

export const initials = (name: string): string =>
  name
    .replace(/[^\p{L}\p{N} ]/gu, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
