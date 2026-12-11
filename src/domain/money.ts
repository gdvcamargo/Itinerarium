import type { Currency, Money, Trip } from './types';

export const CURRENCY_SYMBOL: Record<Currency, string> = {
  BRL: 'R$',
  USD: 'US$',
  CNY: '¥',
  JPY: '¥',
  EUR: '€',
  KRW: '₩',
  THB: '฿',
};

export const CURRENCY_LABEL: Record<Currency, string> = {
  BRL: 'Real',
  USD: 'Dólar',
  CNY: 'Yuan',
  JPY: 'Iene',
  EUR: 'Euro',
  KRW: 'Won',
  THB: 'Baht',
};

type Rates = Trip['rates'];

export function toBRL(m: Money, rates: Rates): number {
  if (m.currency === 'BRL') return m.amount;
  return m.amount * (rates[m.currency] ?? 0);
}

export function fromBRL(brl: number, currency: Currency, rates: Rates): number {
  if (currency === 'BRL') return brl;
  const r = rates[currency];
  return r ? brl / r : 0;
}

export function convert(m: Money, to: Currency, rates: Rates): number {
  return fromBRL(toBRL(m, rates), to, rates);
}

const fmtCache = new Map<string, Intl.NumberFormat>();
function nf(digits: number) {
  const k = String(digits);
  let f = fmtCache.get(k);
  if (!f) {
    f = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
    fmtCache.set(k, f);
  }
  return f;
}

/** Formata com símbolo; sem centavos para valores grandes ou moedas sem fração. */
export function fmt(amount: number, currency: Currency, opts: { cents?: boolean; compact?: boolean } = {}): string {
  const noFraction = currency === 'JPY' || currency === 'KRW';
  if (opts.compact && Math.abs(amount) >= 10_000) {
    return `${CURRENCY_SYMBOL[currency]} ${nf(1).format(amount / 1000)}k`;
  }
  const digits = noFraction ? 0 : opts.cents ? 2 : Math.abs(amount) >= 100 ? 0 : 2;
  return `${CURRENCY_SYMBOL[currency]} ${nf(digits).format(amount)}`;
}

export function fmtNum(n: number, digits = 0) {
  return nf(digits).format(n);
}

export function fmtPct(n: number, digits = 0) {
  return `${nf(digits).format(n * 100)}%`;
}

// ---------- datas (sempre locais, nunca toISOString para "hoje") ----------

export function parseDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function isoDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDays(s: string, n: number): string {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return isoDate(d);
}

export function today(): string {
  return isoDate(new Date());
}

const dayFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' });
const wdFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });
const monFmt = new Intl.DateTimeFormat('pt-BR', { month: 'short', year: 'numeric' });

export function fmtDay(s: string) {
  return dayFmt.format(parseDate(s)).replace('.', '');
}
const monShort = new Intl.DateTimeFormat('pt-BR', { month: 'short' });
export function fmtMonthShort(s: string) {
  return monShort.format(parseDate(s)).replace('.', '');
}
export function fmtWeekday(s: string) {
  return wdFmt.format(parseDate(s)).replace('.', '');
}
export function fmtMonth(ym: string) {
  return monFmt.format(parseDate(`${ym}-01`)).replace('.', '').replace(' de ', '/');
}

/** Meses inteiros de `from` (YYYY-MM) até `to` (YYYY-MM), inclusive. */
export function monthsBetween(from: string, to: string): string[] {
  const [fy, fm] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  const out: string[] = [];
  let y = fy,
    m = fm;
  while (y < ty || (y === ty && m <= tm)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`);
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
    if (out.length > 240) break;
  }
  return out;
}
