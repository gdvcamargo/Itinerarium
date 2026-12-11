import { useEffect, useRef } from 'react';
import * as echarts from 'echarts/core';
import { BarChart, LineChart, PieChart, SankeyChart, TreemapChart } from 'echarts/charts';
import { GridComponent, LegendComponent, MarkLineComponent, TitleComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsCoreOption } from 'echarts/core';

echarts.use([BarChart, LineChart, PieChart, SankeyChart, TreemapChart, GridComponent, LegendComponent, MarkLineComponent, TitleComponent, TooltipComponent, CanvasRenderer]);

// Tokens de gráfico (fundo do cartão #2a1a32). Paleta categórica validada com o validador da skill de dataviz (modo escuro).
export const VIZ = {
  surface: '#2a1a32',
  text: '#f6eef8',
  text2: '#b8a6c4',
  grid: '#3a2843',
  axis: '#5a4466',
  tooltipBg: '#331f3d',
  series: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'],
  ordinal: ['#6aabf1', '#338ced', '#1b64be'],
  neutral: '#6b5a78',
  good: '#0aac23',
};

export const baseOption = (): EChartsCoreOption => ({
  backgroundColor: 'transparent',
  textStyle: { color: VIZ.text, fontFamily: 'Inter, system-ui, sans-serif', fontSize: 12 },
  animationDuration: 600,
  tooltip: {
    backgroundColor: VIZ.tooltipBg,
    borderColor: VIZ.axis,
    textStyle: { color: VIZ.text, fontSize: 13 },
    extraCssText: 'border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.4);',
  },
  legend: { textStyle: { color: VIZ.text2 }, icon: 'roundRect', itemWidth: 10, itemHeight: 10, top: 0 },
});

export const axisStyle = {
  axisLine: { lineStyle: { color: VIZ.axis } },
  axisTick: { show: false },
  axisLabel: { color: VIZ.text2 },
  splitLine: { lineStyle: { color: VIZ.grid } },
};

export function EChart({ option, className = 'chart', label }: { option: EChartsCoreOption; className?: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    const c = echarts.init(ref.current, undefined, { renderer: 'canvas' });
    chart.current = c;
    const ro = new ResizeObserver(() => c.resize());
    ro.observe(ref.current);
    return () => {
      ro.disconnect();
      c.dispose();
      chart.current = null;
    };
  }, []);

  useEffect(() => {
    const base = baseOption() as Record<string, object>;
    const o = option as Record<string, object | undefined>;
    chart.current?.setOption(
      { ...base, ...o, legend: { ...base.legend, ...(o.legend ?? {}) }, tooltip: { ...base.tooltip, ...(o.tooltip ?? {}) } },
      { notMerge: true },
    );
  }, [option]);

  return <div ref={ref} className={className} role="img" aria-label={label} />;
}
