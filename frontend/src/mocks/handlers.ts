/**
 * MSW Handlers: 后端接口的"前端实现"
 *
 * 行为约定:
 *   - 全部响应统一用 ApiEnvelope: { code, message, data }
 *   - 数据源默认复用 ./index.ts 的 SEED_*, 让 mock 与原 store 数据同源
 *   - 仅在 VITE_USE_MOCK !== 'false' 时启动, 真实环境可无缝切换
 *
 * 写新接口时:
 *   1. 同步在 service/*Api.ts 加方法
 *   2. 在此文件加一个 handler, 路径完全一致
 *   3. 跑一遍 vitest 验证
 */
import { http, HttpResponse, delay } from 'msw';
import {
  SEED_DEVICES, SEED_WORK_ORDERS, SEED_PARTS, SEED_DOCUMENTS, SEED_QA,
  SEED_ALERTS,
} from './index';
import { mockLoginResponse, mockLoginValidate } from '../service/authMock';
import { BIZ_CODE } from '../service/errors';
import type {
  Device, WorkOrder, SparePart, QAEntry, AlertItem,
  AlertLevel, UserRole,
} from '../types';

const API = '*/api/v1';

/** 模拟网络延迟, 方便观察 loading 状态 (默认 0, 测试时可在 setup 里覆盖) */
const LATENCY_MS = Number((import.meta as ImportMeta & { env?: Record<string, string> }).env?.VITE_MOCK_LATENCY_MS ?? 0);

/** 内存中的"可写"mock 数据 (避免直接 mutate SEED_*, 影响原始测试快照) */
const state = {
  devices: SEED_DEVICES.map((d) => ({ ...d })),
  workOrders: SEED_WORK_ORDERS.map((w) => ({ ...w })),
  parts: SEED_PARTS.map((p) => ({ ...p })),
  documents: SEED_DOCUMENTS.map((d) => ({ ...d })),
  qa: SEED_QA.map((q) => ({ ...q })),
  alerts: SEED_ALERTS.map((a) => ({ ...a })),
};

function ok<T>(data: T, init?: ResponseInit) {
  return HttpResponse.json({ code: BIZ_CODE.SUCCESS, message: 'ok', data }, { status: 200, ...init });
}
function err(code: number, message: string, status = 200) {
  return HttpResponse.json({ code, message, data: null }, { status });
}

function paged<T>(items: T[], page = 1, pageSize = 20) {
  const start = (page - 1) * pageSize;
  return { items: items.slice(start, start + pageSize), total: items.length, page, pageSize };
}

function matchQuery(url: URL, key: string): string | undefined {
  const v = url.searchParams.get(key);
  return v === null ? undefined : v;
}

function matchNum(url: URL, key: string): number | undefined {
  const v = url.searchParams.get(key);
  if (v === null) return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

export const handlers = [
  // ===== 鉴权 =====
  http.post(`${API}/auth/login`, async ({ request }) => {
    await delay(LATENCY_MS);
    const body = (await request.json()) as { username: string; password: string };
    if (!mockLoginValidate(body)) return err(BIZ_CODE.UNAUTHORIZED, '账号或密码错误');
    return ok(mockLoginResponse(body));
  }),

  http.post(`${API}/auth/logout`, async () => {
    await delay(LATENCY_MS);
    return ok(null);
  }),

  http.get(`${API}/auth/me`, async () => {
    await delay(LATENCY_MS);
    return ok({ id: 'u-1', username: 'demo', name: '演示账号', role: 'operator' as UserRole, permissions: ['*'] });
  }),

  // ===== 设备 =====
  http.get(`${API}/devices`, async ({ request }) => {
    await delay(LATENCY_MS);
    const url = new URL(request.url);
    const workshop = matchQuery(url, 'workshop');
    const line = matchQuery(url, 'line');
    const status = matchQuery(url, 'status');
    const minScore = matchNum(url, 'minScore');
    const maxScore = matchNum(url, 'maxScore');
    const search = matchQuery(url, 'search');
    const page = matchNum(url, 'page') ?? 1;
    const pageSize = matchNum(url, 'pageSize') ?? 20;
    const items = state.devices.filter((d: Device) =>
      (!workshop || d.workshop === workshop)
      && (!line || d.line === line)
      && (!status || d.status === status)
      && (minScore === undefined || d.healthScore >= minScore)
      && (maxScore === undefined || d.healthScore <= maxScore)
      && (!search || d.name.toLowerCase().includes(search.toLowerCase()) || d.id.toLowerCase().includes(search.toLowerCase())),
    );
    return ok(paged(items, page, pageSize));
  }),

  http.get(`${API}/devices/all`, async () => {
    await delay(LATENCY_MS);
    return ok(state.devices);
  }),

  http.get(`${API}/devices/:id`, async ({ params }) => {
    await delay(LATENCY_MS);
    const d = state.devices.find((x: Device) => x.id === params.id);
    if (!d) return err(BIZ_CODE.NOT_FOUND, '设备不存在');
    return ok(d);
  }),

  http.post(`${API}/devices`, async ({ request }) => {
    await delay(LATENCY_MS);
    const body = (await request.json()) as Device;
    const newDevice: Device = { ...body, id: body.id || `D-${Date.now()}` };
    state.devices.push(newDevice);
    return ok(newDevice);
  }),

  http.patch(`${API}/devices/:id`, async ({ params, request }) => {
    await delay(LATENCY_MS);
    const patch = (await request.json()) as Partial<Device>;
    const idx = state.devices.findIndex((x: Device) => x.id === params.id);
    if (idx < 0) return err(BIZ_CODE.NOT_FOUND, '设备不存在');
    state.devices[idx] = { ...state.devices[idx], ...patch };
    return ok(state.devices[idx]);
  }),

  http.delete(`${API}/devices/:id`, async ({ params }) => {
    await delay(LATENCY_MS);
    const idx = state.devices.findIndex((x: Device) => x.id === params.id);
    if (idx < 0) return err(BIZ_CODE.NOT_FOUND, '设备不存在');
    state.devices.splice(idx, 1);
    return ok(null);
  }),

  // ===== 工单 =====
  http.get(`${API}/work-orders`, async ({ request }) => {
    await delay(LATENCY_MS);
    const url = new URL(request.url);
    const status = matchQuery(url, 'status');
    const priority = matchQuery(url, 'priority');
    const assignee = matchQuery(url, 'assignee');
    const page = matchNum(url, 'page') ?? 1;
    const pageSize = matchNum(url, 'pageSize') ?? 20;
    const items = state.workOrders.filter((w: WorkOrder) =>
      (!status || w.status === status)
      && (!priority || w.priority === priority)
      && (!assignee || w.assignee === assignee),
    );
    return ok(paged(items, page, pageSize));
  }),

  http.get(`${API}/work-orders/:id`, async ({ params }) => {
    await delay(LATENCY_MS);
    const w = state.workOrders.find((x: WorkOrder) => x.id === params.id);
    if (!w) return err(BIZ_CODE.NOT_FOUND, '工单不存在');
    return ok(w);
  }),

  http.post(`${API}/work-orders`, async ({ request }) => {
    await delay(LATENCY_MS);
    const body = (await request.json()) as WorkOrder;
    const newWO: WorkOrder = {
      ...body,
      id: body.id || `WO-${Date.now()}`,
      createdTime: new Date().toISOString(),
    } as WorkOrder;
    state.workOrders.push(newWO);
    return ok(newWO);
  }),

  http.patch(`${API}/work-orders/:id`, async ({ params, request }) => {
    await delay(LATENCY_MS);
    const patch = (await request.json()) as Partial<WorkOrder>;
    const idx = state.workOrders.findIndex((x: WorkOrder) => x.id === params.id);
    if (idx < 0) return err(BIZ_CODE.NOT_FOUND, '工单不存在');
    state.workOrders[idx] = { ...state.workOrders[idx], ...patch };
    return ok(state.workOrders[idx]);
  }),

  // ===== 告警 =====
  http.get(`${API}/alerts`, async ({ request }) => {
    await delay(LATENCY_MS);
    const url = new URL(request.url);
    const level = matchQuery(url, 'level') as AlertLevel | undefined;
    const device = matchQuery(url, 'device');
    const limit = matchNum(url, 'limit');
    let items = state.alerts.filter((a: AlertItem) =>
      (!level || a.level === level) && (!device || a.device === device),
    );
    if (limit) items = items.slice(0, limit);
    return ok({ items, total: items.length, page: 1, pageSize: items.length });
  }),

  http.post(`${API}/alerts/:key/ack`, async () => {
    await delay(LATENCY_MS);
    return ok(null);
  }),

  // ===== 备件 =====
  http.get(`${API}/spare-parts`, async ({ request }) => {
    await delay(LATENCY_MS);
    const url = new URL(request.url);
    const lowStock = matchQuery(url, 'lowStock') === 'true';
    let items = state.parts;
    if (lowStock) items = items.filter((p: SparePart) => p.stock <= 2);
    return ok(paged(items));
  }),

  // ===== 知识库 =====
  http.get(`${API}/kb/documents`, async () => {
    await delay(LATENCY_MS);
    return ok(paged(state.documents));
  }),

  http.get(`${API}/kb/qa`, async () => {
    await delay(LATENCY_MS);
    return ok(paged(state.qa));
  }),

  http.post(`${API}/kb/qa`, async ({ request }) => {
    await delay(LATENCY_MS);
    const body = (await request.json()) as QAEntry;
    const newQA: QAEntry = { ...body, key: `qa-${Date.now()}` };
    state.qa.push(newQA);
    return ok(newQA);
  }),

  // ===== Copilot (兜底) =====
  http.post(`${API}/copilot/chat`, async () => {
    await delay(LATENCY_MS);
    return ok({ reply: '[mock] 后端尚未就绪, 请稍后重试', sources: [] });
  }),
];
