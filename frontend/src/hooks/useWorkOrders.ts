/**
 * 工单域 Hooks
 */
import { workOrderApi, type WorkOrderQuery, type CreateWorkOrderPayload } from '../service/workOrderApi';
import type { WorkOrder } from '../types';
import { useApiQuery, useApiMutation, invalidatePrefix } from './useApiQuery';
import { invalidateDevices } from './useDevices';

const KEY = 'workorders';
const keyList = (q: WorkOrderQuery) => `${KEY}:list:${stableStringify(q)}`;
const keyGet = (id: string) => `${KEY}:get:${id}`;

function stableStringify(o: unknown): string {
  if (o === null || typeof o !== 'object') return JSON.stringify(o);
  if (Array.isArray(o)) return '[' + o.map(stableStringify).join(',') + ']';
  const keys = Object.keys(o as Record<string, unknown>).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + stableStringify((o as Record<string, unknown>)[k])).join(',') + '}';
}

export function useWorkOrders(query: WorkOrderQuery = {}) {
  return useApiQuery<{ items: WorkOrder[]; total: number; page: number; pageSize: number }>(
    () => workOrderApi.list(query),
    [stableStringify(query)],
    { cacheKey: keyList(query) },
  );
}

export function useWorkOrder(id: string | undefined) {
  return useApiQuery<WorkOrder>(
    () => workOrderApi.get(id as string),
    [id],
    { cacheKey: id ? keyGet(id) : undefined, enabled: !!id },
  );
}

export function useCreateWorkOrder() {
  return useApiMutation<CreateWorkOrderPayload, WorkOrder>(
    (payload) => workOrderApi.create(payload),
    {
      // 创建后让列表重新拉取, 设备缓存也失效 (健康分可能变化)
      invalidateKeys: [KEY, (_d) => keyList({})],
      onSuccess: () => invalidateDevices(),
    },
  );
}

export function useUpdateWorkOrder() {
  return useApiMutation<{ id: string; patch: Partial<WorkOrder> }, WorkOrder>(
    ({ id, patch }) => workOrderApi.update(id, patch),
    {
      invalidateKeys: [
        KEY,
        (_d, vars) => keyGet(vars.id),
        (_d, _vars) => keyList({}),
      ],
    },
  );
}

// 状态机操作
export function useAssignWorkOrder() {
  return useApiMutation<{ id: string; assignee: string }, WorkOrder>(
    ({ id, assignee }) => workOrderApi.assign(id, assignee),
    { invalidateKeys: [KEY], retry: { count: 2, onRetry: (e, n) => console.warn(`[workorder.assign] retry #${n}:`, e.message) } },
  );
}

export function useStartWorkOrder() {
  return useApiMutation<{ id: string }, WorkOrder>(
    ({ id }) => workOrderApi.start(id),
    { invalidateKeys: [KEY], retry: 1 },
  );
}

export function useSubmitVerifyWorkOrder() {
  return useApiMutation<
    { id: string; resolution: string; partsUsed?: WorkOrder['partsUsed']; costActual?: number },
    WorkOrder
  >(
    (p) => workOrderApi.submitVerify(p.id, { resolution: p.resolution, partsUsed: p.partsUsed, costActual: p.costActual }),
    {
      invalidateKeys: [KEY, (_d) => `spareparts:list`],
      onSuccess: () => invalidateDevices(),
      retry: 1,
    },
  );
}

export function useVerifyWorkOrder() {
  return useApiMutation<{ id: string; verifier: string; note?: string }, WorkOrder>(
    ({ id, verifier, note }) => workOrderApi.verify(id, { verifier, note }),
    { invalidateKeys: [KEY], retry: 1 },
  );
}

export function useRejectVerifyWorkOrder() {
  return useApiMutation<{ id: string; verifier: string; note: string }, WorkOrder>(
    ({ id, verifier, note }) => workOrderApi.rejectVerify(id, { verifier, note }),
    { invalidateKeys: [KEY], retry: 1 },
  );
}

export function useCancelWorkOrder() {
  return useApiMutation<{ id: string; reason: string }, WorkOrder>(
    ({ id, reason }) => workOrderApi.cancel(id, reason),
    { invalidateKeys: [KEY], retry: 1 },
  );
}

export function invalidateWorkOrders() {
  invalidatePrefix(KEY);
}
