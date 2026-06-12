/**
 * 设备 API
 */
import http from './http';
import { validators } from './validators';
import type { Device } from '../types';

export interface DeviceQuery {
  workshop?: string;
  line?: string;
  status?: string;
  minScore?: number;
  maxScore?: number;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export const deviceApi = {
  list: (q: DeviceQuery = {}) => http.get<Page<Device>>('/devices', { query: q, validate: validators.pageDevices }),

  get: (id: string) => http.get<Device>(`/devices/${encodeURIComponent(id)}`, { validate: validators.device }),

  create: (d: Omit<Device, 'id'>) => http.post<Device>('/devices', d),

  update: (id: string, patch: Partial<Device>) =>
    http.patch<Device>(`/devices/${encodeURIComponent(id)}`, patch),

  remove: (id: string) => http.delete<void>(`/devices/${encodeURIComponent(id)}`),

  /** 批量获取 (用于 3D 场景一次性加载) */
  listAll: () => http.get<Device[]>('/devices/all'),
};
