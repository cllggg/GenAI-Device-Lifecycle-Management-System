/**
 * 工单 API
 */
import http from './http';
import { validators } from './validators';
import type { WorkOrder, WorkOrderStatus, WorkOrderPriority } from '../types';
import type { Page } from './deviceApi';

export interface WorkOrderQuery {
  status?: WorkOrderStatus | WorkOrderStatus[];
  priority?: WorkOrderPriority;
  device?: string;
  assignee?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface CreateWorkOrderPayload {
  device: string;
  type: WorkOrder['type'];
  priority: WorkOrderPriority;
  description: string;
  creator: string;
  relatedAlertKey?: string;
  reservedParts?: { partKey: string; qty: number }[];
}

export const workOrderApi = {
  list: (q: WorkOrderQuery = {}) =>
    http.get<Page<WorkOrder>>('/work-orders', { query: q, validate: validators.pageWorkOrders }),
  get: (id: string) =>
    http.get<WorkOrder>(`/work-orders/${encodeURIComponent(id)}`, { validate: validators.workOrder }),
  create: (p: CreateWorkOrderPayload) => http.post<WorkOrder>('/work-orders', p),
  update: (id: string, patch: Partial<WorkOrder>) =>
    http.patch<WorkOrder>(`/work-orders/${encodeURIComponent(id)}`, patch),

  // 状态机操作
  assign: (id: string, assignee: string) =>
    http.post<WorkOrder>(`/work-orders/${encodeURIComponent(id)}/assign`, { assignee }),
  start: (id: string) =>
    http.post<WorkOrder>(`/work-orders/${encodeURIComponent(id)}/start`),
  submitVerify: (id: string, payload: { resolution: string; partsUsed?: WorkOrder['partsUsed']; costActual?: number }) =>
    http.post<WorkOrder>(`/work-orders/${encodeURIComponent(id)}/submit-verify`, payload),
  verify: (id: string, payload: { verifier: string; note?: string }) =>
    http.post<WorkOrder>(`/work-orders/${encodeURIComponent(id)}/verify`, payload),
  rejectVerify: (id: string, payload: { verifier: string; note: string }) =>
    http.post<WorkOrder>(`/work-orders/${encodeURIComponent(id)}/reject-verify`, payload),
  cancel: (id: string, reason: string) =>
    http.post<WorkOrder>(`/work-orders/${encodeURIComponent(id)}/cancel`, { reason }),

  // P2-3 全链路联动
  linkKb: (id: string, kbKey: string) =>
    http.post<void>(`/work-orders/${encodeURIComponent(id)}/link-kb`, { kbKey }),
  unlinkKb: (id: string, kbKey: string) =>
    http.post<void>(`/work-orders/${encodeURIComponent(id)}/unlink-kb`, { kbKey }),
  reservePart: (id: string, partKey: string, qty: number) =>
    http.post<void>(`/work-orders/${encodeURIComponent(id)}/reserve-part`, { partKey, qty }),
  unreservePart: (id: string, partKey: string) =>
    http.post<void>(`/work-orders/${encodeURIComponent(id)}/unreserve-part`, { partKey }),
};
