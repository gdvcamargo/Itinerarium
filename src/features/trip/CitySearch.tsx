import { useEffect, useRef, useState } from 'react';
import { searchCities } from '../../domain/cities';
import { countryName } from '../../domain/geo';
import { searchPlaces } from '../../services/external';
import { IconSearch } from '../../ui/icons';

export interface Picked {
  name: string;
  country: string;
  lat: number;
  lng: number;
  detail?: string;
}

/** Busca no gazetteer embutido e, se houver internet, também no OpenStreetMap. */
export function CitySearch({ onPick, placeholder = 'Adicionar cidade…', autoFocus }: { onPick: (p: Picked) => void; placeholder?: string; autoFocus?: boolean }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [remote, setRemote] = useState<Picked[]>([]);
  const [loading, setLoading] = useState(false);
  const [idx, setIdx] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  const local: Picked[] = searchCities(q).map((c) => ({ name: c.name, country: c.country, lat: c.lat, lng: c.lng, detail: `${c.alt} · ${countryName(c.country)}` }));
  const results = [...local, ...remote.filter((r) => !local.some((l) => Math.abs(l.lat - r.lat) < 0.2 && Math.abs(l.lng - r.lng) < 0.2))];

  useEffect(() => {
    setRemote([]);
    setIdx(0);
    if (q.trim().length < 3) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      searchPlaces(q.trim(), ctrl.signal)
        .then((r) => setRemote(r.map((x) => ({ name: x.name, country: x.country, lat: x.lat, lng: x.lng, detail: x.detail }))))
        .catch(() => setRemote([]))
        .finally(() => setLoading(false));
    }, 550);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q]);

  useEffect(() => {
    const on = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', on);
    return () => document.removeEventListener('mousedown', on);
  }, []);

  const pick = (p: Picked) => {
    onPick(p);
    setQ('');
    setOpen(false);
  };

  return (
    <div className="search" ref={box}>
      <div style={{ position: 'relative' }}>
        <span style={{ position: 'absolute', left: 9, top: 9, color: 'var(--faint)' }}>
          <IconSearch size={17} />
        </span>
        <input
          className="in"
          style={{ paddingLeft: 32 }}
          value={q}
          autoFocus={autoFocus}
          placeholder={placeholder}
          aria-label={placeholder}
          role="combobox"
          aria-expanded={open && results.length > 0}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') setIdx((i) => Math.min(results.length - 1, i + 1));
            else if (e.key === 'ArrowUp') setIdx((i) => Math.max(0, i - 1));
            else if (e.key === 'Enter' && results[idx]) pick(results[idx]);
            else if (e.key === 'Escape') setOpen(false);
          }}
        />
      </div>
      {open && q.trim() && (
        <ul role="listbox">
          {results.map((r, i) => (
            <li key={`${r.name}${r.lat}${r.lng}`}>
              <button type="button" role="option" aria-selected={i === idx} onClick={() => pick(r)}>
                <span>
                  <b>{r.name}</b>
                  <br />
                  <small className="muted">{r.detail}</small>
                </span>
                <span className="tag">{r.country || '—'}</span>
              </button>
            </li>
          ))}
          {loading && <li className="muted" style={{ padding: 8, fontSize: 13 }}>Buscando no OpenStreetMap…</li>}
          {!loading && !results.length && <li className="muted" style={{ padding: 8, fontSize: 13 }}>Nada encontrado. Dica: clique direto no mapa.</li>}
        </ul>
      )}
    </div>
  );
}
