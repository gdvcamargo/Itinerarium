import type { ScheduledStop } from '../../domain/budget';
import { PLACE_STATUS_LABEL, PRIORITY_LABEL, type Place, type PlaceStatus, type Priority } from '../../domain/types';
import { removePlace, updatePlace } from '../../store/actions';
import { IconTrash } from '../../ui/icons';
import { MoneyField, TextField } from '../../ui/inputs';

/** Linha editável de ponto turístico (usada na Viagem e no Planejar). */
export function PlaceRow({ place, stop, compact }: { place: Place; stop?: ScheduledStop; compact?: boolean }) {
  const days = stop ? Array.from({ length: Math.max(1, stop.days || stop.nights || 1) }, (_, i) => stop.dayStart + i) : [];
  return (
    <div style={{ display: 'grid', gap: 6, padding: '8px 0', borderBottom: '1px solid color-mix(in srgb, var(--line) 55%, transparent)', opacity: place.status === 'idea' ? 0.75 : 1 }}>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <TextField value={place.name} onChange={(name) => updatePlace(place.id, { name })} className="bare" label="Nome do ponto turístico" />
        <button className="btn ghost icon small danger" aria-label={`Remover ${place.name}`} onClick={() => removePlace(place.id)}>
          <IconTrash size={16} />
        </button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: compact ? 'repeat(2, minmax(0,1fr))' : 'repeat(4, minmax(0,1fr))', gap: 6 }}>
        {stop && (
          <select className="in" aria-label="Dia" value={place.day ?? ''} onChange={(e) => updatePlace(place.id, { day: e.target.value ? Number(e.target.value) : undefined })}>
            <option value="">Sem dia</option>
            {days.map((d) => (
              <option key={d} value={d}>
                Dia {d}
              </option>
            ))}
          </select>
        )}
        <MoneyField value={place.price} label="Preço por pessoa" onChange={(price) => updatePlace(place.id, { price })} />
        <select className="in" aria-label="Prioridade" value={place.priority} onChange={(e) => updatePlace(place.id, { priority: e.target.value as Priority })}>
          {(Object.keys(PRIORITY_LABEL) as Priority[]).map((p) => (
            <option key={p} value={p}>
              {PRIORITY_LABEL[p]}
            </option>
          ))}
        </select>
        <select className="in" aria-label="Status" value={place.status} onChange={(e) => updatePlace(place.id, { status: e.target.value as PlaceStatus })}>
          {(Object.keys(PLACE_STATUS_LABEL) as PlaceStatus[]).map((p) => (
            <option key={p} value={p}>
              {PLACE_STATUS_LABEL[p]}
              {p === 'idea' ? ' (fora do orçamento)' : ''}
            </option>
          ))}
        </select>
      </div>
      {place.notes && <small className="faint">{place.notes}</small>}
    </div>
  );
}
