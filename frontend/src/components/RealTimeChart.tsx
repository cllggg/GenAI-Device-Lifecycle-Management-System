import React, { useRef, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import * as echarts from 'echarts';

export interface ChartThreshold {
  /** 阈值线对应的纵坐标值 */
  value: number;
  /** 阈值标签 */
  label: string;
  /** 阈值线颜色 */
  color: string;
}

export interface RealTimeChartProps {
  title: string;
  data: number[];
  color?: string;
  /** 单位 (如 '%'、'kW'、'°C') */
  unit?: string;
  /** 阈值线 (最多 3 条) */
  thresholds?: ChartThreshold[];
}

const RealTimeChart: React.FC<RealTimeChartProps> = ({ title, data, color = '#2563EB', unit = '', thresholds = [] }) => {
  const chartRef = useRef<ReactECharts>(null);

  const option = useMemo(() => {
    // 异常点检测：取"上限"或"预警"作为临界值
    const threshold = thresholds.find(t => t.label.includes('上限') || t.label.includes('预警'));
    const markPoint: { symbol: string; symbolSize: number; itemStyle: { color: string }; label: { color: string; fontSize: number; fontWeight: string }; data: Array<{ coord: [number, number]; value: string }> } | undefined = threshold ? {
      symbol: 'pin',
      symbolSize: 36,
      itemStyle: { color: '#EF4444' },
      label: { color: '#fff', fontSize: 9, fontWeight: 'bold' },
      data: data
        .map((v, i) => (v > threshold.value ? { coord: [i, v], value: v.toFixed(0) } : null))
        .filter((x): x is { coord: [number, number]; value: string } => x !== null),
    } : undefined;

    return {
      tooltip: {
        trigger: 'axis',
        formatter: (params: unknown) => {
          const arr = params as Array<{ axisValueLabel: string; data: number }>;
          const p = arr[0];
          return `<b>${p.axisValueLabel}</b><br/>值: <b>${p.data}${unit}</b>`;
        },
      },
      grid: { left: 50, right: 20, top: 20, bottom: 30 },
      xAxis: {
        type: 'category',
        show: false,
        data: data.map((_, i) => i),
      },
      yAxis: {
        type: 'value',
        scale: true,
        axisLabel: {
          color: '#94a3b8',
          fontSize: 10,
          formatter: (v: number) => `${v}${unit}`,
        },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      series: [
        {
          name: title,
          type: 'line',
          data,
          showSymbol: false,
          smooth: true,
          lineStyle: { color, width: 2 },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: color + '60' },
              { offset: 1, color: color + '00' },
            ]),
          },
          markPoint,
          markLine: thresholds.length > 0 ? {
            silent: true,
            symbol: 'none',
            label: { color: '#475569', fontSize: 10, position: 'insideEndTop' },
            data: thresholds.map(t => ({
              yAxis: t.value,
              name: t.label,
              lineStyle: { color: t.color, type: 'dashed', width: 1.5 },
            })),
          } : undefined,
        },
      ],
      animation: false,
    };
  }, [data, color, thresholds, unit, title]);

  return (
    <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-4 h-full flex flex-col">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
          {title}
        </h3>
        <div className="flex items-center gap-2 text-[10px] text-slate-500">
          {thresholds.map(t => (
            <span key={t.label} className="flex items-center gap-1">
              <span className="w-3 h-0.5" style={{ background: t.color }} />
              {t.label}
            </span>
          ))}
        </div>
      </div>
      <div className="flex-1 min-h-[180px]">
        <ReactECharts
          ref={chartRef}
          option={option}
          style={{ height: '100%', width: '100%' }}
          notMerge
          lazyUpdate
        />
      </div>
      <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
        <span>实时</span>
        <span>当前: <b style={{ color }}>{data.length > 0 ? data[data.length - 1].toFixed(1) : 0}{unit}</b></span>
      </div>
    </div>
  );
};

export default RealTimeChart;
