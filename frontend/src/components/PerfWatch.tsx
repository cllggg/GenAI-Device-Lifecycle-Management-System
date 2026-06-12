/**
 * P8-1 性能监控浮窗
 *  - 实时 FPS（rAF 采样）
 *  - 内存占用 (performance.memory, Chromium 私有)
 *  - Web Vitals: LCP / FID (→ INP) / CLS / FCP / TTFB
 *  - 路由切换耗时 (history.state 检测 + PerformanceObserver)
 *  - 长任务告警 (Long Task API, >50ms 提示)
 *  - 全程不干扰主流程, 浮窗可折叠
 */
import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Gauge } from 'lucide-react';
import { Tooltip } from 'antd';

interface Vitals {
  lcp: number | null;
  inp: number | null;
  cls: number | null;
  fcp: number | null;
  ttfb: number | null;
}

/** Chrome 私有 performance.memory */
interface PerfMemory {
  usedJSHeapSize: number;
  totalJSHeapSize: number;
  jsHeapSizeLimit: number;
}

/** Web Vitals entry 子集 (我们只用到几个字段) */
interface LCPEntry extends PerformanceEntry {
  renderTime?: number;
  loadTime?: number;
}
interface LayoutShiftEntry extends PerformanceEntry {
  value: number;
  hadRecentInput: boolean;
}

const COLORS = {
  good: '#10B981',
  warn: '#F59E0B',
  bad: '#EF4444',
};

function colorBy(value: number, good: number, bad: number, lowerBetter = true): string {
  if (value == null) return '#94A3B8';
  if (lowerBetter) {
    if (value <= good) return COLORS.good;
    if (value <= bad) return COLORS.warn;
    return COLORS.bad;
  }
  if (value >= good) return COLORS.good;
  if (value >= bad) return COLORS.warn;
  return COLORS.bad;
}

function fmtMs(ms: number | null, digits = 0): string {
  if (ms == null) return '—';
  if (ms < 1) return ms.toFixed(2) + 'ms';
  if (ms < 1000) return ms.toFixed(digits || 0) + 'ms';
  return (ms / 1000).toFixed(2) + 's';
}

const PerfWatch: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [fps, setFps] = useState(0);
  const [mem, setMem] = useState<number | null>(null);
  const [vitals, setVitals] = useState<Vitals>({ lcp: null, inp: null, cls: null, fcp: null, ttfb: null });
  const [routeMs, setRouteMs] = useState<number | null>(null);
  const [longTasks, setLongTasks] = useState<number>(0);
  const [lastEvent, setLastEvent] = useState<string>('');
  const location = useLocation();
  // 用 ref 而非 const = performance.now() 来避开 render 期 impure 调用, 初始化在 effect 中完成
  const routeStart = useRef<number>(0);
  const lastPath = useRef<string>(location.pathname);

  // 首次 mount 时记录路由开始时间 (effect 内可调用 impure 函数)
  useEffect(() => {
    routeStart.current = performance.now();
  }, []);

  // ====== FPS 采样 ======
  useEffect(() => {
    let raf = 0;
    let frames = 0;
    let last = performance.now();
    const loop = (t: number) => {
      frames++;
      if (t - last >= 1000) {
        setFps(frames);
        frames = 0;
        last = t;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // ====== 内存采样 (2s 一次) ======
  useEffect(() => {
    const id = setInterval(() => {
      const perfMem = (performance as Performance & { memory?: PerfMemory }).memory;
      if (perfMem) setMem(perfMem.usedJSHeapSize / 1024 / 1024);
    }, 2000);
    return () => clearInterval(id);
  }, []);

  // ====== Web Vitals (PerformanceObserver) ======
  useEffect(() => {
    if (typeof PerformanceObserver === 'undefined') return;

    // LCP
    try {
      const lcpObs = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const last = entries[entries.length - 1] as LCPEntry | undefined;
        if (last) setVitals((v) => ({ ...v, lcp: last.renderTime || last.loadTime || null }));
      });
      lcpObs.observe({ type: 'largest-contentful-paint', buffered: true });
    } catch { /* unsupported */ }

    // FCP
    try {
      const fcpObs = new PerformanceObserver((list) => {
        const entries = list.getEntriesByName('first-contentful-paint');
        if (entries.length) setVitals((v) => ({ ...v, fcp: entries[0].startTime }));
      });
      fcpObs.observe({ type: 'paint', buffered: true });
    } catch { /* unsupported */ }

    // CLS
    try {
      let cls = 0;
      const clsObs = new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as unknown as LayoutShiftEntry[]) {
          if (!entry.hadRecentInput) cls += entry.value;
        }
        setVitals((v) => ({ ...v, cls: cls }));
      });
      clsObs.observe({ type: 'layout-shift', buffered: true });
    } catch { /* unsupported */ }

    // INP (Interaction to Next Paint, 替代 FID)
    try {
      const inpObs = new PerformanceObserver((list) => {
        const entries = list.getEntries() as unknown as PerformanceEventTiming[];
        if (entries.length) {
          const worst = Math.max(...entries.map((e) => e.duration));
          setVitals((v) => ({ ...v, inp: worst }));
          if (worst > 200) setLastEvent(`INP ${fmtMs(worst)} ⚠️`);
        }
      });
      inpObs.observe({ type: 'event', buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
    } catch { /* unsupported */ }

    // Long Task (>50ms 主线程阻塞)
    try {
      const ltObs = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        setLongTasks((c) => c + entries.length);
        if (entries.length) {
          const worst = Math.max(...entries.map((e) => e.duration));
          setLastEvent(`长任务 ${fmtMs(worst)}`);
        }
      });
      ltObs.observe({ type: 'longtask', buffered: true });
    } catch { /* unsupported */ }

    // Navigation Timing → TTFB
    try {
      const navObs = new PerformanceObserver((list) => {
        for (const entry of list.getEntriesByType('navigation') as unknown as PerformanceNavigationTiming[]) {
          const ttfb = entry.responseStart - entry.requestStart;
          setVitals((v) => ({ ...v, ttfb }));
        }
      });
      navObs.observe({ type: 'navigation', buffered: true });
    } catch { /* unsupported */ }
  }, []);

  // ====== 路由切换耗时 ======
  useEffect(() => {
    if (location.pathname === lastPath.current) return;
    const elapsed = performance.now() - routeStart.current;
    setRouteMs(elapsed);
    routeStart.current = performance.now();
    lastPath.current = location.pathname;
    setLastEvent(`路由 ${location.pathname} ${fmtMs(elapsed)}`);
  }, [location.pathname]);

  // ====== 折叠时不渲染 ======
  if (!open) {
    return (
      <Tooltip title={`性能监控 · FPS ${fps} · 内存 / Web Vitals / 路由耗时 / 长任务`} placement="right">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="打开性能监控浮窗"
          className="fixed bottom-4 left-4 z-50 h-12 pl-3 pr-4 rounded-full bg-white/95 backdrop-blur text-slate-700 shadow-lg hover:shadow-xl hover:bg-white active:scale-95 transition-all flex items-center gap-2 border border-slate-200"
        >
          <span className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
            <Gauge size={18} />
          </span>
          <span className="text-sm font-semibold">性能</span>
          <span className="text-xs text-slate-400 font-mono tabular-nums">{fps}</span>
        </button>
      </Tooltip>
    );
  }

  const fpsColor = colorBy(fps, 55, 30, false);
  const lcpColor = colorBy(vitals.lcp ?? 0, 2500, 4000);
  const inpColor = colorBy(vitals.inp ?? 0, 200, 500);
  const clsColor = colorBy(vitals.cls ?? 0, 0.1, 0.25);
  const fcpColor = colorBy(vitals.fcp ?? 0, 1800, 3000);
  const ttfbColor = colorBy(vitals.ttfb ?? 0, 800, 1800);
  const routeColor = colorBy(routeMs ?? 0, 200, 1000);

  return (
    <div
      className="fixed bottom-4 left-4 z-50 w-72 rounded-xl bg-slate-900/95 text-slate-100 shadow-2xl border border-slate-700 text-xs font-mono overflow-hidden"
      role="status"
      aria-label="性能监控浮窗"
    >
      <div className="flex items-center justify-between px-3 py-2 bg-slate-800/70 border-b border-slate-700">
        <span className="font-semibold tracking-wider">PERF WATCH</span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="关闭性能监控"
          className="text-slate-400 hover:text-white"
        >
          ✕
        </button>
      </div>
      <div className="p-3 space-y-2">
        <Row label="FPS" value={String(fps)} color={fpsColor} />
        <Row label="内存" value={mem != null ? `${mem.toFixed(1)}MB` : '—'} color={mem == null ? '#94A3B8' : mem < 100 ? COLORS.good : mem < 200 ? COLORS.warn : COLORS.bad} />
        <hr className="border-slate-700" />
        <Row label="LCP" value={fmtMs(vitals.lcp)} color={lcpColor} hint="≤2.5s 良好" />
        <Row label="INP" value={fmtMs(vitals.inp)} color={inpColor} hint="≤200ms 良好" />
        <Row label="CLS" value={vitals.cls?.toFixed(3) ?? '—'} color={clsColor} hint="≤0.1 良好" />
        <Row label="FCP" value={fmtMs(vitals.fcp)} color={fcpColor} hint="≤1.8s 良好" />
        <Row label="TTFB" value={fmtMs(vitals.ttfb)} color={ttfbColor} hint="≤800ms 良好" />
        <hr className="border-slate-700" />
        <Row label="路由" value={fmtMs(routeMs)} color={routeColor} hint={location.pathname} />
        <Row label="长任务" value={String(longTasks)} color={longTasks === 0 ? COLORS.good : longTasks < 5 ? COLORS.warn : COLORS.bad} />
        {lastEvent && (
          <div className="text-[10px] text-slate-400 mt-1 truncate" title={lastEvent}>
            事件: {lastEvent}
          </div>
        )}
      </div>
    </div>
  );
};

const Row: React.FC<{ label: string; value: string; color: string; hint?: string }> = ({ label, value, color, hint }) => (
  <div className="flex items-center justify-between gap-2" title={hint}>
    <span className="text-slate-400">{label}</span>
    <span className="font-semibold" style={{ color }}>{value}</span>
  </div>
);

export default PerfWatch;
