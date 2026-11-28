import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { Icon } from "./Icon";

export { Chips, Segmented } from "./Segmented";

/* ---------------- Button ---------------- */
type Variant = "primary" | "secondary" | "quiet" | "ghost" | "danger" | "warn";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: "sm" | "md" | "lg";
  block?: boolean;
  icon?: string;
  loading?: boolean;
}

export function Button({
  variant = "secondary",
  size = "md",
  block,
  icon,
  loading,
  className = "",
  children,
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      className={[
        "btn",
        `btn--${variant}`,
        size !== "md" ? `btn--${size}` : "",
        block ? "btn--block" : "",
        !children ? "btn--icon-only" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <span className="spinner" aria-hidden /> : icon ? <Icon name={icon} size={size === "sm" ? 16 : 18} /> : null}
      {children}
    </button>
  );
}

/* ---------------- Badge ---------------- */
type Tone = "neutral" | "green" | "amber" | "terra" | "blue" | "plum" | "danger";

export function Badge({ tone = "neutral", dot, children }: { tone?: Tone; dot?: boolean; children: ReactNode }) {
  return (
    <span className={`badge${tone !== "neutral" ? ` badge--${tone}` : ""}${dot ? " badge--dot" : ""}`}>
      {children}
    </span>
  );
}

/* ---------------- Layout blocks ---------------- */
export function PageHead({ eyebrow, title, sub, actions }: { eyebrow?: string; title: string; sub?: string; actions?: ReactNode }) {
  return (
    <header className="page-head">
      {eyebrow && <div className="page-head__eyebrow">{eyebrow}</div>}
      <div className="row row--between">
        <h1>{title}</h1>
        {actions && <div className="row">{actions}</div>}
      </div>
      {sub && <p>{sub}</p>}
    </header>
  );
}

export function Section({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section>
      {(title || action) && (
        <div className="section-head">
          {title && <h2>{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({
  label,
  value,
  sub,
  tone,
  className = "",
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: "accent" | "warn";
  className?: string;
}) {
  return (
    <div className={`stat${tone ? ` stat--${tone}` : ""} ${className}`.trim()}>
      <span className="stat__label">{label}</span>
      <span className="stat__value">{value}</span>
      {sub && <span className="stat__sub">{sub}</span>}
    </div>
  );
}

export function Tile({
  icon,
  tone,
  title,
  sub,
  onClick,
  badge,
}: {
  icon: string;
  tone?: "terra" | "blue" | "plum" | "amber";
  title: string;
  sub?: string;
  onClick: () => void;
  badge?: ReactNode;
}) {
  return (
    <button type="button" className="tile" onClick={onClick}>
      <span className={`tile__icon${tone ? ` tile__icon--${tone}` : ""}`}>
        <Icon name={icon} size={20} />
      </span>
      <span className="tile__title">
        {title} {badge}
      </span>
      {sub && <span className="tile__sub">{sub}</span>}
    </button>
  );
}

export function Empty({ icon = "info", title, text, action }: { icon?: string; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <span className="empty__icon">
        <Icon name={icon} size={24} />
      </span>
      <span className="empty__title">{title}</span>
      {text && <span className="empty__text">{text}</span>}
      {action}
    </div>
  );
}

export function Avatar({ name, tone }: { name: string; tone?: "terra" | "blue" | "plum" }) {
  const init = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
  return <span className={`avatar${tone ? ` avatar--${tone}` : ""}`}>{init || "?"}</span>;
}

export function KV({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="kv">
      <span className="kv__k">{k}</span>
      <span className="kv__v">{v}</span>
    </div>
  );
}

export function Progress({ value }: { value: number }) {
  return (
    <div className="progress" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

export function Skeleton({ h = 14, w = "100%", style }: { h?: number; w?: string | number; style?: React.CSSProperties }) {
  return <div className="skel" style={{ height: h, width: w, ...style }} />;
}

export function Banner({ tone = "warn", icon = "alert", children }: { tone?: "warn" | "danger" | "info" | "ok"; icon?: string; children: ReactNode }) {
  return (
    <div className={`banner${tone !== "warn" ? ` banner--${tone}` : ""}`}>
      <Icon name={icon} size={18} />
      <div>{children}</div>
    </div>
  );
}

/* ---------------- Form controls ---------------- */
interface FieldWrap {
  label?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  htmlFor?: string;
}

export function Field({ label, hint, error, children, htmlFor }: FieldWrap) {
  return (
    <div className="field">
      {label && (
        <label className="field__label" htmlFor={htmlFor}>
          {label}
        </label>
      )}
      {children}
      {hint && !error && <span className="field__hint">{hint}</span>}
      {error && <span className="field__error">{error}</span>}
    </div>
  );
}

export function Input({ className = "", ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`input ${className}`.trim()} {...rest} />;
}

export function Textarea({ className = "", ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`textarea ${className}`.trim()} {...rest} />;
}

export function Select({ className = "", children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`select ${className}`.trim()} {...rest}>
      {children}
    </select>
  );
}

export function SearchInput({ value, onChange, placeholder = "Search…" }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="searchbox">
      <Icon name="search" size={17} />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      {value && (
        <button type="button" className="searchbox__clear" onClick={() => onChange("")} aria-label="Clear search">
          <Icon name="close" size={14} />
        </button>
      )}
    </div>
  );
}
