import { endDate } from '../../domain/budget';
import { fmt, fmtDay, fmtPct, fromBRL } from '../../domain/money';
import { monthsUntil, savingsPlan } from '../../domain/selectors';
import { SCENARIOS } from '../../domain/types';
import { useTrip } from '../../store/useTrip';
import { useBudget } from '../../ui/hooks';
import { TextField } from '../../ui/inputs';
import { AgendaSection } from './AgendaSection';
import { BudgetSection } from './BudgetSection';
import { FxBar } from './FxBar';
import { ChecklistSection, ShopSection } from './ListsSection';
import { SavingsSection } from './SavingsSection';
import { RatesSection, TravelersSection } from './SettingsSection';

const SECTIONS = [
  ['orcamento', 'Orçamento'],
  ['roteiro', 'Roteiro dia a dia'],
  ['compras', 'Compras'],
  ['checklist', 'Checklist'],
  ['poupanca', 'Poupança'],
  ['taxas', 'Diárias e fontes'],
  ['viajantes', 'Viajantes'],
] as const;

export default function PlanPage() {
  const trip = useTrip((s) => s.trip);
  const b = useBudget();
  const plans = savingsPlan(trip, b);
  const months = monthsUntil(trip);
  const scenario = SCENARIOS.find((s) => s.id === trip.scenario)!;
  const committed = b.total ? (b.paid + b.booked) / b.total : 0;
  const n = trip.travelers.length || 1;

  return (
    <div className="page">
      <FxBar />
      <section className="hero">
        <div style={{ display: 'grid', gap: 14, alignContent: 'start' }}>
          <div>
            <TextField value={trip.name} onChange={(name) => useTrip.getState().update((t) => void (t.name = name))} className="bare" label="Nome da viagem" />
            <h1 style={{ marginTop: 6 }}>
              {b.days} dias, <b>{fmt(b.total, 'BRL')}</b> para {n === 1 ? 'você' : `${n} pessoas`}
            </h1>
            <p className="muted" style={{ margin: '8px 0 0' }}>
              {fmtDay(trip.startDate)} a {fmtDay(endDate(trip))} de {trip.startDate.slice(0, 4)} · cenário {scenario.label.toLowerCase()} ({scenario.hint.toLowerCase()}) · faltam {months} meses
            </p>
          </div>
          <div className="kpis">
            {trip.travelers.map((t) => {
              const v = fromBRL(b.byTraveler[t.id] ?? 0, t.currency, trip.rates);
              const flight = fromBRL(b.lines.filter((l) => l.kind === 'flight' && l.refId === t.id).reduce((a, l) => a + l.brl, 0), t.currency, trip.rates);
              return (
                <div className="kpi big" key={t.id} style={{ borderColor: t.color }}>
                  <small style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <i className="dot" style={{ background: t.color }} /> {t.name}
                  </small>
                  <b className="num">{fmt(v, t.currency)}</b>
                  <span>
                    {fmt(v - flight, t.currency)} sem a passagem · {fmt((v - flight) / Math.max(1, b.days), t.currency)}/dia
                  </span>
                </div>
              );
            })}
          </div>
        </div>
        <div className="kpis" style={{ alignContent: 'start' }}>
          <div className="kpi">
            <small>Já reservado ou pago</small>
            <b className="num">{fmtPct(committed)}</b>
            <div className="meter">
              <i style={{ width: `${committed * 100}%` }} />
            </div>
            <span className="num">{fmt(b.paid + b.booked, 'BRL')} de {fmt(b.total, 'BRL')}</span>
          </div>
          {plans.map((p) => (
            <div className="kpi" key={p.traveler.id}>
              <small>Guardar por mês — {p.traveler.name}</small>
              <b className="num">{fmt(p.monthlyNeeded, p.traveler.currency)}</b>
              <div className="meter">
                <i style={{ width: `${p.progress * 100}%`, background: p.traveler.color }} />
              </div>
              <span className="num">
                {fmt(p.saved, p.traveler.currency)} guardados ({fmtPct(p.progress)})
              </span>
            </div>
          ))}
          <div className="kpi">
            <small>Ideias fora do orçamento</small>
            <b className="num">{fmt(b.ideas, 'BRL')}</b>
            <span>passeios marcados como “ideia”</span>
          </div>
        </div>
      </section>

      <nav className="sectnav" aria-label="Seções do planejamento">
        {SECTIONS.map(([id, label]) => (
          <a key={id} href={`#planejar`} onClick={(e) => (e.preventDefault(), document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }))}>
            {label}
          </a>
        ))}
      </nav>

      <BudgetSection />
      <AgendaSection />
      <div className="grid2">
        <ShopSection />
        <ChecklistSection />
      </div>
      <SavingsSection />
      <RatesSection />
      <TravelersSection />
      <p className="faint" style={{ fontSize: 12 }}>
        Valores iniciais pesquisados em 11/12/2026 para dezembro de 2027 (fontes em Diárias e fontes). Câmbio: 1 USD = {fmt(trip.rates.USD, 'BRL', { cents: true })}.
      </p>
    </div>
  );
}
