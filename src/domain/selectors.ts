import { computeBudget, type Budget, type BudgetLine } from './budget';
import { countryName } from './geo';
import { fromBRL, monthsBetween, today } from './money';
import { CATEGORY_LABEL, SCENARIOS, type Category, type ScenarioId, type Status, type Trip } from './types';

export function sumBy<K extends string>(lines: BudgetLine[], key: (l: BudgetLine) => K | undefined): Map<K, number> {
  const m = new Map<K, number>();
  for (const l of lines) {
    const k = key(l);
    if (k == null) continue;
    m.set(k, (m.get(k) ?? 0) + l.brl);
  }
  return m;
}

export function byCategory(b: Budget): { category: Category; label: string; brl: number }[] {
  return [...sumBy(b.lines, (l) => l.category)]
    .map(([category, brl]) => ({ category, label: CATEGORY_LABEL[category], brl }))
    .filter((x) => x.brl > 0.5)
    .sort((a, b) => b.brl - a.brl);
}

export function byCountry(b: Budget): { country: string; label: string; brl: number }[] {
  return [...sumBy(b.lines, (l) => l.country ?? 'INTL')]
    .map(([country, brl]) => ({ country, label: country === 'INTL' ? 'Internacional / pré-viagem' : countryName(country), brl }))
    .filter((x) => x.brl > 0.5)
    .sort((a, b) => b.brl - a.brl);
}

/** Custo por parada (cidade) e categoria. */
export function byStop(trip: Trip, b: Budget) {
  return trip.stops.map((s) => {
    const cats: Partial<Record<Category, number>> = {};
    let total = 0;
    let stay = 0; // sem compras: o custo de "estar" na cidade
    for (const l of b.lines) {
      if (l.stopId !== s.id) continue;
      cats[l.category] = (cats[l.category] ?? 0) + l.brl;
      total += l.brl;
      if (l.category !== 'shopping') stay += l.brl;
    }
    return { stop: s, cats, total, perNight: s.nights ? stay / s.nights : stay };
  });
}

/** Gasto por dia (custos espalhados pelo span) e acumulado. Índice 0 = antes da viagem. */
export function daily(b: Budget): { day: number; spend: number; cumulative: number }[] {
  const spend = new Array(b.days + 1).fill(0);
  for (const l of b.lines) {
    const span = Math.max(1, l.span);
    const per = l.brl / span;
    for (let i = 0; i < span; i++) {
      const d = Math.min(b.days, Math.max(0, l.day + i));
      spend[d] += per;
    }
  }
  let acc = 0;
  return spend.map((s, day) => ({ day, spend: s, cumulative: (acc += s) }));
}

export function statusByCategory(b: Budget) {
  const out = new Map<Category, Record<Status, number>>();
  for (const l of b.lines) {
    const row = out.get(l.category) ?? { estimated: 0, booked: 0, paid: 0 };
    row[l.status] += l.brl;
    out.set(l.category, row);
  }
  return [...out].map(([category, v]) => ({ category, label: CATEGORY_LABEL[category], ...v }));
}

export function sankey(trip: Trip, b: Budget) {
  const nodes = new Map<string, { name: string; kind: 'traveler' | 'category' | 'country' }>();
  const links = new Map<string, { source: string; target: string; value: number }>();
  const add = (source: string, target: string, value: number) => {
    if (value < 1) return;
    const k = `${source}|${target}`;
    const cur = links.get(k);
    if (cur) cur.value += value;
    else links.set(k, { source, target, value });
  };
  for (const t of trip.travelers) nodes.set(t.name, { name: t.name, kind: 'traveler' });
  for (const l of b.lines) {
    const cat = CATEGORY_LABEL[l.category];
    const country = l.country ? countryName(l.country) : 'Internacional';
    nodes.set(cat, { name: cat, kind: 'category' });
    nodes.set(country, { name: country, kind: 'country' });
    for (const t of trip.travelers) add(t.name, cat, l.share[t.id] ?? 0);
    add(cat, country, l.brl);
  }
  return { nodes: [...nodes.values()], links: [...links.values()] };
}

export function scenarioComparison(trip: Trip) {
  return SCENARIOS.map((s) => {
    const b = computeBudget(trip, s.id);
    return { id: s.id as ScenarioId, label: s.label, total: b.total, byTraveler: b.byTraveler };
  });
}

/** Meses de poupança: do início até o mês anterior à viagem. */
export function savingMonths(trip: Trip): string[] {
  const [y, m] = trip.startDate.split('-').map(Number);
  const prev = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
  return monthsBetween(trip.savings.startMonth, prev);
}

export function savingsPlan(trip: Trip, b: Budget) {
  const months = savingMonths(trip);
  const nowMonth = today().slice(0, 7);
  const remainingMonths = Math.max(1, months.filter((m) => m >= nowMonth).length);
  return trip.travelers.map((t) => {
    const target = fromBRL(b.byTraveler[t.id] ?? 0, t.currency, trip.rates);
    const deposits = trip.savings.deposits.filter((d) => d.travelerId === t.id);
    const saved = deposits.reduce((s, d) => s + d.amount, 0);
    let acc = 0;
    const series = months.map((month) => {
      acc += deposits.filter((d) => d.month === month).reduce((s, d) => s + d.amount, 0);
      return { month, cumulative: acc };
    });
    return {
      traveler: t,
      target,
      saved,
      remaining: Math.max(0, target - saved),
      monthlyNeeded: Math.max(0, target - saved) / remainingMonths,
      months,
      series,
      progress: target > 0 ? Math.min(1, saved / target) : 0,
    };
  });
}

export function monthsUntil(trip: Trip): number {
  const [y, m] = trip.startDate.split('-').map(Number);
  const [ny, nm] = today().split('-').map(Number);
  return Math.max(0, (y - ny) * 12 + (m - nm));
}
