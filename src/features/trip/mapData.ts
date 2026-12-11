import type { ResolvedLeg, ScheduledStop } from '../../domain/budget';
import { countryColor } from '../../domain/geo';
import type { LegMode, Traveler } from '../../domain/types';

export const MODE_COLOR: Record<LegMode, string> = {
  flight: '#ff8fa3',
  train: '#8fe3c8',
  bus: '#c9a7ff',
  car: '#ffb36b',
  boat: '#7ab8ff',
};

export interface MapPoint {
  id: string;
  name: string;
  lat: number;
  lng: number;
  nights: number;
  color: string;
  order: number;
  dayStart: number;
  dayEnd: number;
}

export interface MapArc {
  id: string;
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  color: string;
  kind: 'leg' | 'intl';
  mode: LegMode;
  label: string;
  /** dia em que o trecho acontece (chegada) */
  day: number;
}

export function buildPoints(sched: ScheduledStop[]): MapPoint[] {
  // paradas repetidas na mesma cidade (ex.: Tóquio na ida e na volta) compartilham um ponto visual
  return sched.map((s, i) => ({
    id: s.id,
    name: s.name,
    lat: s.lat,
    lng: s.lng,
    nights: s.nights,
    color: countryColor(s.country),
    order: i + 1,
    dayStart: s.dayStart,
    dayEnd: s.dayEnd,
  }));
}

export function buildArcs(sched: ScheduledStop[], legs: ResolvedLeg[], travelers: Traveler[], totalDays: number): MapArc[] {
  const byId = new Map(sched.map((s) => [s.id, s]));
  const arcs: MapArc[] = legs.map((l) => ({
    id: l.key,
    startLat: l.from.lat,
    startLng: l.from.lng,
    endLat: l.to.lat,
    endLng: l.to.lng,
    color: MODE_COLOR[l.mode],
    kind: 'leg',
    mode: l.mode,
    label: `${l.from.name} → ${l.to.name}`,
    day: byId.get(l.to.id)?.dayStart ?? 1,
  }));
  const first = sched[0];
  const last = sched[sched.length - 1];
  if (first && last) {
    for (const t of travelers) {
      arcs.push({
        id: `in:${t.id}`,
        startLat: t.home.lat,
        startLng: t.home.lng,
        endLat: first.lat,
        endLng: first.lng,
        color: t.color,
        kind: 'intl',
        mode: 'flight',
        label: `${t.name}: ${t.home.name} → ${first.name}`,
        day: 1,
      });
      arcs.push({
        id: `out:${t.id}`,
        startLat: last.lat,
        startLng: last.lng,
        endLat: t.home.lat,
        endLng: t.home.lng,
        color: t.color,
        kind: 'intl',
        mode: 'flight',
        label: `${t.name}: ${last.name} → ${t.home.name}`,
        day: totalDays,
      });
    }
  }
  return arcs;
}
