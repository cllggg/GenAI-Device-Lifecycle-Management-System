/**
 * 设备域 Hooks
 * 包装 deviceApi, 提供 useDevices / useDevice / useCreateDevice 等
 */
import { deviceApi, type DeviceQuery, type Page } from '../service/deviceApi';
import type { Device } from '../types';
import { useApiQuery, useApiMutation, invalidateKey, invalidatePrefix } from './useApiQuery';

const KEY_DEVICES = 'devices';
const keyList = (q: DeviceQuery) => `${KEY_DEVICES}:list:${stableStringify(q)}`;
const keyGet = (id: string) => `${KEY_DEVICES}:get:${id}`;

function stableStringify(o: unknown): string {
  if (o === null || typeof o !== 'object') return JSON.stringify(o);
  if (Array.isArray(o)) return '[' + o.map(stableStringify).join(',') + ']';
  const keys = Object.keys(o as Record<string, unknown>).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + stableStringify((o as Record<string, unknown>)[k])).join(',') + '}';
}

export function useDevices(query: DeviceQuery = {}) {
  return useApiQuery<Page<Device>>(
    () => deviceApi.list(query),
    [stableStringify(query)],
    { cacheKey: keyList(query) },
  );
}

export function useDevice(id: string | undefined) {
  return useApiQuery<Device>(
    () => deviceApi.get(id as string),
    [id],
    { cacheKey: id ? keyGet(id) : undefined, enabled: !!id },
  );
}

export function useCreateDevice() {
  return useApiMutation<Omit<Device, 'id'>, Device>(
    (payload) => deviceApi.create(payload),
    { invalidateKeys: [(_d) => keyList({}), KEY_DEVICES] },
  );
}

export function useUpdateDevice() {
  return useApiMutation<{ id: string; patch: Partial<Device> }, Device>(
    ({ id, patch }) => deviceApi.update(id, patch),
    {
      invalidateKeys: [
        (_d, vars) => keyGet(vars.id),
        (_d, _vars) => keyList({}),
        KEY_DEVICES,
      ],
    },
  );
}

export function useDeleteDevice() {
  return useApiMutation<string, void>(
    (id) => deviceApi.remove(id),
    { invalidateKeys: [KEY_DEVICES, (_d, id) => keyGet(id)] },
  );
}

/** 工具: 让组件 invalidate 设备缓存 */
export function invalidateDevices() {
  invalidatePrefix(KEY_DEVICES);
}

export { invalidateKey };
