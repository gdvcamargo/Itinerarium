import { useEffect, useRef, useState } from 'react';
import { CURRENCIES, type Currency, type Money } from '../domain/types';
import { fmtNum } from '../domain/money';

/** Campo numérico que aceita "1.234,5" ou "1234.5" e confirma no blur/Enter. */
export function NumField({
  value,
  onChange,
  className = '',
  min,
  step,
  label,
  digits = 2,
  width,
}: {
  value: number;
  onChange: (n: number) => void;
  className?: string;
  min?: number;
  step?: number;
  label?: string;
  digits?: number;
  width?: number;
}) {
  const show = (v: number) => (Number.isFinite(v) ? fmtNum(v, Number.isInteger(v) ? 0 : digits) : '');
  const [text, setText] = useState(show(value));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(show(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  const commit = () => {
    const n = parseNum(text);
    if (n == null) return setText(show(value));
    const v = min != null ? Math.max(min, n) : n;
    if (v !== value) onChange(v);
    setText(show(v));
  };
  return (
    <input
      className={`in num ${className}`}
      inputMode="decimal"
      aria-label={label}
      value={text}
      step={step}
      style={width ? { width } : undefined}
      onFocus={(e) => {
        focused.current = true;
        e.currentTarget.select();
      }}
      onBlur={() => {
        focused.current = false;
        commit();
      }}
      onChange={(e) => setText(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        if (e.key === 'Escape') {
          setText(show(value));
          (e.target as HTMLInputElement).blur();
        }
      }}
    />
  );
}

export function parseNum(s: string): number | null {
  const t = s.trim().replace(/[^\d,.-]/g, '');
  if (!t) return 0;
  // "1.234,56" (pt-BR) ou "1,234.56" (en) ou "1234.56"
  let norm = t;
  const lastComma = t.lastIndexOf(',');
  const lastDot = t.lastIndexOf('.');
  if (lastComma > lastDot) norm = t.replace(/\./g, '').replace(',', '.');
  else if (lastDot > lastComma && lastComma >= 0) norm = t.replace(/,/g, '');
  else if (lastDot >= 0 && /^\d{1,3}(\.\d{3})+$/.test(t)) norm = t.replace(/\./g, '');
  const n = Number(norm);
  return Number.isFinite(n) ? n : null;
}

/** Texto que confirma no blur/Enter (um passo de desfazer por edição). */
export function TextField({
  value,
  onChange,
  className = '',
  placeholder,
  label,
}: {
  value: string;
  onChange: (s: string) => void;
  className?: string;
  placeholder?: string;
  label?: string;
}) {
  const [text, setText] = useState(value);
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(value);
  }, [value]);
  return (
    <input
      className={`in ${className}`}
      value={text}
      placeholder={placeholder}
      aria-label={label ?? placeholder}
      onFocus={() => (focused.current = true)}
      onBlur={() => {
        focused.current = false;
        if (text !== value) onChange(text);
      }}
      onChange={(e) => setText(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
    />
  );
}

export function CurrencySelect({ value, onChange, label = 'Moeda' }: { value: Currency; onChange: (c: Currency) => void; label?: string }) {
  return (
    <select className="in" aria-label={label} value={value} onChange={(e) => onChange(e.target.value as Currency)}>
      {CURRENCIES.map((c) => (
        <option key={c} value={c}>
          {c}
        </option>
      ))}
    </select>
  );
}

export function MoneyField({ value, onChange, label }: { value: Money; onChange: (m: Money) => void; label?: string }) {
  return (
    <div className="money">
      <NumField value={value.amount} min={0} label={label} onChange={(amount) => onChange({ ...value, amount })} />
      <CurrencySelect value={value.currency} onChange={(currency) => onChange({ ...value, currency })} />
    </div>
  );
}

export function Seg<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { id: T; label: React.ReactNode; title?: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === value} title={o.title} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
