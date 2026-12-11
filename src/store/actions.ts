import { nanoid } from 'nanoid';
import { COUNTRIES } from '../domain/geo';
import { today } from '../domain/money';
import type { ChecklistItem, Deposit, Expense, Leg, Place, ShopItem, Stop, Traveler, Trip } from '../domain/types';
import { useTrip } from './useTrip';

const up = (fn: (t: Trip) => void, merge?: string) => useTrip.getState().update(fn, merge ? { merge } : undefined);

// ---------- paradas ----------

export function addStop(city: { name: string; country: string; lat: number; lng: number }, opts: { afterId?: string; nights?: number } = {}): string {
  const id = nanoid(8);
  up((t) => {
    const stop: Stop = { id, name: city.name, country: city.country || 'XX', lat: city.lat, lng: city.lng, nights: opts.nights ?? 2 };
    const idx = opts.afterId ? t.stops.findIndex((s) => s.id === opts.afterId) : -1;
    if (idx >= 0) t.stops.splice(idx + 1, 0, stop);
    else t.stops.push(stop);
  });
  return id;
}

export function removeStop(id: string) {
  up((t) => {
    t.stops = t.stops.filter((s) => s.id !== id);
    t.places = t.places.filter((p) => p.stopId !== id);
    for (const it of t.shop) if (it.stopId === id) delete it.stopId;
    for (const e of t.expenses) if (e.stopId === id) delete e.stopId;
    for (const k of Object.keys(t.legs)) if (k.split('>').includes(id)) delete t.legs[k];
  });
}

export function moveStop(fromIndex: number, toIndex: number) {
  up((t) => {
    const [s] = t.stops.splice(fromIndex, 1);
    t.stops.splice(toIndex, 0, s);
  });
}

export function updateStop(id: string, patch: Partial<Stop>, merge?: string) {
  up((t) => {
    const s = t.stops.find((x) => x.id === id);
    if (s) Object.assign(s, patch);
  }, merge);
}

export function setLeg(key: string, base: Leg, patch: Partial<Leg>) {
  up((t) => {
    const next = { ...base, ...(t.legs[key] ?? {}), ...patch };
    // undefined explícito remove o preço manual (volta para estimativa)
    if ('price' in patch && patch.price === undefined) delete next.price;
    if ('durationH' in patch && patch.durationH === undefined) delete next.durationH;
    t.legs[key] = next;
  });
}

// ---------- pontos turísticos ----------

export function addPlace(p: Omit<Place, 'id'>): string {
  const id = nanoid(8);
  up((t) => {
    t.places.push({ ...p, id });
  });
  return id;
}
export function updatePlace(id: string, patch: Partial<Place>) {
  up((t) => {
    const p = t.places.find((x) => x.id === id);
    if (p) Object.assign(p, patch);
  });
}
export function removePlace(id: string) {
  up((t) => {
    t.places = t.places.filter((p) => p.id !== id);
  });
}

// ---------- despesas ----------

export function addExpense(e: Omit<Expense, 'id' | 'source' | 'updatedAt'>) {
  up((t) => {
    t.expenses.push({ ...e, id: nanoid(8), source: 'manual', updatedAt: today() });
  });
}
export function updateExpense(id: string, patch: Partial<Expense>) {
  up((t) => {
    const e = t.expenses.find((x) => x.id === id);
    if (e) Object.assign(e, patch, { source: 'manual', updatedAt: today() });
  });
}
export function removeExpense(id: string) {
  up((t) => {
    t.expenses = t.expenses.filter((e) => e.id !== id);
  });
}

// ---------- compras ----------

export function addShop(it: Omit<ShopItem, 'id'>) {
  up((t) => {
    t.shop.push({ ...it, id: nanoid(8) });
  });
}
export function updateShop(id: string, patch: Partial<ShopItem>) {
  up((t) => {
    const it = t.shop.find((x) => x.id === id);
    if (it) Object.assign(it, patch);
  });
}
export function removeShop(id: string) {
  up((t) => {
    t.shop = t.shop.filter((x) => x.id !== id);
  });
}

// ---------- checklist ----------

export function addCheck(text: string, travelerId?: string) {
  up((t) => {
    t.checklist.push({ id: nanoid(8), text, done: false, travelerId });
  });
}
export function updateCheck(id: string, patch: Partial<ChecklistItem>) {
  up((t) => {
    const c = t.checklist.find((x) => x.id === id);
    if (c) Object.assign(c, patch);
  });
}
export function removeCheck(id: string) {
  up((t) => {
    t.checklist = t.checklist.filter((x) => x.id !== id);
  });
}

// ---------- poupança ----------

export function addDeposit(d: Omit<Deposit, 'id'>) {
  up((t) => {
    t.savings.deposits.push({ ...d, id: nanoid(8) });
  });
}
export function removeDeposit(id: string) {
  up((t) => {
    t.savings.deposits = t.savings.deposits.filter((x) => x.id !== id);
  });
}

// ---------- viajantes ----------

const PALETTE = ['#d28e05', '#338ced', '#e76624', '#9887ef', '#0aac23'];

export function addTraveler() {
  up((t) => {
    const n = t.travelers.length;
    const tr: Traveler = {
      id: nanoid(8),
      name: `Viajante ${n + 1}`,
      currency: 'BRL',
      color: PALETTE[n % PALETTE.length],
      home: { name: 'São Paulo (GRU)', lat: -23.4356, lng: -46.4731 },
      intlFlight: { eco: 3300, real: 3800, cons: 4500 },
      intlFlightStatus: 'estimated',
      returnFlight: { eco: 3200, real: 3700, cons: 4500 },
      returnFlightStatus: 'estimated',
    };
    t.travelers.push(tr);
  });
}
export function updateTraveler(id: string, patch: Partial<Traveler>) {
  up((t) => {
    const tr = t.travelers.find((x) => x.id === id);
    if (tr) Object.assign(tr, patch);
  });
}
export function removeTraveler(id: string) {
  up((t) => {
    if (t.travelers.length <= 1) return;
    t.travelers = t.travelers.filter((x) => x.id !== id);
    const fallback = t.travelers[0].id;
    for (const it of t.shop) if (it.travelerId === id) it.travelerId = fallback;
    for (const e of t.expenses) {
      if (e.split.kind === 'individual' && e.split.travelerId === id) e.split = { kind: 'shared' };
      if (e.split.kind === 'custom') delete e.split.weights[id];
    }
    t.savings.deposits = t.savings.deposits.filter((d) => d.travelerId !== id);
  });
}

export const knownCountries = Object.entries(COUNTRIES).map(([code, c]) => ({ code, name: c.name }));
