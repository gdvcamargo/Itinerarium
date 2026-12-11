import type { Trip } from '../domain/types';
import { migrate } from './migrations';

/**
 * Repositório da viagem. Hoje: localStorage (com fallback em memória quando o
 * navegador bloqueia storage, como pode acontecer no Artifacts). Amanhã: backend.
 */
export interface TripRepository {
  readonly persistent: boolean;
  load(): Trip | null;
  save(trip: Trip): void;
  clear(): void;
}

const KEY = 'itinerarium:v1';

function probe(): Storage | null {
  try {
    const s = window.localStorage;
    const k = '__itinerarium_probe__';
    s.setItem(k, '1');
    s.removeItem(k);
    return s;
  } catch {
    return null;
  }
}

export function createLocalRepository(): TripRepository {
  const store = typeof window !== 'undefined' ? probe() : null;
  let memory: string | null = null;
  return {
    persistent: !!store,
    load() {
      try {
        const raw = store ? store.getItem(KEY) : memory;
        if (!raw) return null;
        return migrate(JSON.parse(raw));
      } catch (err) {
        console.warn('Itinerarium: dados salvos ilegíveis, usando o padrão', err);
        return null;
      }
    },
    save(trip) {
      const raw = JSON.stringify(trip);
      try {
        if (store) store.setItem(KEY, raw);
        else memory = raw;
      } catch (err) {
        console.warn('Itinerarium: falha ao salvar', err);
        memory = raw;
      }
    },
    clear() {
      try {
        store?.removeItem(KEY);
      } catch {
        /* ignore */
      }
      memory = null;
    },
  };
}
