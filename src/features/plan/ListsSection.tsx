import { useState } from 'react';
import { fmt, fmtMonth, toBRL } from '../../domain/money';
import type { Money } from '../../domain/types';
import { addCheck, addShop, removeCheck, removeShop, updateCheck, updateShop } from '../../store/actions';
import { useTrip } from '../../store/useTrip';
import { IconPlus, IconTrash } from '../../ui/icons';
import { MoneyField, TextField } from '../../ui/inputs';

export function ShopSection() {
  const trip = useTrip((s) => s.trip);
  const [name, setName] = useState('');
  const [price, setPrice] = useState<Money>({ amount: 0, currency: 'CNY' });
  const [who, setWho] = useState(trip.travelers[0]?.id ?? '');
  const total = trip.shop.reduce((s, it) => s + toBRL(it.price, trip.rates), 0);
  const bought = trip.shop.filter((s) => s.bought).reduce((s, it) => s + toBRL(it.price, trip.rates), 0);

  return (
    <section className="card" id="compras">
      <header>
        <div>
          <h2>Compras</h2>
          <p className="num">
            {fmt(total, 'BRL')} planejados · {fmt(bought, 'BRL')} já comprados
          </p>
        </div>
      </header>
      <div style={{ display: 'grid', gap: 2 }}>
        {trip.shop.map((it) => {
          const who = trip.travelers.find((t) => t.id === it.travelerId);
          return (
            <div key={it.id} style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0,1fr) minmax(0,170px) auto', gap: 6, alignItems: 'center', padding: '4px 0', opacity: it.bought ? 0.6 : 1 }}>
              <input type="checkbox" aria-label={`Comprado: ${it.name}`} checked={it.bought} onChange={(e) => updateShop(it.id, { bought: e.target.checked })} style={{ width: 18, height: 18, accentColor: 'var(--rose)' }} />
              <div>
                <TextField value={it.name} onChange={(n) => updateShop(it.id, { name: n })} className="bare" label="Item" />
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', paddingLeft: 4 }}>
                  {who && (
                    <span className="tag">
                      <i className="dot" style={{ background: who.color }} /> {who.name}
                    </span>
                  )}
                  <select className="in bare" aria-label="Onde comprar" value={it.stopId ?? ''} onChange={(e) => updateShop(it.id, { stopId: e.target.value || undefined })} style={{ width: 'auto', minHeight: 26, fontSize: 12, padding: '0 4px' }}>
                    <option value="">Qualquer lugar</option>
                    {trip.stops.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <MoneyField value={it.price} onChange={(p) => updateShop(it.id, { price: p })} label="Preço" />
              <button className="btn ghost icon small danger" aria-label={`Remover ${it.name}`} onClick={() => removeShop(it.id)}>
                <IconTrash size={16} />
              </button>
            </div>
          );
        })}
        {!trip.shop.length && <div className="empty">Lista vazia.</div>}
      </div>
      <form
        className="addrow"
        style={{ gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr)' }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim() || !who) return;
          addShop({ name: name.trim(), price, travelerId: who, bought: false });
          setName('');
          setPrice({ ...price, amount: 0 });
        }}
      >
        <input className="in" value={name} placeholder="Novo item (ex.: chá Longjing)" aria-label="Novo item de compra" onChange={(e) => setName(e.target.value)} />
        <MoneyField value={price} onChange={setPrice} label="Preço" />
        <select className="in" aria-label="Quem paga" value={who} onChange={(e) => setWho(e.target.value)}>
          {trip.travelers.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <button className="btn primary" type="submit">
          <IconPlus size={16} /> Adicionar
        </button>
      </form>
    </section>
  );
}

export function ChecklistSection() {
  const trip = useTrip((s) => s.trip);
  const [text, setText] = useState('');
  const done = trip.checklist.filter((c) => c.done).length;
  const items = [...trip.checklist].sort((a, b) => Number(a.done) - Number(b.done) || (a.dueMonth ?? '9999').localeCompare(b.dueMonth ?? '9999'));
  return (
    <section className="card" id="checklist">
      <header>
        <div>
          <h2>Checklist</h2>
          <p>
            {done} de {trip.checklist.length} feitos
          </p>
        </div>
      </header>
      <div className="meter" style={{ marginTop: -4, marginBottom: 10 }}>
        <i style={{ width: `${trip.checklist.length ? (done / trip.checklist.length) * 100 : 0}%`, background: 'var(--ok)' }} />
      </div>
      <div style={{ display: 'grid', gap: 2 }}>
        {items.map((c) => {
          const who = trip.travelers.find((t) => t.id === c.travelerId);
          return (
            <div key={c.id} style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0,1fr) auto', gap: 10, alignItems: 'start', padding: '6px 0', opacity: c.done ? 0.55 : 1 }}>
              <input type="checkbox" checked={c.done} aria-label={c.text} onChange={(e) => updateCheck(c.id, { done: e.target.checked })} style={{ width: 18, height: 18, marginTop: 3, accentColor: 'var(--ok)' }} />
              <div>
                <span style={{ textDecoration: c.done ? 'line-through' : undefined }}>{c.text}</span>
                <div style={{ display: 'flex', gap: 6, marginTop: 2, flexWrap: 'wrap' }}>
                  {who && (
                    <span className="tag">
                      <i className="dot" style={{ background: who.color }} /> {who.name}
                    </span>
                  )}
                  {c.dueMonth && <span className="tag">até {fmtMonth(c.dueMonth)}</span>}
                </div>
              </div>
              <button className="btn ghost icon small danger" aria-label={`Remover: ${c.text}`} onClick={() => removeCheck(c.id)}>
                <IconTrash size={16} />
              </button>
            </div>
          );
        })}
      </div>
      <form
        className="addrow"
        style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          addCheck(text.trim());
          setText('');
        }}
      >
        <input className="in" value={text} placeholder="Nova tarefa…" aria-label="Nova tarefa" onChange={(e) => setText(e.target.value)} />
        <button className="btn primary" type="submit">
          <IconPlus size={16} /> Adicionar
        </button>
      </form>
    </section>
  );
}
