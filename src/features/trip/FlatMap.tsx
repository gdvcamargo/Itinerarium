import { useEffect, useMemo, useRef, useState } from 'react';
import { geoMercator, geoPath, geoGraticule10 } from 'd3-geo';
import { select } from 'd3-selection';
import { zoom, zoomIdentity, type ZoomTransform } from 'd3-zoom';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import world from 'world-atlas/countries-50m.json';
import { COUNTRIES } from '../../domain/geo';
import { useElementSize } from '../../ui/hooks';
import type { MapArc, MapPoint } from './mapData';

type F = GeoJSON.Feature<GeoJSON.Geometry, { name: string }> & { id?: string };
const topo = world as unknown as Topology;
const countries = (feature(topo, topo.objects.countries as GeometryCollection) as unknown as GeoJSON.FeatureCollection<GeoJSON.Geometry, { name: string }>).features.filter(
  (f) => (f as F).id !== '010',
) as F[];
const NUM_TO_ISO = Object.fromEntries(Object.entries(COUNTRIES).map(([iso, c]) => [c.num, iso]));

export interface FlatMapProps {
  points: MapPoint[];
  arcs: MapArc[];
  visitedCountries: string[];
  selectedId?: string;
  activeDay?: number;
  onMapClick: (lat: number, lng: number) => void;
  onSelect: (id: string) => void;
  onMove: (id: string, lat: number, lng: number) => void;
}

export default function FlatMap(props: FlatMapProps) {
  const [ref, size] = useElementSize<HTMLDivElement>();
  const svgRef = useRef<SVGSVGElement>(null);
  const [t, setT] = useState<ZoomTransform>(zoomIdentity);
  const drag = useRef<{ id: string; moved: boolean } | null>(null);
  const cb = useRef(props);
  cb.current = props;

  const { width, height } = size;
  // projeção enquadrada no roteiro (só as paradas da Ásia, não a casa dos viajantes)
  const projection = useMemo(() => {
    const p = geoMercator();
    if (!width || !height) return p;
    const pts = props.points.length ? props.points : [{ lat: 20, lng: 95 }, { lat: 45, lng: 145 }];
    const lats = pts.map((x) => x.lat);
    const lngs = pts.map((x) => x.lng);
    const pad = 6;
    const box: GeoJSON.Feature = {
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'MultiPoint',
        coordinates: [
          [Math.min(...lngs) - pad, Math.min(...lats) - pad],
          [Math.max(...lngs) + pad, Math.max(...lats) + pad],
        ],
      },
    };
    return p.fitExtent(
      [
        [30, 30],
        [width - 30, height - 60],
      ],
      box,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height, props.points.length === 0]);

  const path = useMemo(() => geoPath(projection), [projection]);
  const visited = useMemo(() => new Set(props.visitedCountries), [props.visitedCountries]);
  const countryPaths = useMemo(
    () =>
      countries.map((f) => {
        const iso = NUM_TO_ISO[f.id ?? ''];
        return { id: f.id ?? f.properties.name, d: path(f) ?? '', iso, name: f.properties.name };
      }),
    [path],
  );
  const graticule = useMemo(() => path(geoGraticule10()) ?? '', [path]);

  // zoom/pan; arrastar paradas fica fora do filtro
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const z = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.6, 40])
      .filter((ev: Event) => !(ev.target as Element).closest?.('[data-drag]') && !(ev as MouseEvent).button)
      .on('zoom', (ev) => setT(ev.transform));
    select(svg).call(z).on('dblclick.zoom', null);
    return () => {
      select(svg).on('.zoom', null);
    };
  }, [width, height]);

  const invert = (clientX: number, clientY: number) => {
    const r = svgRef.current!.getBoundingClientRect();
    const x = (clientX - r.left - t.x) / t.k;
    const y = (clientY - r.top - t.y) / t.k;
    const ll = projection.invert?.([x, y]);
    return ll ? { lng: ll[0], lat: ll[1] } : null;
  };

  const proj = (lat: number, lng: number) => projection([lng, lat]) ?? [0, 0];
  const k = t.k;
  const day = props.activeDay;

  return (
    <div ref={ref} className="layer">
      {width > 0 && (
        <svg
          ref={svgRef}
          width={width}
          height={height}
          style={{ display: 'block', cursor: 'crosshair', touchAction: 'none' }}
          onClick={(e) => {
            if ((e.target as Element).closest('[data-drag]')) return;
            if (e.defaultPrevented) return;
            const ll = invert(e.clientX, e.clientY);
            if (ll) cb.current.onMapClick(ll.lat, ll.lng);
          }}
          onPointerMove={(e) => {
            if (!drag.current) return;
            const ll = invert(e.clientX, e.clientY);
            if (!ll) return;
            drag.current.moved = true;
            cb.current.onMove(drag.current.id, round(ll.lat), round(ll.lng));
          }}
          onPointerUp={() => {
            const d = drag.current;
            drag.current = null;
            if (d && !d.moved) cb.current.onSelect(d.id);
          }}
        >
          <g transform={t.toString()}>
            <path d={graticule} fill="none" stroke="rgba(143,122,168,0.12)" strokeWidth={0.5 / k} />
            {countryPaths.map((c) => (
              <path
                key={c.id}
                d={c.d}
                fill={c.iso && visited.has(c.iso) ? `color-mix(in srgb, ${COUNTRIES[c.iso].color} 30%, #2a1a32)` : '#2a1a32'}
                stroke="#5a3f66"
                strokeWidth={0.6 / k}
              >
                <title>{c.name}</title>
              </path>
            ))}
            {props.arcs
              .filter((a) => a.kind === 'leg')
              .map((a) => {
                const p1 = proj(a.startLat, a.startLng);
                const p2 = proj(a.endLat, a.endLng);
                const bend = a.mode === 'flight' ? 0.22 : 0.08;
                const mx = (p1[0] + p2[0]) / 2 - (p2[1] - p1[1]) * bend;
                const my = (p1[1] + p2[1]) / 2 + (p2[0] - p1[0]) * bend;
                const dim = day != null && a.day !== day;
                return (
                  <path
                    key={a.id}
                    d={`M${p1[0]},${p1[1]} Q${mx},${my} ${p2[0]},${p2[1]}`}
                    fill="none"
                    stroke={a.color}
                    strokeOpacity={dim ? 0.3 : 0.95}
                    strokeWidth={(a.day === day ? 3 : 2) / k}
                    strokeDasharray={a.mode === 'flight' ? `${6 / k} ${4 / k}` : a.mode === 'train' ? undefined : `${2 / k} ${3 / k}`}
                    strokeLinecap="round"
                  >
                    <title>{a.label}</title>
                  </path>
                );
              })}
            {props.points.map((p) => {
              const [x, y] = proj(p.lat, p.lng);
              const active = p.id === props.selectedId || (day != null && day >= p.dayStart && day <= Math.max(p.dayStart, p.dayEnd));
              const r = (5 + Math.min(6, p.nights)) / k;
              return (
                <g
                  key={p.id}
                  data-drag=""
                  style={{ cursor: 'grab' }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    (e.currentTarget.ownerSVGElement as SVGSVGElement).setPointerCapture(e.pointerId);
                    drag.current = { id: p.id, moved: false };
                  }}
                >
                  {active && <circle cx={x} cy={y} r={r * 2.2} fill={p.color} opacity={0.18} />}
                  <circle cx={x} cy={y} r={r} fill={p.color} stroke="#1a0f1f" strokeWidth={2 / k} />
                  <text x={x} y={y} dy={3.5 / k} textAnchor="middle" fontSize={9 / k} fontWeight={700} fill="#1a0f1f" style={{ pointerEvents: 'none' }}>
                    {p.order}
                  </text>
                  <text
                    x={x + r + 4 / k}
                    y={y + 4 / k}
                    fontSize={12.5 / k}
                    fontWeight={600}
                    fill="#f6eef8"
                    stroke="#1a0f1f"
                    strokeWidth={3 / k}
                    paintOrder="stroke"
                    style={{ pointerEvents: 'none' }}
                  >
                    {p.name}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      )}
    </div>
  );
}

const round = (n: number) => Math.round(n * 10000) / 10000;
