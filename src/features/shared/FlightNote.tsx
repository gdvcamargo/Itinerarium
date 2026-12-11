import { fmt } from '../../domain/money';
import { STATUS_LABEL } from '../../domain/types';
import { useTrip } from '../../store/useTrip';

/** Voos internacionais de cada viajante: chegada no dia 1, volta no último dia. */
export function FlightNote({ dir }: { dir: 'out' | 'back' }) {
  const trip = useTrip((s) => s.trip);
  const first = trip.stops[0];
  const last = trip.stops[trip.stops.length - 1];
  if (!first || !trip.travelers.length) return null;
  return (
    <ul className="flights">
      {trip.travelers.map((t) => {
        const price = (dir === 'out' ? t.intlFlight : t.returnFlight)[trip.scenario] ?? 0;
        const status = dir === 'out' ? t.intlFlightStatus : t.returnFlightStatus;
        return (
          <li key={t.id}>
            <span>
              <i className="dot" style={{ background: t.color }} /> {dir === 'out' ? 'Chega' : 'Volta'} {t.name}:{' '}
              {dir === 'out' ? `${t.home.name} → ${first.name}` : `${last.name} → ${t.home.name}`}
            </span>
            <span className="faint">{STATUS_LABEL[status]}</span>
            <span className="num faint" style={{ minWidth: 70, textAlign: 'right' }}>
              {fmt(price, t.currency)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
