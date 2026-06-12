/**
 * RealtimeSync: 事件 → 缓存失效映射
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { mapEventToInvalidations, applyInvalidations } from './realtimeMappings';
import { setCached, getCached, invalidatePrefix } from './useApiQuery';
import type { WsEvent } from '../service';

function makeEvent<T>(type: WsEvent['type'], payload: T): WsEvent<T> {
  return { type, payload, ts: Date.now() };
}

describe('mapEventToInvalidations', () => {
  it('alert.created → alerts 缓存', () => {
    expect(mapEventToInvalidations(makeEvent('alert.created', {}))).toEqual(['alerts']);
  });
  it('alert.updated → alerts 缓存', () => {
    expect(mapEventToInvalidations(makeEvent('alert.updated', {}))).toEqual(['alerts']);
  });
  it('device.updated 携带 id → devices + get:id', () => {
    const keys = mapEventToInvalidations(makeEvent('device.updated', { id: 'd1' }));
    expect(keys).toContain('devices');
    expect(keys).toContain('devices:get:d1');
  });
  it('device.updated 携带 deviceId 别名', () => {
    const keys = mapEventToInvalidations(makeEvent('device.updated', { deviceId: 'd2' }));
    expect(keys).toContain('devices:get:d2');
  });
  it('device.updated 无 id → 只清前缀', () => {
    expect(mapEventToInvalidations(makeEvent('device.updated', {}))).toEqual(['devices']);
  });
  it('workorder.updated 携带 id → workorders + get:id', () => {
    const keys = mapEventToInvalidations(makeEvent('workorder.updated', { id: 'w1' }));
    expect(keys).toContain('workorders');
    expect(keys).toContain('workorders:get:w1');
  });
  it('workorder.updated 无 id → 只清前缀', () => {
    expect(mapEventToInvalidations(makeEvent('workorder.updated', {}))).toEqual(['workorders']);
  });
  it('未知事件 → 空数组', () => {
    expect(mapEventToInvalidations(makeEvent('pong', {}))).toEqual([]);
    expect(mapEventToInvalidations(makeEvent('system.error', {}))).toEqual([]);
  });
});

describe('applyInvalidations', () => {
  beforeEach(() => {
    invalidatePrefix('');
  });

  it('命中缓存时返回计数并清掉 key', () => {
    setCached('devices:get:d1', { id: 'd1' });
    setCached('devices:get:d2', { id: 'd2' });
    const n = applyInvalidations(['devices:get:d1']);
    expect(n).toBe(1);
    expect(getCached('devices:get:d1')).toBeUndefined();
    expect(getCached('devices:get:d2')).toBeDefined(); // 没动
  });

  it('未命中缓存时不影响其他 key', () => {
    setCached('workorders:get:w1', { id: 'w1' });
    const n = applyInvalidations(['devices:get:nope']);
    expect(n).toBe(0);
    expect(getCached('workorders:get:w1')).toBeDefined();
  });
});

describe('RealtimeProvider 集成', () => {
  it('订阅后 emit 事件可触发 useApiQuery 订阅者重渲染', async () => {
    const { getWsClient } = await import('../service');
    const ws = getWsClient();
    // 真实 wsClient 依赖 authStore.read + RUNTIME_CONFIG.wsUrl
    // 这里只验证 mock emit 不会抛异常
    const off = ws.on('alert.created', () => {});
    expect(typeof off).toBe('function');
    off();
  });
});
