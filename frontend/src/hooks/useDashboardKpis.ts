import { useMemo } from 'react';
import type { Device, AlertItem, WorkOrder } from '../types';

export interface DashboardKpis {
  /** 设备相关 */
  onlineCount: number;
  warningCount: number;
  stoppedCount: number;
  avgHealth: number;
  totalPowerKw: number;
  /** 告警相关 */
  criticalAlerts: number;
  activeAlerts: AlertItem[];
  /** 工单相关 */
  pendingUrgentOrders: number;
  inProgressOrders: number;
  /** 损失估算 */
  downtimeLoss: number;
}

interface UseDashboardKpisOptions {
  /** 已停机设备累计小时数 (演示用, 真实场景接入 MTBF/历史) */
  avgDowntimeHours?: number;
  /** 设备无 hourlyCost 时使用的兜底单价 (元/小时) */
  fallbackHourlyCost?: number;
}

/**
 * P-rev 2.7: 抽 useDashboardKpis
 *  - Dashboard 原本有 5 处 useMemo 算 KPI, 现在所有派生聚拢到一个 hook
 *  - 业务规则 (停机小时数/小时单价兜底) 注入而非硬编码
 *  - memo 集中, 减少 Dashboard 组件自身的 useMemo 噪声
 */
export function useDashboardKpis(
  devices: Device[],
  alerts: AlertItem[],
  workOrders: WorkOrder[],
  options: UseDashboardKpisOptions = {},
): DashboardKpis {
  const { avgDowntimeHours = 1.5, fallbackHourlyCost = 300 } = options;
  return useMemo(() => {
    const onlineCount = devices.filter(d => d.status === 'running').length;
    const warningCount = devices.filter(d => d.status === 'warning' || d.status === 'stopped').length;
    const stoppedCount = devices.filter(d => d.status === 'stopped').length;
    const avgHealth = devices.length
      ? Math.round(devices.reduce((s, d) => s + d.healthScore, 0) / devices.length)
      : 0;
    const totalPowerKw = devices.reduce((s, d) => s + (d.realtime?.powerKw ?? 0), 0);

    const criticalAlerts = alerts.filter(a => a.level === 'critical').length;
    const activeAlerts = alerts.filter(a => a.level === 'critical' || a.level === 'warning');

    const pendingUrgentOrders = workOrders.filter(o => o.status === 'pending' && o.priority === 'high').length;
    const inProgressOrders = workOrders.filter(o => o.status === 'in_progress').length;

    const downtimeLoss = devices
      .filter(d => d.status === 'stopped')
      .reduce((sum, d) => sum + (d.hourlyCost ?? fallbackHourlyCost) * avgDowntimeHours, 0);

    return {
      onlineCount, warningCount, stoppedCount, avgHealth, totalPowerKw,
      criticalAlerts, activeAlerts,
      pendingUrgentOrders, inProgressOrders,
      downtimeLoss,
    };
  }, [devices, alerts, workOrders, avgDowntimeHours, fallbackHourlyCost]);
}
