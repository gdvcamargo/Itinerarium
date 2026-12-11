import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { resolveLegs, stopForDay, totalDays } from '../../domain/budget';
import { nearestCity } from '../../domain/cities';
import { COUNTRIES, countryColor } from '../../domain/geo';
import { addDays, fmt, fmtDay, fmtMonthShort, fmtWeekday } from '../../domain/money';
import { daily } from '../../domain/selectors';
import { LEG_MODE_LABEL, PRIORITY_LABEL, type LegMode } from '../../domain/types';
import { addStop } from '../../store/actions';
import { useTrip, useUi } from '../../store/useTrip';
import { useBudget, useSchedule } from '../../ui/hooks';
import { IconClose, IconGlobe, IconMap, IconPause, IconPlay, IconStreet, MODE_ICON } from '../../ui/icons';
import { Seg } from '../../ui/inputs';
import GlobeView from './GlobeView';
import { FlightNote } from '../shared/FlightNote';
import { buildArcs, buildPoints, MODE_COLOR } from './mapData';
import { RouteEditor } from './RouteEditor';
import { StopDetail } from './StopDetail';

const StreetMap = lazy(() => import('./StreetMap'));
const FlatMap = lazy(() => import('./FlatMap'));

type View = 'globe' | 'flat' | 'street';

export default function TripPage() {
  const trip = useTrip((s) => s.trip);
  const sched = useSchedule();
  const budget = useBudget();
  const { selectedStopId, activeDay, playing, select, setDay, setPlaying } = useUi();
  const [view, setView] = useState<View>('globe');
  const [pending, setPending] = useState<{ lat: number; lng: number } | null>(null);

  const legs = useMemo(() => resolveLegs(trip), [trip]);
  const days = totalDays(trip);
  const points = useMemo(() => buildPoints(sched), [sched]);
  const arcs = useMemo(() => buildArcs(sched, legs, trip.travelers, days), [sched, legs, trip.travelers, days]);
  const visited = useMemo(() => [...new Set(trip.stops.map((s) => s.country))], [trip.stops]);
  const homes = useMemo(() => {
    const out: string[] = [];
    for (const t of trip.travelers) {
      const c = nearestCity(t.home.lat, t.home.lng, 200);
      if (c) out.push(c.country);
    }
    return out;
  }, [trip.travelers]);

  // câmera: segue a cidade selecionada ou o dia ativo
  const focus = useMemo(() => {
    const s = selectedStopId ? sched.find((x) => x.id === selectedStopId) : activeDay ? stopForDay(sched, activeDay) : undefined;
    return s ? { lat: s.lat, lng: s.lng, altitude: 0.75, key: `${s.id}:${activeDay ?? ''}` } : undefined;
  }, [selectedStopId, activeDay, sched]);

  // play: avança um dia a cada 1,8 s
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      const d = useUi.getState().activeDay ?? 0;
      if (d >= days) {
        setPlaying(false);
        return;
      }
      useUi.getState().select(undefined);
      setDay(d + 1);
    }, 1800);
    return () => clearInterval(timer);
  }, [playing, days, setDay, setPlaying]);

  const onMapClick = (lat: number, lng: number) => setPending({ lat, lng });
  const onMove = (id: string, lat: number, lng: number) =>
    useTrip.getState().update(
      (t) => {
        const s = t.stops.find((x) => x.id === id);
        if (s) Object.assign(s, { lat, lng });
      },
      { merge: `move:${id}` },
    );

  const usedModes = [...new Set(legs.map((l) => l.mode))] as LegMode[];

  return (
    <div className="trip">
      <div className="stage">
        <div className="stage-tools">
          <Seg<View>
            label="Tipo de mapa"
            value={view}
            onChange={setView}
            options={[
              { id: 'globe', label: <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><IconGlobe size={16} /> Globo</span> },
              { id: 'flat', label: <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><IconMap size={16} /> Mapa 2D</span> },
              { id: 'street', label: <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><IconStreet size={16} /> Ruas</span>, title: 'Precisa de internet' },
            ]}
          />
        </div>
        <div className="stage-legend" aria-label="Legenda">
          {usedModes.map((m) => {
            const I = MODE_ICON[m];
            return (
              <span key={m} style={{ color: MODE_COLOR[m] }}>
                <I size={15} /> <span style={{ color: 'var(--ink)' }}>{LEG_MODE_LABEL[m]}</span>
              </span>
            );
          })}
          {trip.travelers.map((t) => (
            <span key={t.id}>
              <i className="dot" style={{ background: t.color }} /> Voo de {t.name}
            </span>
          ))}
        </div>

        {view === 'globe' && (
          <GlobeView
            points={points}
            arcs={arcs}
            visitedCountries={visited}
            homeCountries={homes}
            selectedId={selectedStopId}
            activeDay={activeDay}
            focus={focus}
            onMapClick={onMapClick}
            onSelect={(id) => select(id)}
          />
        )}
        {view === 'flat' && (
          <Suspense fallback={<div className="stage-hint">Carregando mapa…</div>}>
            <FlatMap points={points} arcs={arcs} visitedCountries={visited} selectedId={selectedStopId} activeDay={activeDay} onMapClick={onMapClick} onSelect={(id) => select(id)} onMove={onMove} />
          </Suspense>
        )}
        {view === 'street' && (
          <Suspense fallback={<div className="stage-hint">Carregando mapa de ruas…</div>}>
            <StreetMap points={points} arcs={arcs} places={trip.places} selectedId={selectedStopId} onMapClick={onMapClick} onSelect={(id) => select(id)} />
          </Suspense>
        )}

        {activeDay != null ? <DayInfo day={activeDay} onClose={() => (setDay(undefined), setPlaying(false))} cumulative={daily(budget)} /> : (
          view !== 'street' && (
            <div className="stage-hint">
              Clique no mapa para adicionar uma parada · {view === 'globe' ? 'arraste para girar' : 'arraste uma cidade para movê-la'} · role para dar zoom
            </div>
          )
        )}
      </div>

      <div className="timeline">
        <button
          className="btn primary icon"
          aria-label={playing ? 'Pausar' : 'Reproduzir a viagem dia a dia'}
          title={playing ? 'Pausar' : 'Reproduzir a viagem'}
          onClick={() => {
            if (!playing && (activeDay == null || activeDay >= days)) setDay(1);
            select(undefined);
            setPlaying(!playing);
          }}
        >
          {playing ? <IconPause /> : <IconPlay />}
        </button>
        <DayChips days={days} />
      </div>

      <aside className="side" aria-label="Editor da rota">
        {selectedStopId && trip.stops.some((s) => s.id === selectedStopId) ? <StopDetail stopId={selectedStopId} /> : <RouteEditor />}
      </aside>

      {pending && <AddStopDialog at={pending} onClose={() => setPending(null)} />}
    </div>
  );
}

function DayChips({ days }: { days: number }) {
  const trip = useTrip((s) => s.trip);
  const sched = useSchedule();
  const { activeDay, setDay, select, setPlaying } = useUi();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>(`[data-day="${activeDay}"]`);
    el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [activeDay]);
  return (
    <div className="days" ref={ref} role="group" aria-label="Dias da viagem">
      {Array.from({ length: days }, (_, i) => i + 1).map((d) => {
        const s = stopForDay(sched, d);
        const date = addDays(trip.startDate, d - 1);
        return (
          <button
            key={d}
            data-day={d}
            className="daychip"
            aria-pressed={activeDay === d}
            title={s?.name}
            onClick={() => {
              setPlaying(false);
              select(undefined);
              setDay(activeDay === d ? undefined : d);
            }}
          >
            <small>{fmtWeekday(date)}</small>
            <b>{date.slice(8)}</b>
            <small>{fmtMonthShort(date)}</small>
            <div className="bar" style={{ background: s ? countryColor(s.country) : 'var(--line)' }} />
          </button>
        );
      })}
    </div>
  );
}

function DayInfo({ day, onClose, cumulative }: { day: number; onClose: () => void; cumulative: { day: number; spend: number; cumulative: number }[] }) {
  const trip = useTrip((s) => s.trip);
  const sched = useSchedule();
  const s = stopForDay(sched, day);
  const date = addDays(trip.startDate, day - 1);
  const places = trip.places.filter((p) => p.day === day && p.status !== 'idea');
  const arriving = sched.find((x) => x.dayStart === day && x.index > 0);
  const isLast = day > 1 && day === totalDays(trip);
  const c = cumulative[day];
  return (
    <div className="dayinfo" role="status" aria-live="polite">
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        <div>
          <small className="muted">
            Dia {day} · {fmtWeekday(date)}, {fmtDay(date)}
          </small>
          <h3>
            {arriving ? `Chegada em ${s?.name}` : s?.name}
            {day === 1 && ' — começo da viagem'}
            {isLast && ' — volta para casa'}
          </h3>
        </div>
        <button className="btn ghost icon" aria-label="Fechar" onClick={onClose}>
          <IconClose />
        </button>
      </div>
      {(day === 1 || isLast) && <FlightNote dir={day === 1 ? 'out' : 'back'} />}
      <ul>
        {places.map((p) => (
          <li key={p.id}>
            <span>{p.name}</span>
            <span className="faint">{PRIORITY_LABEL[p.priority]}</span>
          </li>
        ))}
        {!places.length && <li className="muted">Dia livre ou de deslocamento.</li>}
      </ul>
      {c && (
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10, fontSize: 13 }} className="muted num">
          <span>Gasto no dia ≈ {fmt(c.spend, 'BRL')}</span>
          <span>Acumulado {fmt(c.cumulative, 'BRL')}</span>
        </div>
      )}
    </div>
  );
}

function AddStopDialog({ at, onClose }: { at: { lat: number; lng: number }; onClose: () => void }) {
  const trip = useTrip((s) => s.trip);
  const selectedStopId = useUi((s) => s.selectedStopId);
  const near = nearestCity(at.lat, at.lng);
  const [name, setName] = useState(near?.name ?? '');
  const [country, setCountry] = useState(near?.country ?? 'CN');
  const [nights, setNights] = useState(2);
  const [after, setAfter] = useState(selectedStopId ?? trip.stops[trip.stops.length - 1]?.id ?? '');
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const lat = near?.lat ?? at.lat;
  const lng = near?.lng ?? at.lng;
  return (
    <dialog ref={ref} className="dlg" onClose={onClose} aria-labelledby="add-stop-title">
      <form
        method="dialog"
        onSubmit={(e) => {
          e.preventDefault();
          const id = addStop({ name: name.trim() || `Ponto ${lat.toFixed(2)}, ${lng.toFixed(2)}`, country, lat, lng }, { afterId: after || undefined, nights });
          useUi.getState().select(id);
          ref.current?.close();
        }}
      >
        <header>
          <h2 id="add-stop-title">Nova parada</h2>
          <button type="button" className="btn ghost icon" aria-label="Cancelar" onClick={() => ref.current?.close()}>
            <IconClose />
          </button>
        </header>
        <div className="body">
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            {near ? `Cidade mais próxima do clique: ${near.name}.` : 'Nenhuma cidade conhecida por perto; usando as coordenadas do clique.'} ({lat.toFixed(3)}, {lng.toFixed(3)})
          </p>
          <label className="f">
            Nome
            <input className="in" value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="Ex.: Hangzhou" />
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 110px', gap: 10 }}>
            <label className="f">
              País
              <select className="in" value={country} onChange={(e) => setCountry(e.target.value)}>
                {Object.entries(COUNTRIES).map(([code, c]) => (
                  <option key={code} value={code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="f">
              Noites
              <input className="in num" type="number" min={0} value={nights} onChange={(e) => setNights(Math.max(0, Number(e.target.value) || 0))} />
            </label>
          </div>
          <label className="f">
            Inserir depois de
            <select className="in" value={after} onChange={(e) => setAfter(e.target.value)}>
              <option value="">(no fim da rota)</option>
              {trip.stops.map((s, i) => (
                <option key={s.id} value={s.id}>
                  {i + 1}. {s.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <footer>
          <button type="button" className="btn" onClick={() => ref.current?.close()}>
            Cancelar
          </button>
          <button type="submit" className="btn primary">
            Adicionar à rota
          </button>
        </footer>
      </form>
    </dialog>
  );
}
