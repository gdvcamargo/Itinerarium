import { useEffect, useMemo, useState } from 'react';
import { computeBudget, schedule } from '../domain/budget';
import { useTrip } from '../store/useTrip';

export function useBudget() {
  const trip = useTrip((s) => s.trip);
  return useMemo(() => computeBudget(trip), [trip]);
}

export function useSchedule() {
  const trip = useTrip((s) => s.trip);
  return useMemo(() => schedule(trip), [trip]);
}

export type Route = 'viagem' | 'planejar' | 'analytics';
const ROUTES: Route[] = ['viagem', 'planejar', 'analytics'];

/** Roteamento por hash simples (#viagem): compatível com GitHub Pages e Artifacts. */
export function useHashRoute(): Route {
  const read = (): Route => {
    const h = window.location.hash.replace('#', '') as Route;
    return ROUTES.includes(h) ? h : 'viagem';
  };
  const [route, setRoute] = useState<Route>(read);
  useEffect(() => {
    const on = () => setRoute(read());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export function useElementSize<T extends HTMLElement>() {
  const [el, setEl] = useState<T | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const r = e.contentRect;
      setSize({ width: Math.round(r.width), height: Math.round(r.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [setEl, size, el] as const;
}

export function useOnline() {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    window.addEventListener('online', on);
    window.addEventListener('offline', on);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', on);
    };
  }, []);
  return online;
}
