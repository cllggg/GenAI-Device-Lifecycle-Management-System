import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useDashboardKpis } from './useDashboardKpis';
import type { Device, AlertItem, WorkOrder } from '../types';

const makeDevice = (overrides: Partial<Device> = {}): Device => ({
  id: 'D-1',
  name: 'X',
  type: 'CNC',
  status: 'running',
  healthScore: 80,
  realtime: { load: 70, powerKw: 5, temp: 50, vibration: 1 },
  ...overrides,
} as unknown as Device);

const makeAlert = (level: AlertItem['level']): AlertItem => ({
  key: `a-${Math.random()}`,
  time: '2024-01-01',
  device: 'D-1',
  message: 'm',
  level,
} as AlertItem);

const makeOrder = (overrides: Partial<WorkOrder> = {}): WorkOrder => ({
  id: 'WO-1',
  status: 'pending',
  priority: 'low',
  ...overrides,
} as unknown as WorkOrder);

describe('useDashboardKpis', () => {
  it('空数据 → 全 0, 不抛错', () => {
    const { result } = renderHook(() => useDashboardKpis([], [], []));
    expect(result.current.onlineCount).toBe(0);
    expect(result.current.warningCount).toBe(0);
    expect(result.current.avgHealth).toBe(0);
    expect(result.current.criticalAlerts).toBe(0);
    expect(result.current.activeAlerts).toEqual([]);
    expect(result.current.downtimeLoss).toBe(0);
  });

  it('在线/告警/停止设备统计正确', () => {
    const devices = [
      makeDevice({ id: 'D1', status: 'running' }),
      makeDevice({ id: 'D2', status: 'running' }),
      makeDevice({ id: 'D3', status: 'warning' }),
      makeDevice({ id: 'D4', status: 'stopped' }),
    ];
    const { result } = renderHook(() => useDashboardKpis(devices, [], []));
    expect(result.current.onlineCount).toBe(2);
    expect(result.current.warningCount).toBe(2); // warning + stopped
    expect(result.current.stoppedCount).toBe(1);
  });

  it('avgHealth 取整 (4 舍 5 入)', () => {
    const devices = [
      makeDevice({ healthScore: 80 }),
      makeDevice({ healthScore: 90 }),
      makeDevice({ healthScore: 100 }),
    ];
    const { result } = renderHook(() => useDashboardKpis(devices, [], []));
    expect(result.current.avgHealth).toBe(90); // (80+90+100)/3 = 90
  });

  it('criticalAlerts + activeAlerts 仅含 critical/warning', () => {
    const alerts = [
      makeAlert('critical'),
      makeAlert('warning'),
      makeAlert('info'),
      makeAlert('critical'),
    ];
    const { result } = renderHook(() => useDashboardKpis([], alerts, []));
    expect(result.current.criticalAlerts).toBe(2);
    expect(result.current.activeAlerts).toHaveLength(3); // critical×2 + warning×1
  });

  it('工单 KPI', () => {
    const orders = [
      makeOrder({ status: 'pending',   priority: 'high' }),
      makeOrder({ status: 'pending',   priority: 'low'  }),
      makeOrder({ status: 'in_progress' }),
      makeOrder({ status: 'closed' }),
    ];
    const { result } = renderHook(() => useDashboardKpis([], [], orders));
    expect(result.current.pendingUrgentOrders).toBe(1);
    expect(result.current.inProgressOrders).toBe(1);
  });

  it('停机损失 = 停机设备数 × avgDowntimeHours × hourlyCost', () => {
    const devices = [
      makeDevice({ id: 'D1', status: 'stopped', hourlyCost: 200 }),
      makeDevice({ id: 'D2', status: 'stopped', hourlyCost: 400 }),
      makeDevice({ id: 'D3', status: 'running' }),
    ];
    const { result } = renderHook(() => useDashboardKpis(devices, [], [], { avgDowntimeHours: 2 }));
    // 2 台停机 × 2h × (200+400)/2=300 都不对
    // 实际: 200*2 + 400*2 = 400 + 800 = 1200
    expect(result.current.downtimeLoss).toBe(1200);
  });

  it('无 hourlyCost 时使用 fallbackHourlyCost', () => {
    const devices = [makeDevice({ id: 'D1', status: 'stopped' })];
    const { result } = renderHook(() => useDashboardKpis(devices, [], [], {
      avgDowntimeHours: 1,
      fallbackHourlyCost: 500,
    }));
    expect(result.current.downtimeLoss).toBe(500);
  });
});
