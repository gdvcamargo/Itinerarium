import { useEffect, useMemo, useRef, useState } from 'react';
import Globe, { type GlobeInstance } from 'globe.gl';
import { Color, MeshPhongMaterial } from 'three';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import world from 'world-atlas/countries-110m.json';
import { COUNTRIES } from '../../domain/geo';
import { useElementSize } from '../../ui/hooks';
import type { MapArc, MapPoint } from './mapData';

type CountryFeature = GeoJSON.Feature<GeoJSON.Geometry, { name: string }> & { id?: string };

const countries: CountryFeature[] = (
  feature(world as unknown as Topology, (world as unknown as Topology).objects.countries as GeometryCollection) as unknown as GeoJSON.FeatureCollection<GeoJSON.Geometry, { name: string }>
).features.filter((f) => (f as CountryFeature).id !== '010') as CountryFeature[];

const NUM_TO_ISO = Object.fromEntries(Object.entries(COUNTRIES).map(([iso, c]) => [c.num, iso]));

export interface GlobeProps {
  points: MapPoint[];
  arcs: MapArc[];
  visitedCountries: string[];
  homeCountries: string[];
  selectedId?: string;
  activeDay?: number;
  focus?: { lat: number; lng: number; altitude?: number; key: string };
  onMapClick: (lat: number, lng: number) => void;
  onSelect: (id: string) => void;
}

export default function GlobeView(props: GlobeProps) {
  const [ref, size, el] = useElementSize<HTMLDivElement>();
  const globe = useRef<GlobeInstance | null>(null);
  const [ready, setReady] = useState(false);
  const cb = useRef(props);
  cb.current = props;

  // criação única
  useEffect(() => {
    if (!el) return;
    const g = new Globe(el, { animateIn: true })
      .backgroundColor('rgba(0,0,0,0)')
      .showAtmosphere(true)
      .atmosphereColor('#ff8fa3')
      .atmosphereAltitude(0.16)
      .globeMaterial(new MeshPhongMaterial({ color: new Color('#251433'), emissive: new Color('#12081a'), shininess: 6 }))
      .showGraticules(false)
      .polygonsData(countries)
      .polygonSideColor(() => 'rgba(0,0,0,0)')
      .polygonStrokeColor(() => 'rgba(160,130,180,0.35)')
      .polygonsTransitionDuration(400)
      .polygonLabel((d) => `<div class="tag">${(d as CountryFeature).properties.name}</div>`)
      .arcStartLat('startLat')
      .arcStartLng('startLng')
      .arcEndLat('endLat')
      .arcEndLng('endLng')
      .arcDashGap(0.12)
      .arcStartAltitude(0.012)
      .arcEndAltitude(0.012)
      .arcsTransitionDuration(600)
      .arcLabel((d) => `<div class="tag">${escapeHtml((d as MapArc).label)}</div>`)
      .pointLat('lat')
      .pointLng('lng')
      .pointAltitude(0.012)
      .pointColor('color')
      .pointsMerge(false)
      .pointsTransitionDuration(400)
      .ringColor(() => (t: number) => `rgba(255,143,163,${1 - t})`)
      .ringMaxRadius(3.2)
      .ringPropagationSpeed(2.2)
      .ringRepeatPeriod(1100)
      .htmlLat('lat')
      .htmlLng('lng')
      .htmlAltitude(0.015)
      .htmlTransitionDuration(400)
      .onGlobeReady(() => setReady(true))
      .onGlobeClick(({ lat, lng }) => cb.current.onMapClick(lat, lng))
      .onPolygonClick((_p, _e, { lat, lng }) => cb.current.onMapClick(lat, lng))
      .onPointClick((p) => cb.current.onSelect((p as MapPoint).id));
    g.pointOfView({ lat: 33, lng: 118, altitude: 1.9 }, 0);
    const controls = g.controls();
    controls.autoRotate = false;
    controls.enableDamping = true;
    controls.minDistance = 120;
    controls.maxDistance = 900;
    globe.current = g;
    return () => {
      g._destructor();
      el.innerHTML = '';
      globe.current = null;
    };
  }, [el]);

  useEffect(() => {
    if (globe.current && size.width) globe.current.width(size.width).height(size.height);
  }, [size]);

  const visited = useMemo(() => new Set(props.visitedCountries), [props.visitedCountries]);
  const homes = useMemo(() => new Set(props.homeCountries), [props.homeCountries]);

  // países
  useEffect(() => {
    const g = globe.current;
    if (!g) return;
    g.polygonCapColor((d) => {
      const iso = NUM_TO_ISO[(d as CountryFeature).id ?? ''];
      if (iso && visited.has(iso)) return hexA(COUNTRIES[iso].color, 0.55);
      if (iso && homes.has(iso)) return 'rgba(143,122,168,0.35)';
      return 'rgba(58,38,70,0.85)';
    }).polygonAltitude((d) => {
      const iso = NUM_TO_ISO[(d as CountryFeature).id ?? ''];
      return iso && visited.has(iso) ? 0.008 : 0.004;
    });
  }, [visited, homes, el]);

  // trechos
  useEffect(() => {
    const g = globe.current;
    if (!g) return;
    const day = props.activeDay;
    g.arcsData(props.arcs)
      .arcColor((d: object) => {
        const a = d as MapArc;
        const dim = day != null && a.day !== day;
        const alpha = dim ? 0.25 : a.kind === 'intl' ? 0.75 : 1;
        return [hexA(a.color, alpha * 0.6), hexA(a.color, alpha)];
      })
      .arcStroke((d) => ((d as MapArc).kind === 'intl' ? 0.35 : (d as MapArc).day === day ? 1.1 : 0.7))
      .arcAltitudeAutoScale((d) => {
        const a = d as MapArc;
        if (a.kind === 'intl') return 0.35;
        return a.mode === 'flight' ? 0.45 : 0.18;
      })
      .arcDashLength((d) => ((d as MapArc).mode === 'flight' ? 0.5 : 0.9))
      .arcDashGap((d) => ((d as MapArc).mode === 'flight' ? 0.12 : 0.1))
      .arcDashAnimateTime((d) => ((d as MapArc).kind === 'intl' ? 6000 : (d as MapArc).mode === 'flight' ? 2200 : 3500));
  }, [props.arcs, props.activeDay, el]);

  // paradas
  useEffect(() => {
    const g = globe.current;
    if (!g) return;
    const sel = props.selectedId;
    const day = props.activeDay;
    const isActive = (p: MapPoint) => p.id === sel || (day != null && day >= p.dayStart && day <= Math.max(p.dayEnd, p.dayStart));
    g.pointsData(props.points)
      .pointRadius((d) => 0.22 + Math.min(6, (d as MapPoint).nights) * 0.05 + (isActive(d as MapPoint) ? 0.15 : 0))
      .ringsData(props.points.filter(isActive))
      .htmlElementsData(dedupeLabels(props.points))
      .htmlElement((d) => {
        const p = d as MapPoint & { orders: number[] };
        const div = document.createElement('div');
        div.className = 'globe-label';
        div.style.cssText = `pointer-events:auto;cursor:pointer;transform:translate(10px,-50%);font:600 12px Inter,system-ui,sans-serif;color:#f6eef8;white-space:nowrap;text-shadow:0 1px 3px #000,0 0 8px #1a0f1f;display:flex;gap:6px;align-items:center`;
        const badge = p.orders.map((o) => `<span style="background:${p.color};color:#1a0f1f;border-radius:6px;padding:0 5px;font-size:11px">${o}</span>`).join('');
        div.innerHTML = `${badge}<span>${escapeHtml(p.name)}</span>`;
        div.onclick = (e) => {
          e.stopPropagation();
          cb.current.onSelect(p.id);
        };
        return div;
      });
    // força o reposicionamento dos rótulos HTML (só atualizam quando a câmera se move)
    if (ready) g.pointOfView(g.pointOfView(), 0);
  }, [props.points, props.selectedId, props.activeDay, el, ready]);

  // câmera
  const focusKey = props.focus?.key;
  useEffect(() => {
    const g = globe.current;
    const f = props.focus;
    if (!g || !f) return;
    g.pointOfView({ lat: f.lat, lng: f.lng, altitude: f.altitude ?? 0.9 }, 1400);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey, el]);

  return <div ref={ref} className="layer" />;
}

/** Junta rótulos de paradas na mesma cidade (ex.: Tóquio 5 e 7). */
function dedupeLabels(points: MapPoint[]) {
  const out: (MapPoint & { orders: number[] })[] = [];
  for (const p of points) {
    const same = out.find((o) => Math.abs(o.lat - p.lat) < 0.15 && Math.abs(o.lng - p.lng) < 0.15);
    if (same) same.orders.push(p.order);
    else out.push({ ...p, orders: [p.order] });
  }
  return out;
}

function hexA(hex: string, a: number) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
