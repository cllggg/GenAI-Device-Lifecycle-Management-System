/**
 * 实时事件 → 缓存失效映射 (纯函数, 无副作用, 易测)
 *
 * 与 useRealtimeSync.tsx (组件) 解耦, 避免 react-refresh 警告
 */
import { invalidatePrefix, getCached } from './useApiQuery';
import type { WsEvent } from '../service';

export const KEY_DEVICES = 'devices';
export const KEY_WORK_ORDERS = 'workorders';
export const KEY_ALERTS = 'alerts';

interface DeviceUpdatePayload {
  id?: string;
  deviceId?: string;
}

interface WorkOrderUpdatePayload {
  id?: string;
  workOrderId?: string;
}

/** 事件 → 缓存失效策略 (纯函数, 易测) */
export function mapEventToInvalidations(event: WsEvent): string[] {
  switch (event.type) {
    case 'alert.created':
    case 'alert.updated':
      return [KEY_ALERTS];
    case 'device.updated': {
      const p = event.payload as DeviceUpdatePayload | undefined;
      const id = p?.id ?? p?.deviceId;
      return id ? [KEY_DEVICES, `${KEY_DEVICES}:get:${id}`] : [KEY_DEVICES];
    }
    case 'workorder.updated': {
      const p = event.payload as WorkOrderUpdatePayload | undefined;
      const id = p?.id ?? p?.workOrderId;
      return id ? [KEY_WORK_ORDERS, `${KEY_WORK_ORDERS}:get:${id}`] : [KEY_WORK_ORDERS];
    }
    default:
      return [];
  }
}

/** 应用到缓存 (供 test / debug 调用). 返回实际被命中(原本有数据)的 key 数 */
export function applyInvalidations(keys: string[]): number {
  let n = 0;
  for (const k of keys) {
    if (getCached(k) !== undefined) n++;
    invalidatePrefix(k);
  }
  return n;
}
