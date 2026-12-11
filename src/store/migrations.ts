import type { Trip } from '../domain/types';
import { createSeedTrip } from './seed';

export const CURRENT_VERSION = 1;

type Migration = (t: Record<string, unknown>) => Record<string, unknown>;

/** migrations[n] converte da versão n para n+1. */
const migrations: Record<number, Migration> = {};

/**
 * Converte qualquer versão salva para a atual e preenche campos ausentes
 * com padrões (para que dados antigos sempre carreguem).
 */
export function migrate(input: unknown): Trip {
  if (!input || typeof input !== 'object') throw new Error('Formato inválido');
  let t = input as Record<string, unknown>;
  let v = typeof t.version === 'number' ? t.version : 1;
  if (v > CURRENT_VERSION) throw new Error(`Versão ${v} é mais nova que este app (${CURRENT_VERSION})`);
  while (v < CURRENT_VERSION) {
    const m = migrations[v];
    if (m) t = m(t);
    v++;
  }
  const base = createSeedTrip();
  // metadados ausentes herdam o padrão; coleções ausentes ficam vazias (nunca dados de exemplo)
  const trip = {
    ...base,
    travelers: [],
    stops: [],
    legs: {},
    places: [],
    expenses: [],
    shop: [],
    checklist: [],
    savings: { startMonth: base.savings.startMonth, deposits: [] },
    ...t,
    version: CURRENT_VERSION,
  } as Trip;
  // garantias mínimas de forma
  trip.rates = { ...base.rates, ...(trip.rates ?? {}) };
  trip.travelers = Array.isArray(trip.travelers) ? trip.travelers : [];
  trip.stops = Array.isArray(trip.stops) ? trip.stops : [];
  trip.legs = trip.legs && typeof trip.legs === 'object' ? trip.legs : {};
  trip.places = Array.isArray(trip.places) ? trip.places : [];
  trip.expenses = Array.isArray(trip.expenses) ? trip.expenses : [];
  trip.shop = Array.isArray(trip.shop) ? trip.shop : [];
  trip.checklist = Array.isArray(trip.checklist) ? trip.checklist : [];
  trip.savings = Array.isArray(trip.savings?.deposits) ? trip.savings : { startMonth: base.savings.startMonth, deposits: [] };
  trip.rateTables = { ...base.rateTables, ...(trip.rateTables ?? {}) };
  return trip;
}
