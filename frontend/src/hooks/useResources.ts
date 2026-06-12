/**
 * 告警 / 备件 / 知识库 域 Hooks
 */
import { alertApi, sparePartApi, kbApi } from '../service/resourceApi';
import type { AlertItem, SparePart, KbDocument, QAEntry, AlertLevel } from '../types';
import { useApiQuery, useApiMutation, invalidatePrefix } from './useApiQuery';
import type { Page } from '../service/deviceApi';

// ====== 告警 ======

const KEY_ALERTS = 'alerts';
const keyAlertsList = (q: { level?: AlertLevel; device?: string; limit?: number }) =>
  `${KEY_ALERTS}:list:${JSON.stringify(q)}`;

export function useAlerts(query: { level?: AlertLevel; device?: string; limit?: number } = {}) {
  return useApiQuery<Page<AlertItem>>(
    () => alertApi.list(query),
    [JSON.stringify(query)],
    { cacheKey: keyAlertsList(query) },
  );
}

export function useAcknowledgeAlert() {
  return useApiMutation<string, void>(
    (key) => alertApi.acknowledge(key),
    { invalidateKeys: [KEY_ALERTS] },
  );
}

// ====== 备件 ======

const KEY_PARTS = 'spareparts';
const keyPartsList = (q: { device?: string; lowStock?: boolean; search?: string }) =>
  `${KEY_PARTS}:list:${JSON.stringify(q)}`;

export function useSpareParts(query: { device?: string; lowStock?: boolean; search?: string } = {}) {
  return useApiQuery<Page<SparePart>>(
    () => sparePartApi.list(query),
    [JSON.stringify(query)],
    { cacheKey: keyPartsList(query) },
  );
}

export function useCreatePurchaseOrder() {
  return useApiMutation<{ key: string; qty: number; supplier?: string }, SparePart>(
    ({ key, qty, supplier }) => sparePartApi.createPurchaseOrder(key, { qty, supplier }),
    { invalidateKeys: [KEY_PARTS] },
  );
}

export function useAdvancePurchaseStage() {
  return useApiMutation<{ key: string; stage: string; note?: string }, SparePart>(
    ({ key, stage, note }) => sparePartApi.advanceStage(key, { stage, note }),
    { invalidateKeys: [KEY_PARTS] },
  );
}

// ====== 知识库 ======

const KEY_KB = 'kb';
const keyKbDocs = (q: { search?: string; status?: string }) => `${KEY_KB}:docs:${JSON.stringify(q)}`;
const keyKbQA = (q: { search?: string; status?: string; category?: string }) => `${KEY_KB}:qa:${JSON.stringify(q)}`;

export function useKbDocuments(q: { search?: string; status?: string } = {}) {
  return useApiQuery<Page<KbDocument>>(
    () => kbApi.listDocs(q),
    [JSON.stringify(q)],
    { cacheKey: keyKbDocs(q) },
  );
}

export function useKbQA(q: { search?: string; status?: string; category?: string } = {}) {
  return useApiQuery<Page<QAEntry>>(
    () => kbApi.listQA(q),
    [JSON.stringify(q)],
    { cacheKey: keyKbQA(q) },
  );
}

export function useAddQA() {
  return useApiMutation<Omit<QAEntry, 'key'>, QAEntry>(
    (q) => kbApi.addQA(q),
    { invalidateKeys: [KEY_KB] },
  );
}

export function useApproveQA() {
  return useApiMutation<string, void>(
    (key) => kbApi.approveQA(key),
    { invalidateKeys: [KEY_KB] },
  );
}

export function useRejectQA() {
  return useApiMutation<{ key: string; reason: string }, void>(
    ({ key, reason }) => kbApi.rejectQA(key, reason),
    { invalidateKeys: [KEY_KB] },
  );
}

export function useUploadDoc() {
  return useApiMutation<{ file: File; name?: string; type?: string }, KbDocument>(
    ({ file, name, type }) => kbApi.uploadDoc(file, { name, type }),
    { invalidateKeys: [KEY_KB] },
  );
}

export function useDeleteDoc() {
  return useApiMutation<string, void>(
    (key) => kbApi.deleteDoc(key),
    { invalidateKeys: [KEY_KB] },
  );
}

export function invalidateAlerts() { invalidatePrefix(KEY_ALERTS); }
export function invalidateSpareParts() { invalidatePrefix(KEY_PARTS); }
export function invalidateKb() { invalidatePrefix(KEY_KB); }
