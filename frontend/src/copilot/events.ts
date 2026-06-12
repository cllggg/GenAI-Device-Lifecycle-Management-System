/**
 * P8-2 智脑事件总线
 *  - 记录每次 query 的耗时/缓存命中/plan 步骤数
 *  - 供 CopilotDebug 面板订阅展示
 *  - 仅调试用, 不会持久化
 */
export interface CopilotEvent {
  id: string;
  query: string;
  ts: number;
  hit: boolean;            // 缓存命中
  matchedQuery?: string;   // 命中的原 query
  planSteps: number;
  finalLength: number;     // 答案字符数
  durationMs: number;      // 处理耗时
}

const MAX_EVENTS = 50;
const listeners = new Set<(events: CopilotEvent[]) => void>();
let events: CopilotEvent[] = [];

export function recordCopilotEvent(e: Omit<CopilotEvent, 'id' | 'ts'>) {
  const evt: CopilotEvent = { id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, ts: Date.now(), ...e };
  events = [evt, ...events].slice(0, MAX_EVENTS);
  listeners.forEach((fn) => fn(events));
}

export function getCopilotEvents() {
  return events;
}

export function clearCopilotEvents() {
  events = [];
  listeners.forEach((fn) => fn(events));
}

export function subscribeCopilotEvents(fn: (events: CopilotEvent[]) => void): () => void {
  listeners.add(fn);
  fn(events);
  return () => { listeners.delete(fn); };
}

/** 汇总统计 */
export function copilotStats() {
  if (events.length === 0) {
    return { total: 0, hits: 0, avgDuration: 0, p95Duration: 0, hitRate: 0 };
  }
  const hits = events.filter((e) => e.hit).length;
  const durations = events.map((e) => e.durationMs).sort((a, b) => a - b);
  const avg = durations.reduce((s, v) => s + v, 0) / durations.length;
  const p95 = durations[Math.floor(durations.length * 0.95)] ?? 0;
  return {
    total: events.length,
    hits,
    avgDuration: avg,
    p95Duration: p95,
    hitRate: hits / events.length,
  };
}

// ---- P11-1 通用业务事件总线 (告警/设备状态变化等) ----
type AnyListener = (payload: unknown) => void;
const genericListeners = new Map<string, Set<AnyListener>>();

export function emit(eventName: string, payload: unknown) {
  genericListeners.get(eventName)?.forEach((fn) => fn(payload));
}

export function on(eventName: string, fn: AnyListener): () => void {
  if (!genericListeners.has(eventName)) genericListeners.set(eventName, new Set());
  genericListeners.get(eventName)!.add(fn);
  return () => { genericListeners.get(eventName)?.delete(fn); };
}
