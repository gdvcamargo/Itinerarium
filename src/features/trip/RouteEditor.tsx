import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Fragment, useMemo } from 'react';
import { endDate, resolveLegs, totalDays, type ResolvedLeg, type ScheduledStop } from '../../domain/budget';
import { countryName } from '../../domain/geo';
import { fmt, fmtDay, toBRL } from '../../domain/money';
import { LEG_MODE_LABEL, STATUS_LABEL, type LegMode, type Status } from '../../domain/types';
import { addStop, moveStop, removeStop, setLeg, updateStop, updateTraveler } from '../../store/actions';
import { useTrip, useUi } from '../../store/useTrip';
import { useSchedule } from '../../ui/hooks';
import { IconGrip, IconMinus, IconPlus, IconTrash, MODE_ICON } from '../../ui/icons';
import { NumField } from '../../ui/inputs';
import { CitySearch } from './CitySearch';
import { MODE_COLOR } from './mapData';

export function RouteEditor() {
  const trip = useTrip((s) => s.trip);
  const sched = useSchedule();
  const legs = useMemo(() => resolveLegs(trip), [trip]);
  const { selectedStopId, select } = useUi();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = trip.stops.findIndex((s) => s.id === e.active.id);
    const to = trip.stops.findIndex((s) => s.id === e.over!.id);
    if (from >= 0 && to >= 0) moveStop(from, to);
  };

  const first = sched[0];
  const last = sched[sched.length - 1];

  return (
    <>
      <section>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
          <h2>Rota</h2>
          <span className="muted num" style={{ fontSize: 13 }}>
            {trip.stops.length} paradas · {totalDays(trip)} dias · até {fmtDay(endDate(trip))}
          </span>
        </div>
        <label className="f" style={{ marginTop: 10 }}>
          Chegada na primeira cidade
          <input
            className="in"
            type="date"
            value={trip.startDate}
            onChange={(e) => e.target.value && useTrip.getState().update((t) => void (t.startDate = e.target.value))}
          />
        </label>
      </section>

      <section style={{ display: 'grid', gap: 6 }}>
        {first &&
          trip.travelers.map((t) => (
            <IntlRow key={`in${t.id}`} travelerId={t.id} dir="out" label={`Ida · ${t.home.name} → ${first.name}`} />
          ))}

        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={trip.stops.map((s) => s.id)} strategy={verticalListSortingStrategy}>
            <div className="stops">
              {sched.map((s, i) => (
                <Fragment key={s.id}>
                  <StopRow stop={s} selected={s.id === selectedStopId} onSelect={() => select(s.id === selectedStopId ? undefined : s.id)} />
                  {i < legs.length && <LegRow leg={legs[i]} />}
                </Fragment>
              ))}
            </div>
          </SortableContext>
        </DndContext>

        {last && trip.travelers.length > 0 && (
          <div style={{ display: 'grid', gap: 6, marginTop: 6 }}>
            <small className="faint">
              Volta para casa · {fmtDay(endDate(trip))}, dia {totalDays(trip)}
            </small>
            {trip.travelers.map((t) => (
              <IntlRow key={`back${t.id}`} travelerId={t.id} dir="back" label={`Volta · ${last.name} → ${t.home.name}`} />
            ))}
          </div>
        )}
        {!trip.stops.length && <div className="empty">Nenhuma parada. Busque uma cidade abaixo ou clique no mapa.</div>}
      </section>

      <section>
        <CitySearch
          onPick={(p) => {
            const id = addStop(p, { afterId: selectedStopId });
            select(id);
          }}
          placeholder={selectedStopId ? 'Adicionar cidade depois da selecionada…' : 'Adicionar cidade ao fim da rota…'}
        />
        <p className="faint" style={{ fontSize: 12, margin: '8px 0 0' }}>
          Também dá para clicar no mapa. No mapa 2D, arraste uma cidade para mudar a posição dela.
        </p>
      </section>
    </>
  );
}

function IntlRow({ travelerId, label, dir }: { travelerId: string; label: string; dir: 'out' | 'back' }) {
  const trip = useTrip((s) => s.trip);
  const t = trip.travelers.find((x) => x.id === travelerId)!;
  const key = dir === 'out' ? 'intlFlight' : 'returnFlight';
  const statusKey = dir === 'out' ? 'intlFlightStatus' : 'returnFlightStatus';
  const prices = t[key];
  return (
    <div className="leg" style={{ gridTemplateColumns: '22px minmax(0,1fr)' }}>
      <span className="dot" style={{ background: t.color, margin: 'auto' }} />
      <div className="row">
        <span style={{ color: 'var(--ink)' }}>{t.name}</span>
        <span>{label}</span>
        <span style={{ marginLeft: 'auto' }} className="num">
          <NumField
            width={96}
            value={prices[trip.scenario]}
            min={0}
            label={`Passagem de ${dir === 'out' ? 'ida' : 'volta'} de ${t.name} (${t.currency})`}
            onChange={(v) => updateTraveler(t.id, { [key]: { ...prices, [trip.scenario]: v } })}
          />
        </span>
        <span className="faint">{t.currency}</span>
        <StatusSelect value={t[statusKey]} onChange={(s) => updateTraveler(t.id, { [statusKey]: s })} />
      </div>
    </div>
  );
}

function StopRow({ stop, selected, onSelect }: { stop: ScheduledStop; selected: boolean; onSelect: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: stop.id });
  return (
    <div
      ref={setNodeRef}
      className={`stop${selected ? ' sel' : ''}`}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.7 : 1, zIndex: isDragging ? 3 : undefined, position: 'relative' }}
    >
      <button className="grip" aria-label={`Reordenar ${stop.name}`} {...attributes} {...listeners}>
        <IconGrip />
      </button>
      <div onClick={onSelect} style={{ cursor: 'pointer' }}>
        <div className="name">
          <span className="tag" style={{ padding: '0 6px' }}>{stop.index + 1}</span>
          {stop.name}
          <span className={`tag ${stop.country === 'CN' ? 'cn' : stop.country === 'JP' ? 'jp' : ''}`}>{countryName(stop.country)}</span>
        </div>
        <div className="meta num">
          {fmtDay(stop.arrive)} → {fmtDay(stop.depart)} · dia {stop.dayStart}
          {stop.nights > 1 ? `–${stop.dayEnd}` : ''}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <div className="nights" aria-label="Noites">
          <button className="btn ghost icon small" aria-label="Menos uma noite" onClick={() => updateStop(stop.id, { nights: Math.max(0, stop.nights - 1) })}>
            <IconMinus size={15} />
          </button>
          <b title="noites">{stop.nights}</b>
          <button className="btn ghost icon small" aria-label="Mais uma noite" onClick={() => updateStop(stop.id, { nights: stop.nights + 1 })}>
            <IconPlus size={15} />
          </button>
        </div>
        <button className="btn ghost icon small danger" aria-label={`Remover ${stop.name}`} onClick={() => removeStop(stop.id)}>
          <IconTrash size={16} />
        </button>
      </div>
    </div>
  );
}

function LegRow({ leg }: { leg: ResolvedLeg }) {
  const trip = useTrip((s) => s.trip);
  const Icon = MODE_ICON[leg.mode];
  const base = trip.legs[leg.key] ?? { mode: leg.mode, status: leg.status };
  const n = trip.travelers.length || 1;
  const brl = toBRL(leg.perPerson, trip.rates);
  return (
    <div className="leg">
      <div className="rail" />
      <div className="row">
        <span style={{ color: MODE_COLOR[leg.mode], display: 'inline-flex' }}>
          <Icon size={17} />
        </span>
        <select
          className="in"
          aria-label="Meio de transporte"
          value={leg.mode}
          onChange={(e) => setLeg(leg.key, base, { mode: e.target.value as LegMode, price: undefined, durationH: undefined })}
        >
          {(Object.keys(LEG_MODE_LABEL) as LegMode[]).map((m) => (
            <option key={m} value={m}>
              {LEG_MODE_LABEL[m]}
            </option>
          ))}
        </select>
        <NumField
          value={Math.round(leg.perPerson.amount)}
          min={0}
          label="Preço por pessoa"
          onChange={(amount) => setLeg(leg.key, base, { price: { amount, currency: leg.perPerson.currency } })}
        />
        <span className="faint">{leg.perPerson.currency}/pessoa</span>
        {leg.estimated ? (
          <span className="tag warn" title="Estimado pela distância; digite um valor para fixar">auto</span>
        ) : (
          <button className="tag" style={{ cursor: 'pointer' }} title="Voltar para a estimativa automática" onClick={() => setLeg(leg.key, base, { price: undefined })}>
            fixo ×
          </button>
        )}
        <span className="num" title={`${n} viajante(s)`}>
          ≈ {fmt(brl * n, 'BRL')} · {leg.durationH.toLocaleString('pt-BR')}h
        </span>
        <StatusSelect value={leg.status} onChange={(status) => setLeg(leg.key, base, { status })} />
      </div>
    </div>
  );
}

export function StatusSelect({ value, onChange }: { value: Status; onChange: (s: Status) => void }) {
  return (
    <select className="in" aria-label="Status" value={value} onChange={(e) => onChange(e.target.value as Status)} style={{ width: 'auto', minHeight: 30, padding: '2px 6px', fontSize: 13 }}>
      {(Object.keys(STATUS_LABEL) as Status[]).map((s) => (
        <option key={s} value={s}>
          {STATUS_LABEL[s]}
        </option>
      ))}
    </select>
  );
}

