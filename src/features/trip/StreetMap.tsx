import { useEffect, useRef, useState } from 'react';
import { Map as MlMap, Marker, NavigationControl, setWorkerUrl, type GeoJSONSource, type MapMouseEvent, type ErrorEvent } from 'maplibre-gl';
// O MapLibre v6 procura o worker ao lado do próprio módulo; depois do bundle ele não existe lá,
// então o Vite empacota o worker como chunk próprio e passamos a URL.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';

setWorkerUrl(workerUrl);
import { pickStreetStyle } from '../../services/external';
import type { Place } from '../../domain/types';
import type { MapArc, MapPoint } from './mapData';

export interface StreetMapProps {
  points: MapPoint[];
  arcs: MapArc[];
  places: Place[];
  selectedId?: string;
  onMapClick: (lat: number, lng: number) => void;
  onSelect: (id: string) => void;
}

export default function StreetMap(props: StreetMapProps) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const markers = useRef<Marker[]>([]);
  const [error, setError] = useState<string>();
  const [ready, setReady] = useState(false);
  const cb = useRef(props);
  cb.current = props;

  useEffect(() => {
    let cancelled = false;
    pickStreetStyle()
      .then((style) => {
        if (cancelled || !box.current) return;
        const m = new MlMap({
          container: box.current,
          style,
          center: [118, 33],
          zoom: 3.2,
          attributionControl: { compact: true },
        });
        m.addControl(new NavigationControl({ showCompass: false }), 'bottom-right');
        m.on('click', (e: MapMouseEvent) => cb.current.onMapClick(e.lngLat.lat, e.lngLat.lng));
        m.on('error', (e: ErrorEvent) => console.warn('maplibre', e.error));
        m.on('load', () => setReady(true));
        map.current = m;
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
  }, []);

  // rota + marcadores
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const lines: GeoJSON.FeatureCollection = {
      type: 'FeatureCollection',
      features: props.arcs
        .filter((a) => a.kind === 'leg')
        .map((a) => ({
          type: 'Feature',
          properties: { color: a.color },
          geometry: { type: 'LineString', coordinates: [[a.startLng, a.startLat], [a.endLng, a.endLat]] },
        })),
    };
    const src = m.getSource('route') as GeoJSONSource | undefined;
    if (src) src.setData(lines);
    else {
      m.addSource('route', { type: 'geojson', data: lines });
      m.addLayer({ id: 'route', type: 'line', source: 'route', paint: { 'line-color': ['get', 'color'], 'line-width': 3, 'line-dasharray': [2, 1.2] } });
    }
    markers.current.forEach((mk) => mk.remove());
    markers.current = [];
    for (const p of props.points) {
      const el = document.createElement('button');
      el.className = 'ml-marker';
      el.style.background = p.color;
      el.style.color = p.color;
      el.title = `${p.order}. ${p.name}`;
      el.setAttribute('aria-label', `${p.order}. ${p.name}`);
      el.onclick = (e) => {
        e.stopPropagation();
        cb.current.onSelect(p.id);
      };
      markers.current.push(new Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(m));
    }
    for (const pl of props.places) {
      if (pl.lat == null || pl.lng == null) continue;
      const el = document.createElement('div');
      el.className = 'ml-marker';
      el.style.cssText += ';width:10px;height:10px;background:#ffd166;color:#ffd166';
      el.title = pl.name;
      markers.current.push(new Marker({ element: el }).setLngLat([pl.lng, pl.lat]).addTo(m));
    }
  }, [props.points, props.arcs, props.places, ready]);

  // voar até a parada selecionada
  useEffect(() => {
    const m = map.current;
    const p = props.points.find((x) => x.id === props.selectedId);
    if (m && ready && p) m.flyTo({ center: [p.lng, p.lat], zoom: 11, speed: 1.4 });
  }, [props.selectedId, ready, props.points]);

  return (
    <div className="layer">
      <div ref={box} style={{ position: 'absolute', inset: 0 }} />
      {error && (
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center' }}>
          <div className="card" style={{ maxWidth: 420 }}>
            <h3>Mapa de ruas indisponível</h3>
            <p className="muted">
              {error}. O globo e o mapa vetorial funcionam offline. Publicado no GitHub Pages, o mapa de ruas carrega normalmente.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
