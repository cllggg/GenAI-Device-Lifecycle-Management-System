/**
 * 实时同步层: WS 事件 → useApiQuery 缓存失效
 *
 * 职责:
 *   - 订阅 wsClient 的领域事件 (alert/device/workorder)
 *   - 把事件映射到 useApiQuery 的 invalidatePrefix, 让上层 hook 自动 refetch
 *
 * 用法: 把 <RealtimeProvider /> 放在路由根
 */
import { useEffect } from 'react';
import { getWsClient, type WsEvent, type WsEventType } from '../service';
import { mapEventToInvalidations, applyInvalidations } from './realtimeMappings';

const SUBSCRIBED_EVENTS: WsEventType[] = [
  'alert.created',
  'alert.updated',
  'device.updated',
  'workorder.updated',
];

export function RealtimeProvider() {
  useEffect(() => {
    const ws = getWsClient();
    if (!ws) return undefined;

    const offs = SUBSCRIBED_EVENTS.map((t) =>
      ws.on(t, (event: WsEvent) => {
        const keys = mapEventToInvalidations(event);
        if (keys.length) applyInvalidations(keys);
      }),
    );
    return () => {
      offs.forEach((off) => off());
    };
  }, []);

  return null;
}

export default RealtimeProvider;
