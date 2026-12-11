import { useEffect, useMemo, useState } from 'react';
import { countryName, COUNTRIES } from '../../domain/geo';
import { fmt, fmtDay, parseDate } from '../../domain/money';
import { CATEGORY_LABEL } from '../../domain/types';
import { fetchClimate, type Climate } from '../../services/external';
import { addPlace, removeStop, updateStop } from '../../store/actions';
import { useTrip, useUi } from '../../store/useTrip';
import { useBudget, useSchedule } from '../../ui/hooks';
import { IconClose, IconPlus, IconTrash } from '../../ui/icons';
import { NumField, TextField } from '../../ui/inputs';
import { PlaceRow } from '../shared/PlaceRow';

export function StopDetail({ stopId }: { stopId: string }) {
  const trip = useTrip((s) => s.trip);
  const sched = useSchedule();
  const budget = useBudget();
  const select = useUi((s) => s.select);
  const stop = sched.find((s) => s.id === stopId);
  const [newPlace, setNewPlace] = useState('');

  const lines = useMemo(() => budget.lines.filter((l) => l.stopId === stopId), [budget, stopId]);
  const places = trip.places.filter((p) => p.stopId === stopId).sort((a, b) => (a.day ?? 99) - (b.day ?? 99));
  const shop = trip.shop.filter((s) => s.stopId === stopId);

  if (!stop) return null;
  const total = lines.reduce((s, l) => s + l.brl, 0);
  const countries = Object.entries(COUNTRIES);
  if (!COUNTRIES[stop.country]) countries.push([stop.country, { name: stop.country, num: '', currency: 'USD', color: '#b9a9c9' }]);

  return (
    <>
      <section>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
          <span className="muted" style={{ fontSize: 13 }}>
            Parada {stop.index + 1} · {fmtDay(stop.arrive)} → {fmtDay(stop.depart)}
          </span>
          <button className="btn ghost icon" aria-label="Fechar e voltar à rota" onClick={() => select(undefined)}>
            <IconClose />
          </button>
        </div>
        <TextField value={stop.name} onChange={(name) => updateStop(stop.id, { name })} className="bare title-in" label="Nome da cidade" />
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr)', gap: 8, marginTop: 8 }}>
          <label className="f">
            País
            <select className="in" value={stop.country} onChange={(e) => updateStop(stop.id, { country: e.target.value })}>
              {countries.map(([code, c]) => (
                <option key={code} value={code}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="f">
            Noites
            <NumField value={stop.nights} min={0} digits={0} onChange={(nights) => updateStop(stop.id, { nights: Math.round(nights) })} />
          </label>
        </div>
        <label className="f" style={{ marginTop: 8 }}>
          Notas (hotel, bairro, dicas)
          <textarea className="in" rows={2} defaultValue={stop.notes ?? ''} key={stop.id} onBlur={(e) => e.target.value !== (stop.notes ?? '') && updateStop(stop.id, { notes: e.target.value })} />
        </label>
        <ClimateCard lat={stop.lat} lng={stop.lng} month={parseDate(stop.arrive).getMonth() + 1} />
      </section>

      <section>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <h3>Custos em {stop.name}</h3>
          <b className="num" style={{ fontFamily: 'var(--display)', fontSize: 20 }}>{fmt(total, 'BRL')}</b>
        </div>
        <table className="tbl" style={{ marginTop: 6 }}>
          <tbody>
            {lines.map((l) => (
              <tr key={l.id}>
                <td>
                  {l.label}
                  <br />
                  <small className="faint">{CATEGORY_LABEL[l.category]}</small>
                </td>
                <td className="right num">{fmt(l.brl, 'BRL')}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="faint" style={{ fontSize: 12, margin: '6px 0 0' }}>
          Diárias de {countryName(stop.country)} no cenário atual. Ajuste em Planejar → Taxas.
        </p>
      </section>

      <section>
        <h3>Pontos turísticos</h3>
        {places.map((p) => (
          <PlaceRow key={p.id} place={p} stop={stop} compact />
        ))}
        {!places.length && <p className="muted" style={{ fontSize: 14 }}>Nenhum ainda.</p>}
        <form
          className="addrow"
          style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}
          onSubmit={(e) => {
            e.preventDefault();
            if (!newPlace.trim()) return;
            const cur = COUNTRIES[stop.country]?.currency ?? 'USD';
            addPlace({ stopId: stop.id, day: stop.dayStart, name: newPlace.trim(), kind: 'Passeio', price: { amount: 0, currency: cur }, priority: 'medium', status: 'planned' });
            setNewPlace('');
          }}
        >
          <input className="in" value={newPlace} placeholder="Novo ponto turístico…" aria-label="Novo ponto turístico" onChange={(e) => setNewPlace(e.target.value)} />
          <button className="btn" type="submit">
            <IconPlus size={16} /> Adicionar
          </button>
        </form>
      </section>

      {shop.length > 0 && (
        <section>
          <h3>Compras planejadas aqui</h3>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
            {shop.map((s) => (
              <li key={s.id}>
                {s.name} <span className="faint num">{fmt(s.price.amount, s.price.currency)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <button
          className="btn danger"
          onClick={() => {
            removeStop(stop.id);
            select(undefined);
            useUi.getState().notify(`${stop.name} removida. Ctrl+Z desfaz.`);
          }}
        >
          <IconTrash size={16} /> Remover parada
        </button>
      </section>
    </>
  );
}

function ClimateCard({ lat, lng, month }: { lat: number; lng: number; month: number }) {
  const [c, setC] = useState<Climate | null>();
  useEffect(() => {
    let live = true;
    setC(undefined);
    fetchClimate(lat, lng, month)
      .then((x) => live && setC(x))
      .catch(() => live && setC(null));
    return () => {
      live = false;
    };
  }, [lat, lng, month]);
  if (c === null) return null; // offline: some sem alarde
  return (
    <div className="banner" style={{ marginTop: 10, background: 'var(--panel)', borderColor: 'var(--line)' }}>
      {c ? (
        <>
          Clima típico no mês: <b className="num">{c.tmin}° a {c.tmax}°C</b>, {c.rainDays} dias de chuva{' '}
          <span className="faint">(Open-Meteo, {c.year})</span>
        </>
      ) : (
        <span className="faint">Buscando clima…</span>
      )}
    </div>
  );
}
