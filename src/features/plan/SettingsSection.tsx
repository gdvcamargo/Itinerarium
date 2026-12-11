import { Fragment } from 'react';
import { CURRENCY_LABEL, fmt, today } from '../../domain/money';
import { CURRENCIES, SCENARIOS, STATUS_LABEL, type RateRow, type ScenarioId, type Status } from '../../domain/types';
import { usedCurrencies } from './FxBar';
import { addTraveler, removeTraveler, updateTraveler } from '../../store/actions';
import { useTrip, useUi } from '../../store/useTrip';
import { IconPlus, IconTrash } from '../../ui/icons';
import { CurrencySelect, NumField, TextField } from '../../ui/inputs';
import { CitySearch } from '../trip/CitySearch';

const SOURCES: [string, string][] = [
  ['Isenção de visto China–Brasil até 31/12/2028', 'https://en.people.cn/n3/2026/1202/c90000-20525242.html'],
  ['Isenção de visto Japão–Brasil até 29/09/2029', 'https://www.jetro.go.jp/biznews/2026/08/72156cc956e6f82f.html'],
  ['Custos diários na China (Trip.com, 2026)', 'https://www.trip.com/guide/info/trip-to-china-cost.html'],
  ['Faixas de orçamento na China', 'https://www.wanderinchina.com/itineraries/planning/china-trip-budget-ranges/'],
  ['Hotéis em Tóquio 2026', 'https://www.japantripcost.com/blog/average-hotel-prices-tokyo-2026'],
  ['Shinkansen Quioto–Odawara (Hakone)', 'https://ekitan.com/en/article/kyoto-to-odawara-shinkansen'],
  ['Hakone Freepass (Odakyu)', 'https://www.hakonenavi.jp/international/en/discount_passes/free_pass'],
  ['Voos Xangai–Osaka', 'https://www.trip.com/flights/shanghai-to-osaka/airfares-sha-osa/'],
  ['Passagens GRU–China (promoções 2026)', 'https://www.melhoresdestinos.com.br/promocao/china-bom-preco-voos-pequim-5616'],
  ['USD/CNY dez/2026', 'https://www.poundsterlinglive.com/data/currencies/usd-pairs/USDCNY-exchange-rate/history/2026'],
  ['Focus: dólar no fim de 2027', 'https://istoedinheiro.com.br/dolar-no-fim-de-2026-continua-em-r-550-projeta-focus'],
];

export function RatesSection() {
  const trip = useTrip((s) => s.trip);
  const update = useTrip((s) => s.update);
  const shown = new Set(usedCurrencies(trip));

  const setRow = (country: string, scenario: ScenarioId, patch: Partial<RateRow>) =>
    update((t) => {
      Object.assign(t.rateTables[country][scenario], patch);
      t.rateTables[country].source = 'manual';
      t.rateTables[country].updatedAt = today();
    });

  return (
    <section className="card" id="taxas">
      <header>
        <div>
          <h2>Diárias e outras moedas</h2>
          <p>O câmbio das moedas da viagem fica no topo da página. Aqui ficam as outras moedas e a reserva de imprevistos.</p>
        </div>
      </header>
      <div className="kpis" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
        {CURRENCIES.filter((c) => c !== 'BRL' && !shown.has(c)).map((c) => (
          <label className="f" key={c}>
            1 {c} ({CURRENCY_LABEL[c]}) em R$
            <NumField
              value={trip.rates[c]}
              digits={5}
              min={0}
              onChange={(v) =>
                update((t) => {
                  t.rates[c] = v;
                  t.ratesMeta = { source: 'manual', updatedAt: today() };
                })
              }
            />
          </label>
        ))}
        <label className="f">
          Reserva de imprevistos (%)
          <NumField value={trip.contingencyPct} min={0} digits={0} onChange={(v) => update((t) => void (t.contingencyPct = Math.min(50, v)))} />
        </label>
      </div>

      <h3 style={{ marginTop: 22 }}>Diárias por país</h3>
      <p className="muted" style={{ fontSize: 13, margin: '4px 0 10px' }}>
        Na moeda local. Quarto = diária do quarto inteiro, dividida entre os viajantes. Comida e transporte local são por pessoa por dia.
      </p>
      <div className="scroll">
        <table className="tbl">
          <thead>
            <tr>
              <th>País</th>
              <th>Cenário</th>
              <th className="right">Quarto/noite</th>
              <th className="right">Comida/dia</th>
              <th className="right">Transp. local/dia</th>
              <th className="right">≈ R$/pessoa/dia</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(trip.rateTables).map(([code, table]) =>
              SCENARIOS.map((s, i) => {
                const r = table[s.id];
                const perDay = ((r.lodging / Math.max(1, trip.travelers.length) + r.food + r.local) * (trip.rates[r.currency] ?? 0));
                return (
                  <tr key={`${code}${s.id}`} style={s.id === trip.scenario ? { background: 'color-mix(in srgb, var(--rose) 8%, transparent)' } : undefined}>
                    <td>{i === 0 ? <b>{table.label}</b> : ''}</td>
                    <td>
                      {s.label} <span className="faint">{r.currency}</span>
                    </td>
                    <td style={{ width: 120 }}>
                      <NumField value={r.lodging} min={0} label={`Quarto ${table.label} ${s.label}`} onChange={(v) => setRow(code, s.id, { lodging: v })} />
                    </td>
                    <td style={{ width: 120 }}>
                      <NumField value={r.food} min={0} label={`Comida ${table.label} ${s.label}`} onChange={(v) => setRow(code, s.id, { food: v })} />
                    </td>
                    <td style={{ width: 120 }}>
                      <NumField value={r.local} min={0} label={`Transporte ${table.label} ${s.label}`} onChange={(v) => setRow(code, s.id, { local: v })} />
                    </td>
                    <td className="right num">{fmt(perDay, 'BRL')}</td>
                  </tr>
                );
              }),
            )}
          </tbody>
        </table>
      </div>
      <details style={{ marginTop: 16 }}>
        <summary className="muted" style={{ cursor: 'pointer' }}>
          Fontes da pesquisa inicial (dez/2026)
        </summary>
        <ul style={{ fontSize: 14 }}>
          {SOURCES.map(([label, url]) => (
            <li key={url}>
              <a href={url} target="_blank" rel="noreferrer">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

export function TravelersSection() {
  const trip = useTrip((s) => s.trip);
  return (
    <section className="card" id="viajantes">
      <header>
        <div>
          <h2>Viajantes</h2>
          <p>Cada um vê os totais na própria moeda. A passagem internacional é multi-destino: ida para a 1ª cidade, volta da última.</p>
        </div>
        <button className="btn" onClick={addTraveler}>
          <IconPlus size={16} /> Viajante
        </button>
      </header>
      <div style={{ display: 'grid', gap: 14 }}>
        {trip.travelers.map((t) => (
          <div key={t.id} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, paddingBottom: 14, borderBottom: '1px solid var(--line)' }}>
            <label className="f">
              Nome
              <TextField value={t.name} onChange={(name) => updateTraveler(t.id, { name })} />
            </label>
            <label className="f">
              Moeda
              <CurrencySelect value={t.currency} onChange={(currency) => updateTraveler(t.id, { currency })} />
            </label>
            <label className="f">
              Cor
              <input className="in" type="color" value={t.color} onChange={(e) => updateTraveler(t.id, { color: e.target.value })} style={{ padding: 2 }} />
            </label>
            <label className="f" style={{ gridColumn: 'span 2' }}>
              Sai de: <b style={{ color: 'var(--ink)' }}>{t.home.name}</b>
              <CitySearch placeholder="Trocar cidade de origem…" onPick={(p) => updateTraveler(t.id, { home: { name: p.name, lat: p.lat, lng: p.lng } })} />
            </label>
            {(['intlFlight', 'returnFlight'] as const).map((key) => {
              const statusKey = key === 'intlFlight' ? 'intlFlightStatus' : 'returnFlightStatus';
              const dir = key === 'intlFlight' ? 'Ida' : 'Volta';
              return (
                <Fragment key={key}>
                  {SCENARIOS.map((s) => (
                    <label className="f" key={s.id}>
                      {dir} · {s.label.toLowerCase()} ({t.currency})
                      <NumField value={t[key][s.id]} min={0} onChange={(v) => updateTraveler(t.id, { [key]: { ...t[key], [s.id]: v } })} />
                    </label>
                  ))}
                  <label className="f">
                    Status da {dir.toLowerCase()}
                    <select className="in" value={t[statusKey]} onChange={(e) => updateTraveler(t.id, { [statusKey]: e.target.value as Status })}>
                      {(Object.keys(STATUS_LABEL) as Status[]).map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABEL[s]}
                        </option>
                      ))}
                    </select>
                  </label>
                </Fragment>
              );
            })}
            <div style={{ display: 'flex', alignItems: 'end' }}>
              <button
                className="btn ghost danger"
                disabled={trip.travelers.length <= 1}
                onClick={() => {
                  removeTraveler(t.id);
                  useUi.getState().notify(`${t.name} removido. Ctrl+Z desfaz.`);
                }}
              >
                <IconTrash size={16} /> Remover
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
