import type { Currency, LegMode, Money, ScenarioId, Stop } from './types';

export interface CountryInfo {
  name: string;
  /** id numérico ISO 3166 usado pelo world-atlas */
  num: string;
  currency: Currency;
  color: string;
}

/** Países mais prováveis numa viagem pela Ásia (o resto cai no fallback). */
export const COUNTRIES: Record<string, CountryInfo> = {
  CN: { name: 'China', num: '156', currency: 'CNY', color: '#ff4d3d' },
  JP: { name: 'Japão', num: '392', currency: 'JPY', color: '#ff8fb8' },
  KR: { name: 'Coreia do Sul', num: '410', currency: 'KRW', color: '#7ab8ff' },
  HK: { name: 'Hong Kong', num: '344', currency: 'CNY', color: '#ffb36b' },
  MO: { name: 'Macau', num: '446', currency: 'CNY', color: '#ffb36b' },
  TW: { name: 'Taiwan', num: '158', currency: 'USD', color: '#8fe3c8' },
  TH: { name: 'Tailândia', num: '764', currency: 'THB', color: '#c9a7ff' },
  VN: { name: 'Vietnã', num: '704', currency: 'USD', color: '#ffd76b' },
  SG: { name: 'Singapura', num: '702', currency: 'USD', color: '#9fd4ff' },
  MN: { name: 'Mongólia', num: '496', currency: 'USD', color: '#d0c48a' },
  BR: { name: 'Brasil', num: '076', currency: 'BRL', color: '#5ed39a' },
  US: { name: 'Estados Unidos', num: '840', currency: 'USD', color: '#8aa6ff' },
};

export function countryName(code: string) {
  return COUNTRIES[code]?.name ?? code;
}

export function countryColor(code: string) {
  return COUNTRIES[code]?.color ?? '#b9a9c9';
}

const R = 6371;
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function defaultMode(a: Stop, b: Stop): LegMode {
  if (a.country !== b.country) return 'flight';
  const d = distanceKm(a, b);
  if (d > 1500) return 'flight';
  if (d < 60) return 'car';
  return 'train';
}

const SCENARIO_MULT: Record<ScenarioId, number> = { eco: 0.9, real: 1, cons: 1.2 };

/**
 * Estimativa por pessoa para um trecho sem preço informado.
 * Calibrada com tarifas reais 2026: G-train ~0,43 CNY/km (Pequim–Xi'an 1.200 km ≈ 515 CNY),
 * Shinkansen ~27 JPY/km (Tóquio–Quioto ≈ 14.170 JPY), low-cost Xangai–Tóquio ≈ US$ 130.
 */
export function estimateLeg(a: Stop, b: Stop, mode: LegMode, scenario: ScenarioId): Money & { durationH: number } {
  const km = distanceKm(a, b);
  const m = SCENARIO_MULT[scenario];
  const same = a.country === b.country;
  const cn = same && a.country === 'CN';
  const jp = same && a.country === 'JP';
  let price: Money;
  let durationH: number;
  switch (mode) {
    case 'train':
      price = cn
        ? { amount: km * 0.43, currency: 'CNY' }
        : jp
          ? { amount: km * 27.5, currency: 'JPY' }
          : { amount: km * 0.09, currency: 'USD' };
      durationH = km / 260 + 0.4;
      break;
    case 'flight':
      price = cn
        ? { amount: 150 + km * 0.4, currency: 'CNY' }
        : jp
          ? { amount: 5000 + km * 15, currency: 'JPY' }
          : { amount: 50 + km * 0.045, currency: 'USD' };
      durationH = km / 750 + 2.5;
      break;
    case 'bus':
      price = cn ? { amount: km * 0.22, currency: 'CNY' } : { amount: km * 0.05, currency: 'USD' };
      durationH = km / 70;
      break;
    case 'car':
      price = cn ? { amount: 15 + km * 2.4, currency: 'CNY' } : { amount: 5 + km * 0.6, currency: 'USD' };
      durationH = km / 75;
      break;
    case 'boat':
      price = { amount: 20 + km * 0.12, currency: 'USD' };
      durationH = km / 35;
      break;
  }
  const round = price.currency === 'JPY' ? 100 : 5;
  return {
    amount: Math.max(round, Math.round((price.amount * m) / round) * round),
    currency: price.currency,
    durationH: Math.round(durationH * 10) / 10,
  };
}

/** Ponto intermediário (para curvas no mapa 2D). */
export function midpoint(a: [number, number], b: [number, number], bend = 0.18): [number, number] {
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  return [mx - dy * bend, my + dx * bend];
}
