import { Icon } from "./Icon";

export function NumberField({
  value,
  onChange,
  min = 0,
  max,
  step = 1,
  suffix,
  placeholder,
  ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  placeholder?: string;
  ariaLabel?: string;
}) {
  const current = Number.parseFloat(value);
  const bump = (dir: 1 | -1) => {
    const base = Number.isFinite(current) ? current : 0;
    const next = Math.min(max ?? Number.POSITIVE_INFINITY, Math.max(min, base + dir * step));
    onChange(String(Math.round(next * 100) / 100));
  };

  return (
    <div className="numfield">
      <button type="button" className="numfield__btn" onClick={() => bump(-1)} aria-label="Decrease" disabled={Number.isFinite(current) && current <= min}>
        <Icon name="minus" size={18} />
      </button>
      <div className="numfield__box">
        <input
          className="numfield__input"
          inputMode="decimal"
          type="number"
          value={value}
          placeholder={placeholder}
          aria-label={ariaLabel}
          step={step}
          min={min}
          max={max}
          onChange={(e) => onChange(e.target.value)}
        />
        {suffix && <span className="numfield__suffix">{suffix}</span>}
      </div>
      <button type="button" className="numfield__btn" onClick={() => bump(1)} aria-label="Increase" disabled={max != null && Number.isFinite(current) && current >= max}>
        <Icon name="plus" size={18} />
      </button>
    </div>
  );
}
