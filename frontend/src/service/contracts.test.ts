/**
 * API 契约测试 (轻量级, 不引入 MSW)
 * 验证前端 service 模块与 docs/openapi.yaml 约定的接口形态一致:
 *   - 路径 + method
 *   - 响应 envelope { code, message, data }
 *   - 业务码语义
 *
 * 后端实现必须满足本测试, 任何对约定接口的修改需先更新 openapi.yaml
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { deviceApi } from './deviceApi';
import { workOrderApi } from './workOrderApi';
import { authApi } from './authApi';
import { alertApi, sparePartApi, kbApi } from './resourceApi';
import { ApiError, BIZ_CODE } from './errors';
import { authStore } from './authStore';

function envOK<T>(data: T) {
  return { code: BIZ_CODE.SUCCESS, message: 'ok', data };
}

function okResponse(body: any, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('API contracts', () => {
  let fetchMock: Mock;
  beforeEach(() => {
    authStore.clear();
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  // ===== auth =====
  it('POST /auth/login → unwraps envelope', async () => {
    fetchMock.mockResolvedValueOnce(okResponse(envOK({
      accessToken: 'a', refreshToken: 'r', expiresIn: 3600,
      user: { username: 'u', name: 'u', role: 'admin', loginTime: 0 },
    })));
    const res = await authApi.login({ username: 'u', password: 'p' });
    expect(res.accessToken).toBe('a');
    // 验证 URL
    const url = String((fetchMock.mock.calls[0] as any)[0]);
    expect(url).toMatch(/\/auth\/login$/);
    // 验证 method
    const init = (fetchMock.mock.calls[0] as any)[1] as RequestInit;
    expect(init.method).toBe('POST');
  });

  // ===== devices =====
  it('GET /devices → page shape', async () => {
    fetchMock.mockResolvedValueOnce(okResponse(envOK({
      items: [{ id: 'd1', name: 'D1', workshop: 'A', line: 'L1', status: 'running', healthScore: 90 }],
      total: 1, page: 1, pageSize: 20,
    })));
    const page = await deviceApi.list({ workshop: 'A' });
    expect(page.items[0].id).toBe('d1');
    expect(page.total).toBe(1);
    const url = String((fetchMock.mock.calls[0] as any)[0]);
    expect(url).toMatch(/\/devices\?/);
    expect(url).toContain('workshop=A');
  });

  it('GET /devices/{id} encodes path', async () => {
    fetchMock.mockResolvedValueOnce(okResponse(envOK({ id: 'a/b', name: 'X' })));
    await deviceApi.get('a/b');
    const url = String((fetchMock.mock.calls[0] as any)[0]);
    expect(url).toMatch(/\/devices\/a%2Fb$/);
  });

  it('POST /devices sends body', async () => {
    fetchMock.mockResolvedValueOnce(okResponse(envOK({ id: 'new', name: 'N' })));
    await deviceApi.create({ name: 'N', workshop: 'A', line: 'L1', status: 'running', healthScore: 100 } as any);
    const init = (fetchMock.mock.calls[0] as any)[1] as RequestInit;
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body)).name).toBe('N');
  });

  it('business error throws ApiError with code', async () => {
    fetchMock.mockResolvedValueOnce(okResponse({
      code: BIZ_CODE.VALIDATION, message: '参数错', data: null,
    }));
    await expect(deviceApi.list({})).rejects.toThrowError(ApiError);
  });

  // ===== work-orders =====
  it('POST /work-orders creates order', async () => {
    fetchMock.mockResolvedValueOnce(okResponse(envOK({
      id: 'wo1', device: 'd1', type: 'repair', priority: 'high',
      status: 'pending', description: 'x', createdTime: Date.now(),
    })));
    const wo = await workOrderApi.create({
      device: 'd1', type: 'repair', priority: 'high', description: 'x', creator: 'admin',
    });
    expect(wo.id).toBe('wo1');
    const init = (fetchMock.mock.calls[0] as any)[1] as RequestInit;
    expect(init.method).toBe('POST');
  });

  it('POST /work-orders/{id}/assign', async () => {
    fetchMock.mockResolvedValueOnce(okResponse(envOK({ id: 'wo1' })));
    await workOrderApi.assign('wo1', 'engineer1');
    const url = String((fetchMock.mock.calls[0] as any)[0]);
    expect(url).toMatch(/\/work-orders\/wo1\/assign$/);
  });

  it('POST /work-orders/{id}/submit-verify sends body', async () => {
    fetchMock.mockResolvedValueOnce(okResponse(envOK({ id: 'wo1' })));
    await workOrderApi.submitVerify('wo1', { resolution: 'fixed', partsUsed: [{ partName: 'p1', qty: 2 }], costActual: 100 });
    const init = (fetchMock.mock.calls[0] as any)[1] as RequestInit;
    const body = JSON.parse(String(init.body));
    expect(body.resolution).toBe('fixed');
    expect(body.partsUsed[0].partName).toBe('p1');
  });

  // ===== alerts =====
  it('POST /alerts/{key}/ack returns 204', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await alertApi.acknowledge('alert-1');
    const url = String((fetchMock.mock.calls[0] as any)[0]);
    expect(url).toMatch(/\/alerts\/alert-1\/ack$/);
  });

  // ===== spare parts =====
  it('POST /spare-parts/{key}/purchase', async () => {
    fetchMock.mockResolvedValueOnce(okResponse(envOK({ key: 'p1' })));
    await sparePartApi.createPurchaseOrder('p1', { qty: 5, supplier: 'Acme' });
    const init = (fetchMock.mock.calls[0] as any)[1] as RequestInit;
    const body = JSON.parse(String(init.body));
    expect(body.qty).toBe(5);
    expect(body.supplier).toBe('Acme');
  });

  // ===== kb =====
  it('GET /kb/documents', async () => {
    fetchMock.mockResolvedValueOnce(okResponse(envOK({ items: [], total: 0, page: 1, pageSize: 20 })));
    await kbApi.listDocs({ search: 'foo' });
    const url = String((fetchMock.mock.calls[0] as any)[0]);
    expect(url).toMatch(/\/kb\/documents\?.*search=foo/);
  });

  it('POST /kb/qa sends body', async () => {
    fetchMock.mockResolvedValueOnce(okResponse(envOK({ key: 'qa1' })));
    await kbApi.addQA({
      question: 'Q', answer: 'A', category: 'general', tags: [], status: 'draft', submitter: 'u', createdAt: 0,
    } as any);
    const init = (fetchMock.mock.calls[0] as any)[1] as RequestInit;
    const body = JSON.parse(String(init.body));
    expect(body.question).toBe('Q');
  });

  it('multipart upload sends FormData', async () => {
    fetchMock.mockResolvedValueOnce(okResponse(envOK({ key: 'doc1' })));
    const file = new File(['hello'], 'test.txt', { type: 'text/plain' });
    await kbApi.uploadDoc(file, { name: 'test' });
    const init = (fetchMock.mock.calls[0] as any)[1] as RequestInit;
    expect(init.body).toBeInstanceOf(FormData);
  });

  // ===== auth header (cross-cutting) =====
  it('attaches Bearer when token present', async () => {
    authStore.write({
      accessToken: 'tok', refreshToken: 'r', expiresAt: Date.now() + 600_000,
      user: { username: 'u', name: 'u', role: 'admin', loginTime: 0 },
    });
    fetchMock.mockResolvedValueOnce(okResponse(envOK({ items: [], total: 0, page: 1, pageSize: 20 })));
    await deviceApi.list({});
    const init = (fetchMock.mock.calls[0] as any)[1] as RequestInit;
    const headers = (init.headers || {}) as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer tok');
  });

  it('skips auth header on noAuth endpoints', async () => {
    fetchMock.mockResolvedValueOnce(okResponse(envOK({
      accessToken: 'a', refreshToken: 'r', expiresIn: 3600,
      user: { username: 'u', name: 'u', role: 'admin', loginTime: 0 },
    })));
    await authApi.login({ username: 'u', password: 'p' });
    const init = (fetchMock.mock.calls[0] as any)[1] as RequestInit;
    const headers = (init.headers || {}) as Record<string, string>;
    expect(headers.Authorization).toBeUndefined();
  });

  // ===== 401 auto refresh + retry =====
  it('401 → refresh + retry succeeds', async () => {
    authStore.write({
      accessToken: 'old', refreshToken: 'r', expiresAt: Date.now() + 600_000,
      user: { username: 'u', name: 'u', role: 'admin', loginTime: 0 },
    });
    // 第一次 GET 返回 401
    fetchMock.mockResolvedValueOnce(okResponse({ code: 401, message: 'expired' }, 401));
    // refresh 返回新 token
    fetchMock.mockResolvedValueOnce(okResponse(envOK({ accessToken: 'new', refreshToken: 'r', expiresIn: 3600 })));
    // 重试返回成功 (符合 Page<T> schema)
    fetchMock.mockResolvedValueOnce(okResponse(envOK({ items: [], total: 0, page: 1, pageSize: 20 })));

    await deviceApi.list({});
    expect(fetchMock).toHaveBeenCalledTimes(3);
    // 第二次 (refresh) URL 应为 /auth/refresh
    const refreshUrl = String((fetchMock.mock.calls[1] as any)[0]);
    expect(refreshUrl).toMatch(/\/auth\/refresh$/);
    // 第三次 (重试) 携带新 token
    const retryInit = (fetchMock.mock.calls[2] as any)[1] as RequestInit;
    const retryHeaders = (retryInit.headers || {}) as Record<string, string>;
    expect(retryHeaders.Authorization).toBe('Bearer new');
  });
});

// vitest 类型补充
type Mock = ReturnType<typeof vi.fn>;
