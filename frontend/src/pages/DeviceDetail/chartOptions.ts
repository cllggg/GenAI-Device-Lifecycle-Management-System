import * as echarts from 'echarts';
import { HEALTH_DIM_LABELS } from './utils';

type HealthDimKey = keyof typeof HEALTH_DIM_LABELS;
type HealthDims = Record<HealthDimKey, number>;

/**
 * 健康雷达图配置 - 5 个维度 + 实时评分
 * 提取为纯函数便于单测
 */
export function buildRadarOption(healthDims: HealthDims, radarValues: number[]): object {
  return {
    title: { text: '' },
    tooltip: {},
    radar: {
      indicator: (Object.keys(healthDims) as HealthDimKey[]).map(k => ({
        name: HEALTH_DIM_LABELS[k], max: 100,
      })),
      radius: '65%',
      splitNumber: 4,
      axisName: {
        color: '#64748b',
        formatter: (name: string, indicator: { name: string }) => {
          const score = healthDims[indicator.name as HealthDimKey] ?? 70;
          return `{a|${name}}\n{b|${score}}`;
        },
        rich: {
          a: { fontSize: 12, color: '#64748b', align: 'center' },
          b: { fontSize: 14, fontWeight: 'bold', color: '#1e293b', align: 'center', padding: [4, 0] },
        },
      },
    },
    series: [
      {
        name: '健康指标',
        type: 'radar',
        data: [
          {
            value: radarValues,
            name: '当前状态',
            itemStyle: { color: '#2563EB' },
            areaStyle: {
              color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: 'rgba(37, 99, 235, 0.3)' },
                { offset: 1, color: 'rgba(37, 99, 235, 0.05)' },
              ]),
            },
          },
        ],
      },
    ],
  };
}

/** 7 天历史 + 3 天预测的折线/置信区间 (静态配置) */
export const TREND_OPTION = {
  title: { text: '' },
  tooltip: { trigger: 'axis' },
  legend: { data: ['实测评分', 'AI 预测', '置信区间'], bottom: 0 },
  grid: { left: '3%', right: '4%', bottom: '15%', containLabel: true },
  xAxis: {
    type: 'category',
    boundaryGap: false,
    data: ['周一', '周二', '周三', '周四', '周五', '周六', '周日', '预测1', '预测2', '预测3'],
    axisLine: { lineStyle: { color: '#e2e8f0' } },
    axisLabel: { color: '#64748b' },
  },
  yAxis: {
    type: 'value',
    max: 100,
    min: 0,
    splitLine: { lineStyle: { type: 'dashed', color: '#f1f5f9' } },
  },
  series: [
    {
      name: '实测评分',
      type: 'line',
      data: [95, 94, 93, 92, 88, 87, 85],
      smooth: true,
      lineStyle: { color: '#2563EB', width: 3 },
      symbolSize: 8,
      itemStyle: { color: '#2563EB' },
      areaStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: 'rgba(37, 99, 235, 0.2)' },
          { offset: 1, color: 'rgba(37, 99, 235, 0.0)' },
        ]),
      },
    },
    {
      name: 'AI 预测',
      type: 'line',
      data: [null, null, null, null, null, null, 85, 83, 80, 78],
      smooth: true,
      lineStyle: { color: '#F59E0B', width: 3, type: 'dashed' },
      symbol: 'diamond',
      symbolSize: 8,
      itemStyle: { color: '#F59E0B' },
    },
    {
      name: '置信区间',
      type: 'line',
      data: [null, null, null, null, null, null, [85, 85], [80, 86], [75, 85], [72, 84]],
      smooth: true,
      lineStyle: { opacity: 0 },
      stack: 'confidence',
      areaStyle: { color: 'rgba(245, 158, 11, 0.1)' },
      symbol: 'none',
    },
  ],
};
