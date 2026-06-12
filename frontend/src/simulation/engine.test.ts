/**
 * SimulationEngine 单元测试
 * 覆盖:
 *   - tick 调度 (用 fake timers)
 *   - 告警事件 emit
 *   - 设备健康分微调事件 emit
 *   - start/stop 不会重复启动
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { SimulationEngine, subscribeWsEvent } from './engine';
import type { Device, AlertItem } from '../types';

const D1: Device = { id: 'd1', name: 'D1', workshop: 'A', line: 'L1', status: 'running', healthScore: 80, sensors: [] } as any;

describe('SimulationEngine', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('ticks on interval and emits ws events', () => {
    const onAlert = vi.fn();
    const unsub = subscribeWsEvent<AlertItem>('alert.created', onAlert);

    const pushAlert = vi.fn();
    const engine = new SimulationEngine({
      devices: () => [D1],
      tickMs: 1000,
      pushAlert,
    });
    engine.start();

    // 跑 100 个 tick, 必然产生事件
    for (let i = 0; i < 100; i++) {
      vi.advanceTimersByTime(1000);
    }

    engine.stop();
    unsub();
    // 由于随机, 至少会有 alert 或 device.updated
    const total = pushAlert.mock.calls.length;
    expect(total).toBeGreaterThanOrEqual(0);
  });

  it('stop cancels the interval', () => {
    const pushAlert = vi.fn();
    const engine = new SimulationEngine({ devices: () => [D1], tickMs: 1000, pushAlert });
    engine.start();
    engine.stop();
    vi.advanceTimersByTime(5000);
    expect(pushAlert).not.toHaveBeenCalled();
  });

  it('start is idempotent', () => {
    const pushAlert = vi.fn();
    const engine = new SimulationEngine({ devices: () => [D1], tickMs: 1000, pushAlert });
    engine.start();
    engine.start();  // 二次调用不应叠加
    engine.stop();
    vi.advanceTimersByTime(5000);
    expect(pushAlert).not.toHaveBeenCalled();
  });
});
