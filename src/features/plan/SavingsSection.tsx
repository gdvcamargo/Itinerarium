import { useState } from 'react';
import { fmt, fmtMonth, fmtPct, today } from '../../domain/money';
import { savingMonths, savingsPlan } from '../../domain/selectors';
import { addDeposit, removeDeposit } from '../../store/actions';
import { useTrip } from '../../store/useTrip';
import { useBudget } from '../../ui/hooks';
import { IconPlus, IconTrash } from '../../ui/icons';
import { NumField } from '../../ui/inputs';

export function SavingsSection() {
  const trip = useTrip((s) => s.trip);
  const b = useBudget();
  const plans = savingsPlan(trip, b);
  const months = savingMonths(trip);
  const [who, setWho] = useState(trip.travelers[0]?.id ?? '');
  const [month, setMonth] = useState(today().slice(0, 7));
  const [amount, setAmount] = useState(0);
  const deposits = [...trip.savings.deposits].sort((a, b) => b.month.localeCompare(a.month));

  return (
    <section className="card" id="poupanca">
      <header>
        <div>
          <h2>Poupança</h2>
          <p>
            Meta = sua parte no cenário atual. {months.length} meses de {fmtMonth(trip.savings.startMonth)} até o mês anterior à viagem.
          </p>
        </div>
        <label className="f" style={{ minWidth: 160 }}>
          Começo da poupança
          <input
            className="in"
            type="month"
            value={trip.savings.startMonth}
            onChange={(e) => e.target.value && useTrip.getState().update((t) => void (t.savings.startMonth = e.target.value))}
          />
        </label>
      </header>
      <div className="kpis">
        {plans.map((p) => (
          <div className="kpi" key={p.traveler.id}>
            <small style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <i className="dot" style={{ background: p.traveler.color }} /> {p.traveler.name}
            </small>
            <b className="num">
              {fmt(p.saved, p.traveler.currency)} <span className="faint" style={{ fontSize: 14, fontWeight: 400 }}>de {fmt(p.target, p.traveler.currency)}</span>
            </b>
            <div className="meter">
              <i style={{ width: `${p.progress * 100}%`, background: p.traveler.color }} />
            </div>
            <span className="num">
              {fmtPct(p.progress)} · faltam {fmt(p.remaining, p.traveler.currency)} → {fmt(p.monthlyNeeded, p.traveler.currency)}/mês
            </span>
          </div>
        ))}
      </div>
      <form
        className="addrow"
        style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr) minmax(0,1fr) auto' }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!who || amount <= 0) return;
          addDeposit({ travelerId: who, month, amount });
          setAmount(0);
        }}
      >
        <select className="in" aria-label="Quem guardou" value={who} onChange={(e) => setWho(e.target.value)}>
          {trip.travelers.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} ({t.currency})
            </option>
          ))}
        </select>
        <input className="in" type="month" aria-label="Mês" value={month} onChange={(e) => setMonth(e.target.value)} />
        <NumField value={amount} min={0} label="Valor guardado" onChange={setAmount} />
        <button className="btn primary" type="submit">
          <IconPlus size={16} /> Registrar depósito
        </button>
      </form>
      {deposits.length > 0 ? (
        <table className="tbl" style={{ marginTop: 12 }}>
          <thead>
            <tr>
              <th>Mês</th>
              <th>Quem</th>
              <th className="right">Valor</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {deposits.map((d) => {
              const t = trip.travelers.find((x) => x.id === d.travelerId);
              return (
                <tr key={d.id}>
                  <td>{fmtMonth(d.month)}</td>
                  <td>{t?.name}</td>
                  <td className="right num">{fmt(d.amount, t?.currency ?? 'BRL')}</td>
                  <td className="right">
                    <button className="btn ghost icon small danger" aria-label="Remover depósito" onClick={() => removeDeposit(d.id)}>
                      <IconTrash size={16} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <p className="muted" style={{ fontSize: 14 }}>
          Nenhum depósito ainda. Registre o que guardar a cada mês para acompanhar a curva em Analytics.
        </p>
      )}
    </section>
  );
}
