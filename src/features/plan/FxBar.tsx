import { useState } from 'react';
import { COUNTRIES } from '../../domain/geo';
import { CURRENCY_LABEL, fmtNum, today } from '../../domain/money';
import type { Currency } from '../../domain/types';
import { fetchRates } from '../../services/external';
import { useTrip } from '../../store/useTrip';
import { IconRefresh } from '../../ui/icons';
import { NumField } from '../../ui/inputs';

/** Busca o câmbio do dia (BCE) e grava em trip.rates; devolve a mensagem para a UI. */
export function useRefreshRates() {
  const update = useTrip((s) => s.update);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string>();
  const refresh = async () => {
    setBusy(true);
    setMsg(undefined);
    try {
      const r = await fetchRates();
      update((t) => {
        for (const [c, v] of Object.entries(r.rates)) t.rates[c as Currency] = Math.round(v * 100000) / 100000;
        t.ratesMeta = { source: 'api', sourceUrl: r.url, updatedAt: r.date };
      });
      setMsg(`Câmbio atualizado (BCE, ${r.date}). Ctrl+Z desfaz.`);
    } catch {
      setMsg('Sem acesso à internet daqui. Edite as taxas à mão.');
    } finally {
      setBusy(false);
    }
  };
  return { busy, msg, refresh };
}

/** Quantas unidades de `c` cabem em 1 unidade de `base`, com casas decimais legíveis. */
function per(base: number, c: number) {
  const v = base / c;
  return fmtNum(v, v >= 100 ? 0 : v >= 1 ? 2 : 4);
}

/** Moedas que a viagem usa: as dos viajantes e as dos países da rota (fora o real, que é a base). */
export function usedCurrencies(trip: ReturnType<typeof useTrip.getState>['trip']): Currency[] {
  const set = new Set<Currency>();
  for (const t of trip.travelers) set.add(t.currency);
  for (const s of trip.stops) {
    const c = COUNTRIES[s.country]?.currency;
    if (c) set.add(c);
  }
  set.add('USD');
  set.delete('BRL');
  const order: Currency[] = ['USD', 'CNY', 'JPY', 'EUR', 'KRW', 'THB'];
  return order.filter((c) => set.has(c));
}

export function FxBar() {
  const trip = useTrip((s) => s.trip);
  const update = useTrip((s) => s.update);
  const { busy, msg, refresh } = useRefreshRates();
  const cur = usedCurrencies(trip);
  const r = trip.rates;
  const src = trip.ratesMeta.source === 'api' ? 'BCE' : trip.ratesMeta.source === 'seed' ? 'pesquisa inicial' : 'manual';

  return (
    <section className="fxbar" aria-label="Câmbio">
      <div className="fxhead">
        <b>Câmbio</b>
        <small className="faint">
          {src} · {trip.ratesMeta.updatedAt.slice(0, 10).split('-').reverse().join('/')}
        </small>
      </div>
      {cur.map((c) => (
        <div className="fx" key={c}>
          <label>
            <small>
              1 {c} <span className="faint">({CURRENCY_LABEL[c].toLowerCase()})</span>
            </small>
            <span className="fxval">
              R$
              <NumField
                value={r[c]}
                digits={c === 'USD' ? 2 : r[c] < 0.1 ? 5 : 4}
                min={0}
                width={c === 'USD' ? 64 : 84}
                label={`1 ${c} em reais`}
                onChange={(v) =>
                  update((t) => {
                    t.rates[c] = v;
                    t.ratesMeta = { source: 'manual', updatedAt: today() };
                  })
                }
              />
            </span>
          </label>
          <small className="faint num">
            {c === 'USD' ? (
              <>R$ 1 = US$ {per(1, r.USD)}</>
            ) : (
              <>
                US$ 1 = {per(r.USD, r[c])} {c} · R$ 1 = {per(1, r[c])} {c}
              </>
            )}
          </small>
        </div>
      ))}
      <button className="btn" onClick={refresh} disabled={busy} title="Busca a cotação do dia (Banco Central Europeu)">
        <IconRefresh size={16} /> {busy ? 'Buscando…' : 'Atualizar'}
      </button>
      {msg && <div className="fxmsg banner">{msg}</div>}
    </section>
  );
}
