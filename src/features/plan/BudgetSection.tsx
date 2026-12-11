import { Fragment, useMemo, useState } from 'react';
import type { BudgetLine } from '../../domain/budget';
import { countryName } from '../../domain/geo';
import { fmt, fromBRL } from '../../domain/money';
import { CATEGORY_LABEL, STATUS_LABEL, type Category, type Expense, type Split, type Status } from '../../domain/types';
import { addExpense, removeExpense, updateExpense } from '../../store/actions';
import { useTrip } from '../../store/useTrip';
import { useBudget } from '../../ui/hooks';
import { IconPlus, IconTrash } from '../../ui/icons';
import { MoneyField, NumField, parseNum, Seg, TextField } from '../../ui/inputs';
import { StatusSelect } from '../trip/RouteEditor';

const KIND_LABEL: Record<BudgetLine['kind'], string> = {
  auto: 'auto · diárias',
  leg: 'trecho',
  flight: 'passagem',
  place: 'ingresso',
  expense: 'manual',
  shop: 'compra',
  contingency: 'auto · %',
};

export function BudgetSection() {
  const trip = useTrip((s) => s.trip);
  const b = useBudget();
  const [group, setGroup] = useState<'category' | 'city'>('category');
  const [filter, setFilter] = useState<Status | 'all'>('all');

  const lines = b.lines.filter((l) => filter === 'all' || l.status === filter);
  const groups = useMemo(() => {
    const m = new Map<string, BudgetLine[]>();
    for (const l of lines) {
      const k = group === 'category' ? CATEGORY_LABEL[l.category] : l.stopId ? trip.stops.find((s) => s.id === l.stopId)?.name ?? '—' : 'Antes da viagem / geral';
      m.set(k, [...(m.get(k) ?? []), l]);
    }
    return [...m].map(([k, ls]) => ({ k, ls, total: ls.reduce((s, l) => s + l.brl, 0) })).sort((a, b) => b.total - a.total);
  }, [lines, group, trip.stops]);

  const expById = new Map(trip.expenses.map((e) => [e.id, e]));

  return (
    <section className="card" id="orcamento">
      <header>
        <div>
          <h2>Orçamento</h2>
          <p>Cada linha vem da rota (diárias × noites, trechos), dos ingressos, das compras ou de despesas manuais. Mude a rota e tudo se recalcula.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Seg label="Agrupar por" value={group} onChange={setGroup} options={[{ id: 'category', label: 'Categoria' }, { id: 'city', label: 'Cidade' }]} />
          <Seg<Status | 'all'>
            label="Filtrar status"
            value={filter}
            onChange={setFilter}
            options={[{ id: 'all', label: 'Todos' }, ...(Object.keys(STATUS_LABEL) as Status[]).map((s) => ({ id: s, label: STATUS_LABEL[s] }))]}
          />
        </div>
      </header>
      <div className="scroll">
        <table className="tbl stack">
          <thead>
            <tr>
              <th>Item</th>
              <th>Origem</th>
              <th className="right">Total</th>
              {trip.travelers.map((t) => (
                <th key={t.id} className="right">
                  {t.name}
                </th>
              ))}
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <Fragment key={g.k}>
                <tr className="grp">
                  <td colSpan={3 + trip.travelers.length}>
                    <b style={{ color: 'var(--ink)' }}>{g.k}</b> · <span className="num">{fmt(g.total, 'BRL')}</span>
                  </td>
                  <td colSpan={2} />
                </tr>
                {g.ls.map((l) => {
                  const e = l.kind === 'expense' && l.refId ? expById.get(l.refId) : undefined;
                  return (
                    <tr key={l.id}>
                      <td data-l="Item">
                        {e ? <TextField value={e.description} onChange={(description) => updateExpense(e.id, { description })} className="bare" label="Descrição" /> : l.label}
                        {group === 'category' && l.country && <small className="faint"> · {countryName(l.country)}</small>}
                      </td>
                      <td data-l="Origem">
                        <span className={`tag ${l.kind === 'auto' || l.kind === 'contingency' ? 'warn' : ''}`}>{KIND_LABEL[l.kind]}</span>
                      </td>
                      <td data-l="Total" className="right num">
                        {fmt(l.brl, 'BRL')}
                      </td>
                      {trip.travelers.map((t) => (
                        <td key={t.id} data-l={t.name} className="right num faint">
                          {(l.share[t.id] ?? 0) > 0.5 ? fmt(fromBRL(l.share[t.id], t.currency, trip.rates), t.currency) : '—'}
                        </td>
                      ))}
                      <td data-l="Status">{e ? <StatusSelect value={e.status} onChange={(status) => updateExpense(e.id, { status })} /> : <span className="faint">{STATUS_LABEL[l.status]}</span>}</td>
                      <td>
                        {e && (
                          <button className="btn ghost icon small danger" aria-label={`Remover ${e.description}`} onClick={() => removeExpense(e.id)}>
                            <IconTrash size={16} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </Fragment>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Total</td>
              <td />
              <td className="right num">{fmt(lines.reduce((s, l) => s + l.brl, 0), 'BRL')}</td>
              {trip.travelers.map((t) => (
                <td key={t.id} className="right num">
                  {fmt(fromBRL(lines.reduce((s, l) => s + (l.share[t.id] ?? 0), 0), t.currency, trip.rates), t.currency)}
                </td>
              ))}
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </div>
      <ManualExpenses expenses={trip.expenses} />
    </section>
  );
}

function ManualExpenses({ expenses }: { expenses: Expense[] }) {
  const trip = useTrip((s) => s.trip);
  const [desc, setDesc] = useState('');
  const [cat, setCat] = useState<Category>('other');
  const [unit, setUnit] = useState<Expense['unit']>({ amount: 0, currency: 'BRL' });
  const [split, setSplit] = useState('shared');

  const toSplit = (v: string): Split => (v === 'shared' ? { kind: 'shared' } : { kind: 'individual', travelerId: v });

  return (
    <div style={{ marginTop: 18 }}>
      <h3>Despesas manuais ({expenses.length})</h3>
      <p className="muted" style={{ fontSize: 13, margin: '4px 0 10px' }}>
        Seguro, vistos, eSIM, passeios pagos à parte… Detalhe quantidade, moeda e quem paga.
      </p>
      <div className="scroll">
        <table className="tbl stack">
          <thead>
            <tr>
              <th>Categoria</th>
              <th>Descrição</th>
              <th className="right">Qtd</th>
              <th>Valor unitário</th>
              <th>Quem paga</th>
              <th>Valor real pago</th>
            </tr>
          </thead>
          <tbody>
            {expenses.map((e) => (
              <tr key={e.id}>
                <td data-l="Categoria">
                  <CategorySelect value={e.category} onChange={(category) => updateExpense(e.id, { category })} />
                </td>
                <td data-l="Descrição">
                  {e.description}
                  {e.sourceUrl && (
                    <>
                      {' '}
                      <a href={e.sourceUrl} target="_blank" rel="noreferrer" style={{ fontSize: 12 }}>
                        fonte
                      </a>
                    </>
                  )}
                </td>
                <td data-l="Qtd" style={{ width: 80 }}>
                  <NumField value={e.qty} min={0} onChange={(qty) => updateExpense(e.id, { qty })} />
                </td>
                <td data-l="Unitário" style={{ minWidth: 170 }}>
                  <MoneyField value={e.unit} onChange={(u) => updateExpense(e.id, { unit: u })} />
                </td>
                <td data-l="Quem paga">
                  <SplitSelect value={e.split.kind === 'individual' ? e.split.travelerId : 'shared'} onChange={(v) => updateExpense(e.id, { split: toSplit(v) })} />
                </td>
                <td data-l="Real pago" style={{ width: 110 }}>
                  <input
                    className="in num"
                    inputMode="decimal"
                    placeholder="—"
                    aria-label="Valor real pago"
                    defaultValue={e.actual ?? ''}
                    key={`${e.id}${e.actual}`}
                    onBlur={(ev) => {
                      const v = ev.target.value.trim();
                      updateExpense(e.id, { actual: v ? (parseNum(v) ?? 0) : undefined });
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <form
        className="addrow"
        style={{ gridTemplateColumns: 'minmax(0,150px) minmax(0,2fr) minmax(0,190px) minmax(0,140px) auto' }}
        onSubmit={(ev) => {
          ev.preventDefault();
          if (!desc.trim()) return;
          addExpense({ category: cat, description: desc.trim(), qty: 1, unit, split: toSplit(split), status: 'estimated' });
          setDesc('');
          setUnit({ ...unit, amount: 0 });
        }}
      >
        <CategorySelect value={cat} onChange={setCat} />
        <input className="in" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Nova despesa (ex.: Seguro viagem)" aria-label="Descrição da nova despesa" />
        <MoneyField value={unit} onChange={setUnit} label="Valor" />
        <SplitSelect value={split} onChange={setSplit} />
        <button className="btn primary" type="submit">
          <IconPlus size={16} /> Adicionar
        </button>
      </form>
      {trip.travelers.length > 1 && <p className="faint" style={{ fontSize: 12 }}>“Dividido” reparte igualmente entre os {trip.travelers.length} viajantes.</p>}
    </div>
  );
}

function CategorySelect({ value, onChange }: { value: Category; onChange: (c: Category) => void }) {
  return (
    <select className="in" aria-label="Categoria" value={value} onChange={(e) => onChange(e.target.value as Category)}>
      {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
        <option key={c} value={c}>
          {CATEGORY_LABEL[c]}
        </option>
      ))}
    </select>
  );
}

function SplitSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const travelers = useTrip((s) => s.trip.travelers);
  return (
    <select className="in" aria-label="Quem paga" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="shared">Dividido</option>
      {travelers.map((t) => (
        <option key={t.id} value={t.id}>
          Só {t.name}
        </option>
      ))}
    </select>
  );
}
