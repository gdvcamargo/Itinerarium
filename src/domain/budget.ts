import { defaultMode, estimateLeg } from './geo';
import { addDays, toBRL } from './money';
import type { Category, Leg, Money, RateRow, ScenarioId, Split, Status, Stop, Trip } from './types';

// ---------------- agenda ----------------

export interface ScheduledStop extends Stop {
  index: number;
  /** primeiro dia (1-based) na cidade */
  dayStart: number;
  /** último dia em que se dorme na cidade (dayStart + nights - 1) */
  dayEnd: number;
  /** dias cobrados de comida/transporte local (última parada ganha o dia de partida) */
  days: number;
  arrive: string;
  depart: string;
}

export function schedule(trip: Trip): ScheduledStop[] {
  let day = 1;
  const last = trip.stops.length - 1;
  return trip.stops.map((s, index) => {
    const nights = Math.max(0, s.nights);
    const out: ScheduledStop = {
      ...s,
      index,
      dayStart: day,
      dayEnd: day + Math.max(nights, 1) - 1,
      days: nights + (index === last ? 1 : 0),
      arrive: addDays(trip.startDate, day - 1),
      depart: addDays(trip.startDate, day - 1 + nights),
    };
    day += nights;
    return out;
  });
}

export function totalDays(trip: Trip): number {
  return trip.stops.reduce((n, s) => n + Math.max(0, s.nights), 0) + (trip.stops.length ? 1 : 0);
}

export function endDate(trip: Trip): string {
  return addDays(trip.startDate, Math.max(0, totalDays(trip) - 1));
}

/** Parada em que o viajante está num dado dia (no dia de troca, vale a cidade de chegada). */
export function stopForDay(sched: ScheduledStop[], day: number): ScheduledStop | undefined {
  for (let i = sched.length - 1; i >= 0; i--) if (day >= sched[i].dayStart) return sched[i];
  return sched[0];
}

// ---------------- trechos ----------------

export const legKey = (a: string, b: string) => `${a}>${b}`;

export interface ResolvedLeg extends Leg {
  key: string;
  from: Stop;
  to: Stop;
  /** preço por pessoa */
  perPerson: Money;
  durationH: number;
  estimated: boolean;
  international: boolean;
}

export function resolveLegs(trip: Trip, scenario: ScenarioId = trip.scenario): ResolvedLeg[] {
  const out: ResolvedLeg[] = [];
  for (let i = 0; i < trip.stops.length - 1; i++) {
    const from = trip.stops[i];
    const to = trip.stops[i + 1];
    const key = legKey(from.id, to.id);
    const leg: Leg = trip.legs[key] ?? { mode: defaultMode(from, to), status: 'estimated' };
    const est = estimateLeg(from, to, leg.mode, scenario);
    out.push({
      ...leg,
      key,
      from,
      to,
      perPerson: leg.price ?? { amount: est.amount, currency: est.currency },
      durationH: leg.durationH ?? est.durationH,
      estimated: !leg.price,
      international: from.country !== to.country,
    });
  }
  return out;
}

// ---------------- linhas de orçamento ----------------

export type LineKind = 'auto' | 'leg' | 'flight' | 'place' | 'expense' | 'shop' | 'contingency';

export interface BudgetLine {
  id: string;
  kind: LineKind;
  category: Category;
  label: string;
  country?: string;
  stopId?: string;
  /** dia (1..N); 0 = antes da viagem */
  day: number;
  /** quantos dias o custo se espalha (para a curva acumulada) */
  span: number;
  brl: number;
  /** travelerId -> BRL */
  share: Record<string, number>;
  status: Status;
  paidBRL: number;
  refId?: string;
}

export function splitShares(trip: Trip, split: Split, brl: number): Record<string, number> {
  const ids = trip.travelers.map((t) => t.id);
  const out: Record<string, number> = Object.fromEntries(ids.map((id) => [id, 0]));
  if (!ids.length) return out;
  if (split.kind === 'individual' && ids.includes(split.travelerId)) {
    out[split.travelerId] = brl;
    return out;
  }
  if (split.kind === 'custom') {
    const total = ids.reduce((s, id) => s + Math.max(0, split.weights[id] ?? 0), 0);
    if (total > 0) {
      for (const id of ids) out[id] = (brl * Math.max(0, split.weights[id] ?? 0)) / total;
      return out;
    }
  }
  for (const id of ids) out[id] = brl / ids.length;
  return out;
}

const FALLBACK_RATE: Record<ScenarioId, RateRow> = {
  eco: { currency: 'USD', lodging: 40, food: 18, local: 5 },
  real: { currency: 'USD', lodging: 65, food: 28, local: 8 },
  cons: { currency: 'USD', lodging: 95, food: 40, local: 12 },
};

export function rateFor(trip: Trip, country: string, scenario: ScenarioId): RateRow {
  return trip.rateTables[country]?.[scenario] ?? FALLBACK_RATE[scenario];
}

export interface Budget {
  lines: BudgetLine[];
  total: number;
  byTraveler: Record<string, number>;
  paid: number;
  booked: number;
  /** soma de pontos turísticos marcados como "ideia" (fora do orçamento) */
  ideas: number;
  days: number;
  scenario: ScenarioId;
}

export function computeBudget(trip: Trip, scenario: ScenarioId = trip.scenario): Budget {
  const rates = trip.rates;
  const n = trip.travelers.length || 1;
  const sched = schedule(trip);
  const byId = new Map(sched.map((s) => [s.id, s]));
  const lines: BudgetLine[] = [];
  const shared: Split = { kind: 'shared' };

  const push = (l: Omit<BudgetLine, 'share' | 'paidBRL'> & { split?: Split; paidBRL?: number }) => {
    const { split, ...rest } = l;
    lines.push({
      ...rest,
      share: splitShares(trip, split ?? shared, l.brl),
      paidBRL: l.paidBRL ?? (l.status === 'paid' ? l.brl : 0),
    });
  };

  // 1. passagens internacionais (por viajante): ida e volta, compradas antes da viagem (dia 0)
  const firstStop = trip.stops[0];
  const lastStop = trip.stops[trip.stops.length - 1];
  for (const t of trip.travelers) {
    const trips = [
      { id: `flight:${t.id}`, label: `Ida — ${t.name}: ${t.home.name} → ${firstStop?.name ?? '…'}`, amount: t.intlFlight[scenario], status: t.intlFlightStatus },
      { id: `flight-back:${t.id}`, label: `Volta — ${t.name}: ${lastStop?.name ?? '…'} → ${t.home.name}`, amount: t.returnFlight?.[scenario], status: t.returnFlightStatus ?? t.intlFlightStatus },
    ];
    for (const f of trips) {
      push({
        id: f.id,
        kind: 'flight',
        category: 'flight',
        label: f.label,
        day: 0,
        span: 1,
        brl: toBRL({ amount: f.amount ?? 0, currency: t.currency }, rates),
        status: f.status,
        split: { kind: 'individual', travelerId: t.id },
        refId: t.id,
      });
    }
  }

  // 2. custos automáticos por parada (diárias × noites)
  for (const s of sched) {
    const r = rateFor(trip, s.country, scenario);
    const lodging = toBRL({ amount: r.lodging * s.nights, currency: r.currency }, rates);
    const food = toBRL({ amount: r.food * s.days * n, currency: r.currency }, rates);
    const local = toBRL({ amount: r.local * s.days * n, currency: r.currency }, rates);
    const base = { kind: 'auto' as const, country: s.country, stopId: s.id, day: s.dayStart, status: 'estimated' as Status };
    if (lodging > 0)
      push({ ...base, id: `auto:lodging:${s.id}`, category: 'lodging', label: `Hospedagem ${s.name} (${s.nights} noites)`, span: Math.max(1, s.nights), brl: lodging });
    if (food > 0)
      push({ ...base, id: `auto:food:${s.id}`, category: 'food', label: `Comida ${s.name} (${s.days} dias)`, span: Math.max(1, s.days), brl: food });
    if (local > 0)
      push({ ...base, id: `auto:local:${s.id}`, category: 'transport', label: `Transporte local ${s.name}`, span: Math.max(1, s.days), brl: local });
  }

  // 3. trechos entre cidades
  for (const leg of resolveLegs(trip, scenario)) {
    const brl = toBRL({ amount: leg.perPerson.amount * n, currency: leg.perPerson.currency }, rates);
    const to = byId.get(leg.to.id);
    push({
      id: `leg:${leg.key}`,
      kind: 'leg',
      category: leg.international ? 'flight' : 'transport',
      label: `${leg.from.name} → ${leg.to.name}`,
      country: leg.from.country,
      stopId: leg.from.id,
      day: to?.dayStart ?? 1,
      span: 1,
      brl,
      status: leg.status,
      refId: leg.key,
    });
  }

  // 4. pontos turísticos (ingressos por pessoa × viajantes)
  let ideas = 0;
  for (const p of trip.places) {
    const s = byId.get(p.stopId);
    const brl = toBRL({ amount: p.price.amount * n, currency: p.price.currency }, rates);
    if (p.status === 'idea') {
      ideas += brl;
      continue;
    }
    if (brl <= 0) continue;
    push({
      id: `place:${p.id}`,
      kind: 'place',
      category: 'tickets',
      label: p.name,
      country: s?.country,
      stopId: p.stopId,
      day: p.day ?? s?.dayStart ?? 1,
      span: 1,
      brl,
      status: p.status === 'done' ? 'paid' : 'estimated',
      refId: p.id,
    });
  }

  // base para a reserva de imprevistos (antes das despesas manuais/compras)
  const reserveBase = lines.filter((l) => l.kind === 'auto' || l.kind === 'leg' || l.kind === 'place');

  // 5. despesas manuais
  for (const e of trip.expenses) {
    const s = e.stopId ? byId.get(e.stopId) : undefined;
    const est = toBRL({ amount: e.qty * e.unit.amount, currency: e.unit.currency }, rates);
    const real = e.actual != null ? toBRL({ amount: e.actual, currency: e.unit.currency }, rates) : undefined;
    const brl = real ?? est;
    push({
      id: `exp:${e.id}`,
      kind: 'expense',
      category: e.category,
      label: e.description,
      country: s?.country,
      stopId: e.stopId,
      day: s?.dayStart ?? 0,
      span: 1,
      brl,
      status: e.status,
      split: e.split,
      refId: e.id,
    });
  }

  // 6. compras
  for (const it of trip.shop) {
    const s = it.stopId ? byId.get(it.stopId) : undefined;
    push({
      id: `shop:${it.id}`,
      kind: 'shop',
      category: 'shopping',
      label: it.name,
      country: s?.country,
      stopId: it.stopId,
      day: s?.dayStart ?? totalDays(trip),
      span: 1,
      brl: toBRL(it.price, rates),
      status: it.bought ? 'paid' : 'estimated',
      split: { kind: 'individual', travelerId: it.travelerId },
      refId: it.id,
    });
  }

  // 7. reserva de imprevistos: % sobre custos variáveis da viagem, proporcional à parte de cada um
  if (trip.contingencyPct > 0 && reserveBase.length) {
    const pct = trip.contingencyPct / 100;
    const weights: Record<string, number> = {};
    let baseTotal = 0;
    for (const l of reserveBase) {
      baseTotal += l.brl;
      for (const [id, v] of Object.entries(l.share)) weights[id] = (weights[id] ?? 0) + v;
    }
    push({
      id: 'contingency',
      kind: 'contingency',
      category: 'contingency',
      label: `Reserva de imprevistos (${trip.contingencyPct}%)`,
      day: 1,
      span: Math.max(1, totalDays(trip)),
      brl: baseTotal * pct,
      status: 'estimated',
      split: { kind: 'custom', weights },
    });
  }

  const byTraveler: Record<string, number> = Object.fromEntries(trip.travelers.map((t) => [t.id, 0]));
  let total = 0,
    paid = 0,
    booked = 0;
  for (const l of lines) {
    total += l.brl;
    paid += l.paidBRL;
    if (l.status === 'booked') booked += l.brl;
    for (const [id, v] of Object.entries(l.share)) byTraveler[id] = (byTraveler[id] ?? 0) + v;
  }

  return { lines, total, byTraveler, paid, booked, ideas, days: totalDays(trip), scenario };
}
