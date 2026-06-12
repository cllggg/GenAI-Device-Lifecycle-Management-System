/**
 * 告警 / 备件 / 知识库 API
 */
import http from './http';
import { validators } from './validators';
import type { AlertItem, AlertLevel, SparePart, KbDocument, QAEntry } from '../types';
import type { Page } from './deviceApi';

export const alertApi = {
  list: (q: { level?: AlertLevel; device?: string; limit?: number } = {}) =>
    http.get<Page<AlertItem>>('/alerts', { query: q, validate: validators.pageAlerts }),
  acknowledge: (key: string) => http.post<void>(`/alerts/${encodeURIComponent(key)}/ack`),
  /** 触发: 后端可由设备超阈值自动 push, 这里暴露手动测试接口 */
  trigger: (payload: { device: string; level: AlertLevel; message: string }) =>
    http.post<void>('/alerts/trigger', payload),
};

// ============ 备件 ============

export interface SparePartQuery {
  device?: string;
  lowStock?: boolean;
  search?: string;
}

export const sparePartApi = {
  list: (q: SparePartQuery = {}) => http.get<Page<SparePart>>('/spare-parts', { query: q, validate: validators.pageSpareParts }),
  get: (key: string) => http.get<SparePart>(`/spare-parts/${encodeURIComponent(key)}`),
  /** 创建采购单 */
  createPurchaseOrder: (key: string, payload: { qty: number; supplier?: string }) =>
    http.post<SparePart>(`/spare-parts/${encodeURIComponent(key)}/purchase`, payload),
  /** 推进采购阶段 */
  advanceStage: (key: string, payload: { stage: string; note?: string }) =>
    http.post<SparePart>(`/spare-parts/${encodeURIComponent(key)}/purchase/advance`, payload),
};

// ============ 知识库 ============

export const kbApi = {
  listDocs: (q: { search?: string; status?: string } = {}) =>
    http.get<Page<KbDocument>>('/kb/documents', { query: q, validate: validators.pageKbDocs }),
  uploadDoc: (file: File, meta: { name?: string; type?: string }) => {
    const form = new FormData();
    form.append('file', file);
    if (meta.name) form.append('name', meta.name);
    if (meta.type) form.append('type', meta.type);
    return http.post<KbDocument>('/kb/documents', form, { timeoutMs: 120_000 });
  },
  deleteDoc: (key: string) => http.delete<void>(`/kb/documents/${encodeURIComponent(key)}`),

  listQA: (q: { search?: string; status?: string; category?: string } = {}) =>
    http.get<Page<QAEntry>>('/kb/qa', { query: q, validate: validators.pageQA }),
  addQA: (q: Omit<QAEntry, 'key'>) => http.post<QAEntry>('/kb/qa', q),
  approveQA: (key: string) => http.post<void>(`/kb/qa/${encodeURIComponent(key)}/approve`),
  rejectQA: (key: string, reason: string) =>
    http.post<void>(`/kb/qa/${encodeURIComponent(key)}/reject`, { reason }),
};
