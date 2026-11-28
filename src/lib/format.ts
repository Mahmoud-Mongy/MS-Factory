const moneyFmt = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numFmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

export const money = (n: number | null | undefined): string => moneyFmt.format(Number(n) || 0);

export const num = (n: number | null | undefined): string => numFmt.format(Number(n) || 0);

/** "1 bin" / "2 bins" — counts are always shown in Latin digits. */
export const plural = (n: number, one: string, many = `${one}s`): string =>
  `${num(n)} ${n === 1 ? one : many}`;

export const round1 = (n: number): number => Math.round((n + Number.EPSILON) * 10) / 10;

export const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

export const pct = (part: number, total: number): number =>
  total <= 0 ? 0 : Math.round((part / total) * 100);

export const initials = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

/** Local calendar day key, e.g. 2026-11-28 (never shifts across time zones). */
export const dayKey = (value: number | string | Date): string => {
  const d = value instanceof Date ? value : new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const fmtDate = (value: number | string | Date): string =>
  new Date(value).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });

export const fmtDateTime = (value: number | string | Date): string =>
  new Date(value).toLocaleString("en-CA", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

export const fmtTime = (value: number | string | Date): string =>
  new Date(value).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" });

export const fmtDur = (ms: number): string => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}m`;
};

export const clockHMS = (ms: number): string => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
};

export const relDay = (value: number | string | Date): string => {
  const diff = Math.round(
    (new Date(dayKey(Date.now())).getTime() - new Date(dayKey(value)).getTime()) / 86_400_000,
  );
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  if (diff === -1) return "Tomorrow";
  return fmtDate(value);
};

export const ageDays = (value: number | string | Date): number =>
  Math.floor((Date.now() - new Date(value).getTime()) / 86_400_000);
