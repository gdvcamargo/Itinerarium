import { useMemo } from 'react';
import type { EChartsCoreOption } from 'echarts/core';
import type { Budget, BudgetLine } from '../../domain/budget';
import { countryName } from '../../domain/geo';
import { addDays, fmt, fmtDay, fmtMonth, fmtPct, fromBRL } from '../../domain/money';
import { byStop, daily, savingsPlan, scenarioComparison } from '../../domain/selectors';
import { SCENARIOS, STATUS_LABEL, type Category, type Status, type Trip } from '../../domain/types';
import { useTrip } from '../../store/useTrip';
import { useBudget } from '../../ui/hooks';
import { axisStyle, EChart, VIZ } from './EChart';

// 10 categorias do modelo → 8 grupos de gráfico (máximo da paleta categórica; o resto vira "Outros")
type ChartCat = 'flight' | 'lodging' | 'transport' | 'food' | 'tickets' | 'shopping' | 'contingency' | 'misc';
const CHART_CATS: { id: ChartCat; label: string }[] = [
  { id: 'flight', label: 'Voos' },
  { id: 'lodging', label: 'Hospedagem' },
  { id: 'transport', label: 'Transporte' },
  { id: 'food', label: 'Alimentação' },
  { id: 'tickets', label: 'Ingressos' },
  { id: 'shopping', label: 'Compras' },
  { id: 'contingency', label: 'Reserva' },
  { id: 'misc', label: 'Docs, seguro e outros' },
];
const CAT_COLOR = Object.fromEntries(CHART_CATS.map((c, i) => [c.id, VIZ.series[i]])) as Record<ChartCat, string>;
const CAT_LABEL = Object.fromEntries(CHART_CATS.map((c) => [c.id, c.label])) as Record<ChartCat, string>;
const toChartCat = (c: Category): ChartCat => (c === 'docs' || c === 'connectivity' || c === 'other' ? 'misc' : c);

const brl = (v: number) => fmt(v, 'BRL');
const brlK = (v: number) => (Math.abs(v) >= 1000 ? `R$ ${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k` : `R$ ${Math.round(v)}`);

export default function AnalyticsPage() {
  const trip = useTrip((s) => s.trip);
  const b = useBudget();

  const cats = useMemo(() => {
    const m = new Map<ChartCat, number>();
    for (const l of b.lines) m.set(toChartCat(l.category), (m.get(toChartCat(l.category)) ?? 0) + l.brl);
    return CHART_CATS.map((c) => ({ ...c, brl: m.get(c.id) ?? 0 })).filter((c) => c.brl > 0.5);
  }, [b]);
  const top = [...cats].sort((x, y) => y.brl - x.brl)[0];
  const scen = useMemo(() => scenarioComparison(trip), [trip]);
  const days = useMemo(() => daily(b), [b]);
  const cities = useMemo(() => byStop(trip, b), [trip, b]);
  const priciest = [...cities].filter((c) => c.stop.nights > 0).sort((x, y) => y.perNight - x.perNight)[0];
  const estimatedShare = b.total ? b.lines.filter((l) => l.status === 'estimated').reduce((s, l) => s + l.brl, 0) / b.total : 0;
  const preTrip = days[0]?.spend ?? 0;
  const t0 = trip.travelers[0];
  const spread = t0 ? scen[2].byTraveler[t0.id] - scen[0].byTraveler[t0.id] : 0;
  const plans = savingsPlan(trip, b);

  if (!trip.stops.length) return <div className="page"><div className="empty">Adicione paradas na Viagem para ver os gráficos.</div></div>;

  return (
    <div className="page">
      <div>
        <h1 style={{ fontSize: 'clamp(28px,3.6vw,42px)', fontWeight: 300 }}>
          {top ? (
            <>
              <b style={{ fontWeight: 600 }}>{top.label}</b> leva {fmtPct(top.brl / b.total)} do orçamento de {brl(b.total)}
            </>
          ) : (
            'Analytics'
          )}
        </h1>
        <p className="muted" style={{ margin: '8px 0 0' }}>
          Cenário {SCENARIOS.find((s) => s.id === trip.scenario)?.label.toLowerCase()} · {b.days} dias · valores em reais (câmbio da aba Planejar). Passe o mouse nos gráficos para ver os detalhes.
        </p>
      </div>

      <div className="charts">
        <section className="card third">
          <header>
            <div>
              <h2>Para onde vai o dinheiro</h2>
              <p>Por categoria</p>
            </div>
          </header>
          <EChart label="Rosca de gastos por categoria" option={donut(cats, b.total)} />
          <DataTable rows={cats.map((c) => [c.label, brl(c.brl), fmtPct(c.brl / b.total)])} head={['Categoria', 'Total', '%']} />
        </section>

        <section className="card two3">
          <header>
            <div>
              <h2>{priciest ? `${priciest.stop.name} é a parada mais cara por noite: ${brl(priciest.perNight)}` : 'Custo por cidade'}</h2>
              <p>Custo de cada parada por categoria, para o grupo (sem as passagens internacionais; o custo por noite não conta compras)</p>
            </div>
          </header>
          <EChart label="Barras empilhadas de custo por cidade" option={cityBars(cities)} />
          <DataTable rows={cities.map((c) => [`${c.stop.name} (${c.stop.nights}n)`, brl(c.total), brl(c.perNight)])} head={['Cidade', 'Total', 'Por noite']} />
        </section>

        <section className="card wide">
          <header>
            <div>
              <h2>Como cada viajante paga: viajante → categoria → país</h2>
              <p>A largura de cada faixa é proporcional ao valor</p>
            </div>
          </header>
          <EChart className="chart tall" label="Diagrama de Sankey de viajante para categoria e país" option={sankeyOption(trip, b)} />
        </section>

        <section className="card wide">
          <header>
            <div>
              <h2>
                {fmtPct(preTrip / b.total)} do gasto sai antes do embarque; o resto se acumula ao longo dos {b.days} dias
              </h2>
              <p>Gasto acumulado por dia (diárias espalhadas pelas noites de cada cidade)</p>
            </div>
          </header>
          <EChart label="Curva de gasto acumulado por dia" option={cumulative(days, trip, b)} />
        </section>

        <section className="card third">
          <header>
            <div>
              <h2>{t0 ? `Do econômico ao conservador: +${brl(spread)} para ${t0.name}` : 'Cenários'}</h2>
              <p>Total por viajante em reais</p>
            </div>
          </header>
          <EChart label="Comparação de cenários por viajante" option={scenarioBars(scen, trip)} />
          <DataTable rows={scen.map((s) => [s.label, ...trip.travelers.map((t) => fmt(fromBRL(s.byTraveler[t.id], t.currency, trip.rates), t.currency))])} head={['Cenário', ...trip.travelers.map((t) => t.name)]} />
        </section>

        <section className="card third">
          <header>
            <div>
              <h2>{fmtPct(estimatedShare)} ainda é estimativa</h2>
              <p>Status por categoria</p>
            </div>
          </header>
          <EChart label="Barras de status por categoria" option={statusBars(b)} />
        </section>

        <section className="card third">
          <header>
            <div>
              <h2>Os 12 maiores itens somam {fmtPct(topItems(b.lines).reduce((s, l) => s + l.brl, 0) / b.total)} do total</h2>
              <p>Cada retângulo é um item; a área é o valor</p>
            </div>
          </header>
          <EChart label="Mapa de árvore dos itens do orçamento" option={treemap(b.lines)} />
        </section>

        <section className="card wide">
          <header>
            <div>
              <h2>
                Poupança:{' '}
                {plans.map((p, i) => (
                  <span key={p.traveler.id}>
                    {i > 0 && ' · '}
                    {p.traveler.name} precisa de {fmt(p.monthlyNeeded, p.traveler.currency)}/mês
                  </span>
                ))}
              </h2>
              <p>Depósitos registrados (linha cheia) contra o ritmo necessário até a meta (tracejada), em reais</p>
            </div>
          </header>
          <EChart label="Projeção da poupança mês a mês" option={savingsChart(plans, trip)} />
        </section>
      </div>
    </div>
  );
}

function DataTable({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <details>
      <summary className="faint" style={{ cursor: 'pointer', fontSize: 13 }}>
        Ver tabela
      </summary>
      <table className="tbl" style={{ marginTop: 6 }}>
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={h} className={i ? 'right' : ''}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[0]}>
              {r.map((c, i) => (
                <td key={i} className={i ? 'right num' : ''}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

// ---------------- opções dos gráficos ----------------

function donut(cats: { id: ChartCat; label: string; brl: number }[], total: number): EChartsCoreOption {
  return {
    tooltip: { trigger: 'item', valueFormatter: (v: number) => brl(v) },
    legend: { orient: 'vertical', top: 'middle', right: 0, itemGap: 8 },
    title: {
      text: brlK(total),
      subtext: 'total',
      left: '28%',
      textAlign: 'center',
      top: '41%',
      textStyle: { color: VIZ.text, fontSize: 22, fontFamily: 'Inter Tight, Inter, sans-serif', fontWeight: 600 },
      subtextStyle: { color: VIZ.text2 },
    },
    series: [
      {
        type: 'pie',
        radius: ['42%', '68%'],
        center: ['28%', '50%'],
        itemStyle: { borderColor: VIZ.surface, borderWidth: 2, borderRadius: 4 },
        label: { position: 'inside', color: '#fff', fontWeight: 600, formatter: (p: { percent: number }) => (p.percent >= 7 ? `${Math.round(p.percent)}%` : ''), fontSize: 12 },
        labelLine: { show: false },
        data: cats.map((c) => ({ name: c.label, value: Math.round(c.brl), itemStyle: { color: CAT_COLOR[c.id] } })),
      },
    ],
  };
}

function cityBars(cities: ReturnType<typeof byStop>): EChartsCoreOption {
  const used = CHART_CATS.filter((c) => cities.some((x) => Object.entries(x.cats).some(([k, v]) => toChartCat(k as Category) === c.id && (v ?? 0) > 0)));
  const names = cities.map((c, i) => `${i + 1}. ${c.stop.name}`);
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: number) => brl(v) },
    legend: { data: used.map((u) => u.label), type: 'scroll', pageTextStyle: { color: VIZ.text2 } },
    grid: { left: 8, right: 8, top: 40, bottom: 8, containLabel: true },
    xAxis: { type: 'category', data: names, ...axisStyle, splitLine: { show: false } },
    yAxis: { type: 'value', ...axisStyle, axisLabel: { color: VIZ.text2, formatter: brlK } },
    series: used.map((u, i) => ({
      name: u.label,
      type: 'bar',
      stack: 'c',
      barMaxWidth: 46,
      itemStyle: { color: CAT_COLOR[u.id], borderColor: VIZ.surface, borderWidth: 1, borderRadius: i === used.length - 1 ? [4, 4, 0, 0] : 0 },
      emphasis: { focus: 'series' },
      data: cities.map((c) =>
        Math.round(
          Object.entries(c.cats)
            .filter(([k]) => toChartCat(k as Category) === u.id)
            .reduce((s, [, v]) => s + (v ?? 0), 0),
        ),
      ),
    })),
  };
}

function sankeyOption(trip: Trip, b: Budget): EChartsCoreOption {
  const nodes = new Map<string, { name: string; itemStyle: { color: string } }>();
  const links = new Map<string, number>();
  const add = (s: string, t: string, v: number) => v >= 1 && links.set(`${s}\u0000${t}`, (links.get(`${s}\u0000${t}`) ?? 0) + v);
  // viajantes em neutro: as cores categóricas ficam reservadas às categorias deste gráfico
  for (const t of trip.travelers) nodes.set(t.name, { name: t.name, itemStyle: { color: '#8f7aa8' } });
  for (const l of b.lines) {
    const c = toChartCat(l.category);
    const cat = CAT_LABEL[c];
    const country = l.country ? countryName(l.country) : 'Internacional';
    nodes.set(cat, { name: cat, itemStyle: { color: CAT_COLOR[c] } });
    if (!nodes.has(country)) nodes.set(country, { name: country, itemStyle: { color: VIZ.neutral } });
    for (const t of trip.travelers) add(t.name, cat, l.share[t.id] ?? 0);
    add(cat, country, l.brl);
  }
  return {
    tooltip: { trigger: 'item', valueFormatter: (v: number) => brl(v) },
    series: [
      {
        type: 'sankey',
        left: 8,
        right: 110,
        top: 10,
        bottom: 10,
        nodeGap: 12,
        nodeWidth: 14,
        draggable: false,
        emphasis: { focus: 'adjacency' },
        label: { color: VIZ.text, fontSize: 12 },
        lineStyle: { color: 'gradient', opacity: 0.35, curveness: 0.5 },
        itemStyle: { borderWidth: 0, borderRadius: 3 },
        data: [...nodes.values()],
        links: [...links].map(([k, v]) => {
          const [source, target] = k.split('\u0000');
          return { source, target, value: Math.round(v) };
        }),
      },
    ],
  };
}

function cumulative(days: ReturnType<typeof daily>, trip: Trip, b: Budget): EChartsCoreOption {
  const labels = days.map((d) => (d.day === 0 ? 'Antes' : `D${d.day}`));
  // marca a troca de país
  const marks: { xAxis: string; label: { formatter: string } }[] = [];
  let lastCountry = '';
  let day = 1;
  for (const s of trip.stops) {
    if (s.country !== lastCountry) marks.push({ xAxis: `D${day}`, label: { formatter: countryName(s.country) } });
    lastCountry = s.country;
    day += s.nights;
  }
  return {
    tooltip: {
      trigger: 'axis',
      formatter: (ps: { dataIndex: number }[]) => {
        const d = days[ps[0].dataIndex];
        const when = d.day === 0 ? 'Antes da viagem (passagens, documentos)' : `Dia ${d.day} · ${fmtDay(addDays(trip.startDate, d.day - 1))}`;
        return `<b>${when}</b><br/>No dia: ${brl(d.spend)}<br/>Acumulado: ${brl(d.cumulative)} (${fmtPct(d.cumulative / b.total)})`;
      },
    },
    grid: { left: 8, right: 16, top: 24, bottom: 8, containLabel: true },
    xAxis: { type: 'category', data: labels, boundaryGap: false, ...axisStyle, splitLine: { show: false } },
    yAxis: { type: 'value', ...axisStyle, axisLabel: { color: VIZ.text2, formatter: brlK } },
    series: [
      {
        name: 'Acumulado',
        type: 'line',
        data: days.map((d) => Math.round(d.cumulative)),
        smooth: 0.2,
        symbol: 'circle',
        symbolSize: 8,
        showSymbol: false,
        lineStyle: { width: 2, color: VIZ.series[0] },
        itemStyle: { color: VIZ.series[0] },
        areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(51,140,237,0.35)' }, { offset: 1, color: 'rgba(51,140,237,0)' }] } },
        markLine: {
          symbol: 'none',
          silent: true,
          lineStyle: { color: VIZ.axis, type: 'dashed' },
          label: { color: VIZ.text2, position: 'insideEndTop' },
          data: marks,
        },
      },
    ],
  };
}

function scenarioBars(scen: ReturnType<typeof scenarioComparison>, trip: Trip): EChartsCoreOption {
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: number) => brl(v) },
    legend: { data: scen.map((s) => s.label) },
    grid: { left: 8, right: 8, top: 40, bottom: 8, containLabel: true },
    xAxis: { type: 'category', data: trip.travelers.map((t) => t.name), ...axisStyle, splitLine: { show: false } },
    yAxis: { type: 'value', ...axisStyle, axisLabel: { color: VIZ.text2, formatter: brlK } },
    series: scen.map((s, i) => ({
      name: s.label,
      type: 'bar',
      barGap: '12%',
      barMaxWidth: 34,
      itemStyle: { color: VIZ.ordinal[i], borderRadius: [4, 4, 0, 0] },
      label: i === 2 ? { show: true, position: 'top', color: VIZ.text2, formatter: (p: { value: number }) => brlK(p.value), fontSize: 11 } : undefined,
      data: trip.travelers.map((t) => Math.round(s.byTraveler[t.id] ?? 0)),
    })),
  };
}

function statusBars(b: Budget): EChartsCoreOption {
  const rows = CHART_CATS.map((c) => {
    const v: Record<Status, number> = { estimated: 0, booked: 0, paid: 0 };
    for (const l of b.lines) if (toChartCat(l.category) === c.id) v[l.status] += l.brl;
    return { ...c, ...v, total: v.estimated + v.booked + v.paid };
  }).filter((r) => r.total > 0.5);
  const colors: Record<Status, string> = { estimated: VIZ.neutral, booked: VIZ.series[0], paid: VIZ.good };
  const statuses: Status[] = ['paid', 'booked', 'estimated'];
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: number) => brl(v) },
    legend: { data: statuses.map((s) => STATUS_LABEL[s]) },
    grid: { left: 8, right: 12, top: 40, bottom: 8, containLabel: true },
    yAxis: { type: 'category', data: rows.map((r) => r.label), inverse: true, ...axisStyle, splitLine: { show: false } },
    xAxis: { type: 'value', splitNumber: 3, ...axisStyle, axisLabel: { color: VIZ.text2, formatter: brlK, hideOverlap: true } },
    series: statuses.map((s) => ({
      name: STATUS_LABEL[s],
      type: 'bar',
      stack: 's',
      barMaxWidth: 18,
      itemStyle: { color: colors[s], borderColor: VIZ.surface, borderWidth: 1 },
      data: rows.map((r) => Math.round(r[s])),
    })),
  };
}

const topItems = (lines: BudgetLine[]) => lines.filter((l) => l.brl > 1).sort((a, b) => b.brl - a.brl).slice(0, 12);

function treemap(lines: BudgetLine[]): EChartsCoreOption {
  // os 12 maiores itens, cada um na cor da sua categoria
  const top = topItems(lines);
  const data = top.map((l) => ({ name: l.label, value: Math.round(l.brl), cat: CAT_LABEL[toChartCat(l.category)], itemStyle: { color: CAT_COLOR[toChartCat(l.category)] } }));
  return {
    tooltip: { formatter: (p: { name: string; value: number; data: { cat: string } }) => `${p.data.cat}<br/><b>${p.name}</b>: ${brl(p.value)}` },
    series: [
      {
        type: 'treemap',
        roam: false,
        nodeClick: false,
        breadcrumb: { show: false },
        width: '100%',
        height: '100%',
        top: 0,
        left: 0,
        itemStyle: { borderColor: VIZ.surface, borderWidth: 2, gapWidth: 2, borderRadius: 4 },
        label: { color: '#fff', fontSize: 11, overflow: 'truncate', ellipsis: '…', formatter: (p: { name: string; value: number }) => `${p.name}\n${brlK(p.value)}` },
        upperLabel: { show: false },
        data,
      },
    ],
  };
}

function savingsChart(plans: ReturnType<typeof savingsPlan>, trip: Trip): EChartsCoreOption {
  const months = plans[0]?.months ?? [];
  const series: unknown[] = [];
  for (const p of plans) {
    const toB = (v: number) => Math.round(v * (p.traveler.currency === 'BRL' ? 1 : trip.rates[p.traveler.currency]));
    const hasDeposits = p.saved > 0;
    series.push({
      name: `${p.traveler.name} — meta`,
      type: 'line',
      data: months.map((_, i) => toB((p.target * (i + 1)) / months.length)),
      showSymbol: false,
      lineStyle: { width: 2, type: 'dashed', color: p.traveler.color },
      itemStyle: { color: p.traveler.color },
    });
    if (hasDeposits)
      series.push({
        name: `${p.traveler.name} — guardado`,
        type: 'line',
        data: p.series.map((s) => toB(s.cumulative)),
        symbolSize: 8,
        lineStyle: { width: 2, color: p.traveler.color },
        itemStyle: { color: p.traveler.color },
      });
  }
  return {
    tooltip: { trigger: 'axis', valueFormatter: (v: number) => brl(v) },
    legend: {},
    grid: { left: 8, right: 16, top: 40, bottom: 8, containLabel: true },
    xAxis: { type: 'category', data: months.map(fmtMonth), boundaryGap: false, ...axisStyle, splitLine: { show: false } },
    yAxis: { type: 'value', ...axisStyle, axisLabel: { color: VIZ.text2, formatter: brlK } },
    series,
  };
}
