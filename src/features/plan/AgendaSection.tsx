import { useState } from 'react';
import { stopForDay } from '../../domain/budget';
import { COUNTRIES, countryColor } from '../../domain/geo';
import { addDays, fmt, fmtDay, fmtWeekday } from '../../domain/money';
import { PRIORITY_LABEL } from '../../domain/types';
import { addPlace } from '../../store/actions';
import { useTrip } from '../../store/useTrip';
import { useSchedule } from '../../ui/hooks';
import { IconPlus } from '../../ui/icons';
import { FlightNote } from '../shared/FlightNote';
import { PlaceRow } from '../shared/PlaceRow';

export function AgendaSection() {
  const trip = useTrip((s) => s.trip);
  const sched = useSchedule();
  const [editing, setEditing] = useState(false);
  const days = sched.length ? sched[sched.length - 1].dayStart + sched[sched.length - 1].days - 1 : 0;
  const unscheduled = trip.places.filter((p) => p.day == null);

  return (
    <section className="card" id="roteiro">
      <header>
        <div>
          <h2>Roteiro dia a dia</h2>
          <p>Pontos turísticos por dia. Os marcados como “ideia” aparecem esmaecidos e não entram no orçamento.</p>
        </div>
        <button className="btn" onClick={() => setEditing(!editing)} aria-pressed={editing}>
          {editing ? 'Concluir edição' : 'Editar pontos'}
        </button>
      </header>
      <div className="agenda">
        {Array.from({ length: days }, (_, i) => i + 1).map((d) => {
          const s = stopForDay(sched, d);
          const date = addDays(trip.startDate, d - 1);
          const places = trip.places.filter((p) => p.day === d);
          const travel = sched.find((x) => x.dayStart === d && x.index > 0);
          return (
            <div className="aday" key={d}>
              <div className="when">
                <b className="num">{d}</b>
                <small>
                  {fmtWeekday(date)}, {fmtDay(date)}
                </small>
              </div>
              <div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}>
                  <i className="dot" style={{ background: s ? countryColor(s.country) : 'var(--line)' }} />
                  <b>{travel ? `${sched[travel.index - 1].name} → ${travel.name}` : s?.name}</b>
                </div>
                {(d === 1 || d === days) && <FlightNote dir={d === 1 ? 'out' : 'back'} />}
                {editing ? (
                  <>
                    {places.map((p) => (
                      <PlaceRow key={p.id} place={p} stop={sched.find((x) => x.id === p.stopId)} />
                    ))}
                    {s && <QuickAdd stopId={s.id} day={d} currency={COUNTRIES[s.country]?.currency ?? 'USD'} />}
                  </>
                ) : (
                  <ul>
                    {places.map((p) => (
                      <li key={p.id} style={{ opacity: p.status === 'idea' ? 0.55 : 1 }}>
                        <span>
                          {p.name}
                          {p.status === 'idea' && <span className="faint"> · ideia</span>}
                        </span>
                        <span className={`tag ${p.priority === 'must' ? 'cn' : ''}`}>{PRIORITY_LABEL[p.priority]}</span>
                        <span className="num faint" style={{ minWidth: 70, textAlign: 'right' }}>
                          {p.price.amount ? fmt(p.price.amount, p.price.currency) : 'grátis'}
                        </span>
                      </li>
                    ))}
                    {!places.length && <li className="faint">Livre</li>}
                  </ul>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {unscheduled.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <h3>Sem dia definido</h3>
          {unscheduled.map((p) => (
            <PlaceRow key={p.id} place={p} stop={sched.find((x) => x.id === p.stopId)} />
          ))}
        </div>
      )}
    </section>
  );
}

function QuickAdd({ stopId, day, currency }: { stopId: string; day: number; currency: 'BRL' | 'USD' | 'CNY' | 'JPY' | 'EUR' | 'KRW' | 'THB' }) {
  const [name, setName] = useState('');
  return (
    <form
      style={{ display: 'flex', gap: 6, marginTop: 6 }}
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        addPlace({ stopId, day, name: name.trim(), kind: 'Passeio', price: { amount: 0, currency }, priority: 'medium', status: 'planned' });
        setName('');
      }}
    >
      <input className="in" value={name} placeholder={`Adicionar no dia ${day}…`} aria-label={`Adicionar ponto no dia ${day}`} onChange={(e) => setName(e.target.value)} />
      <button className="btn icon" type="submit" aria-label="Adicionar">
        <IconPlus size={16} />
      </button>
    </form>
  );
}
