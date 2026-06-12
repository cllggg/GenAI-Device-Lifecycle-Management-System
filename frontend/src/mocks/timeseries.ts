/**
 * Mock 时序数据生成 + 异常注入工具。
 *
 * 设计目标：
 *  1. 替换散落在各页面的"手搓" random() 实时数据；
 *  2. 提供"可控异常"能力，方便演示、调试、压力测试。
 *  3. 与后端接入时只需替换这一层，前端调用方式保持不变。
 *
 * 全部函数纯函数 + 无副作用，可在 worker 或测试用例中复用。
 */

export type SeriesPoint = [number, number]; // [timestamp(ms), value]

export interface GenerateOptions {
  /** 数据点数量 */
  count: number;
  /** 数据起点时间戳 (ms)；默认 = now - count * interval */
  startTime?: number;
  /** 采样间隔 (ms)；默认 1000 */
  intervalMs?: number;
  /** 基础值 (均值) */
  base: number;
  /** 随机扰动幅度 (基础值 ± jitter) */
  jitter?: number;
  /** 周期信号 (正弦) 振幅，0 表示关闭；典型用于"呼吸式"曲线 */
  amplitude?: number;
  /** 周期 (ms)，默认 60000 (1 分钟) */
  periodMs?: number;
  /** 趋势斜率 (单位时间变化量) */
  drift?: number;
  /** 随机种子 (固定后曲线可复现) */
  seed?: number;
}

/**
 * 简易可复现随机数 (mulberry32)。
 * 不追求加密强度，仅用于让 demo 曲线"长得不一样又可复现"。
 */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 生成一段基线时序数据。 */
export function generateTimeSeries(opts: GenerateOptions): SeriesPoint[] {
  const {
    count, base, startTime, intervalMs = 1000,
    jitter = 0.1, amplitude = 0, periodMs = 60000,
    drift = 0, seed,
  } = opts;
  const rand = seed != null ? rng(seed) : Math.random;
  const start = startTime ?? Date.now() - count * intervalMs;
  const out: SeriesPoint[] = new Array(count);
  for (let i = 0; i < count; i++) {
    const t = start + i * intervalMs;
    const wave = amplitude
      ? amplitude * Math.sin((2 * Math.PI * i * intervalMs) / periodMs)
      : 0;
    const noise = (rand() - 0.5) * 2 * jitter * Math.max(1, Math.abs(base));
    const trend = drift * i;
    out[i] = [t, +(base + wave + noise + trend).toFixed(3)];
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/*                              异常注入 (Anomaly)                            */
/* -------------------------------------------------------------------------- */

export type AnomalyKind = 'spike' | 'drop' | 'drift' | 'step' | 'dropout' | 'noise';

export interface AnomalySpec {
  kind: AnomalyKind;
  /** 注入位置 (下标 0..count-1)；缺省 = 末尾 */
  atIndex?: number;
  /** 异常振幅 (相对 base) 或绝对值，含义见 kind 说明 */
  magnitude: number;
  /** 影响半径 (向后的点数)；drift/step/dropout 使用 */
  duration?: number;
}

/**
 * 在已有序列上注入异常并返回新序列 (不修改入参)。
 *
 * - spike: 单点尖峰
 * - drop:  单点跌落
 * - drift: 缓慢漂移 (斜率)
 * - step:  阶跃跳变
 * - dropout: 连续 NaN
 * - noise: 高频大幅噪声
 */
export function injectAnomaly(series: SeriesPoint[], spec: AnomalySpec): SeriesPoint[] {
  const out: SeriesPoint[] = series.map(p => [p[0], p[1]]);
  const i = spec.atIndex ?? out.length - 1;
  if (i < 0 || i >= out.length) return out;

  switch (spec.kind) {
    case 'spike':
      out[i] = [out[i][0], +(out[i][1] + spec.magnitude).toFixed(3)];
      break;
    case 'drop':
      out[i] = [out[i][0], +(out[i][1] - spec.magnitude).toFixed(3)];
      break;
    case 'drift': {
      const dur = spec.duration ?? 10;
      for (let k = 0; k < dur && i + k < out.length; k++) {
        out[i + k] = [out[i + k][0], +(out[i + k][1] + (spec.magnitude * (k / dur))).toFixed(3)];
      }
      break;
    }
    case 'step': {
      const dur = spec.duration ?? 5;
      for (let k = 0; k < dur && i + k < out.length; k++) {
        out[i + k] = [out[i + k][0], +(out[i + k][1] + spec.magnitude).toFixed(3)];
      }
      break;
    }
    case 'dropout': {
      const dur = spec.duration ?? 3;
      for (let k = 0; k < dur && i + k < out.length; k++) {
        out[i + k] = [out[i + k][0], NaN];
      }
      break;
    }
    case 'noise': {
      const dur = spec.duration ?? 8;
      for (let k = 0; k < dur && i + k < out.length; k++) {
        const cur = out[i + k][1];
        out[i + k] = [out[i + k][0], +(cur + (Math.random() - 0.5) * 2 * spec.magnitude).toFixed(3)];
      }
      break;
    }
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/*                              异常检测 (Detector)                           */
/* -------------------------------------------------------------------------- */

export interface AnomalyHit {
  index: number;
  ts: number;
  value: number;
  /** 偏离基准的 sigma 倍数 */
  zscore: number;
}

/** 基于 3σ 阈值的简单异常检测 (用于驱动 UI 报警)。 */
export function detectAnomalies(series: SeriesPoint[], window = 30, sigma = 3): AnomalyHit[] {
  if (series.length < 2) return [];
  const hits: AnomalyHit[] = [];
  for (let i = 1; i < series.length; i++) {
    const start = Math.max(0, i - window);
    const slice = series.slice(start, i).map(p => p[1]).filter(v => !Number.isNaN(v));
    if (slice.length < 5) continue;
    const mean = slice.reduce((s, v) => s + v, 0) / slice.length;
    const variance = slice.reduce((s, v) => s + (v - mean) ** 2, 0) / slice.length;
    const sd = Math.sqrt(variance) || 1e-6;
    const v = series[i][1];
    if (Number.isNaN(v)) continue;
    const z = (v - mean) / sd;
    if (Math.abs(z) > sigma) hits.push({ index: i, ts: series[i][0], value: v, zscore: +z.toFixed(2) });
  }
  return hits;
}

/* -------------------------------------------------------------------------- */
/*                              React Hook (可选)                             */
/* -------------------------------------------------------------------------- */

import { useEffect, useRef, useState } from 'react';

export interface UseRealtimeOptions extends Omit<GenerateOptions, 'count' | 'startTime'> {
  /** 缓冲长度 (保留最近多少个点) */
  bufferSize?: number;
  /** 推帧间隔 (ms) */
  tickMs?: number;
}

/** 实时数据 hook：每 tickMs 推一个新点，超过 bufferSize 滚动丢弃。 */
export function useRealtimeSeries(opts: UseRealtimeOptions): SeriesPoint[] {
  const { bufferSize = 60, tickMs = 1000, jitter, amplitude, periodMs, base, drift, intervalMs } = opts;
  const [data, setData] = useState<SeriesPoint[]>(() =>
    generateTimeSeries({
      count: bufferSize,
      base,
      jitter,
      amplitude,
      periodMs,
      drift,
      intervalMs: intervalMs ?? tickMs,
    })
  );
  const tRef = useRef(data.length);

  useEffect(() => {
    const id = setInterval(() => {
      tRef.current += 1;
      setData((prev: SeriesPoint[]) => {
        const wave = amplitude
          ? amplitude * Math.sin((2 * Math.PI * tRef.current * (intervalMs ?? tickMs)) / (periodMs ?? 60000))
          : 0;
        const noise = (Math.random() - 0.5) * 2 * (jitter ?? 0.1) * Math.max(1, Math.abs(base));
        const trend = (drift ?? 0) * tRef.current;
        const nextVal = +(base + wave + noise + trend).toFixed(3);
        const ts = Date.now();
        const next: SeriesPoint[] = [...prev, [ts, nextVal]];
        if (next.length > bufferSize) next.splice(0, next.length - bufferSize);
        return next;
      });
    }, tickMs);
    return () => clearInterval(id);
  }, [base, jitter, amplitude, periodMs, drift, tickMs, bufferSize, intervalMs]);

  return data;
}

/* -------------------------------------------------------------------------- */
/*                              常用预设模板                                  */
/* -------------------------------------------------------------------------- */

/** 健康曲线的常用 5 个维度的基础参数。 */
export const TIMESERIES_PRESETS = {
  vibration: { base: 4.0, jitter: 0.4, amplitude: 0.6, periodMs: 12000 },
  temperature: { base: 70, jitter: 0.8, amplitude: 2.5, periodMs: 30000 },
  load: { base: 65, jitter: 1.5, amplitude: 12, periodMs: 20000 },
  current: { base: 22, jitter: 1.2, amplitude: 4, periodMs: 15000 },
  powerKw: { base: 9, jitter: 0.6, amplitude: 1.4, periodMs: 18000 },
} as const;
