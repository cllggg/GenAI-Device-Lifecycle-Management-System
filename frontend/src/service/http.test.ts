/**
 * http 客户端单元测试
 * 覆盖:
 *   - 成功 JSON 响应 (业务码 0)
 *   - 业务码 != 0 抛 BusinessError
 *   - HTTP 4xx/5xx 抛 HttpError
 *   - 401 触发 onUnauthorized
 *   - 超时
 *   - 网络错误
 *   - 鉴权 header 注入
 *   - query 序列化
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { http } from './http';
import { ApiError, BIZ_CODE, TimeoutError, AbortError } from './errors';
import { authStore } from './authStore';

const OK_ENV = <T>(data: T) => ({ code: 0, message: 'ok', data });

describe('http client', () => {
  beforeEach(() => {
    authStore.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('GET unwraps envelope and returns data', async () => {
    vi.stubGlobal('fetch', vi.fn(async () =>
      new Response(JSON.stringify(OK_ENV([{ id: '1' }])), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    ));
    const res = await http.get<{ id: string }[]>('/devices');
    expect(res).toEqual([{ id: '1' }]);
  });

  it('GET passes query and joins ?', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify(OK_ENV([])), {
        status: 200, headers: { 'content-type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch);
    await http.get('/devices', { query: { status: 'warning', workshop: 'A' } });
    const url = String((fetchMock.mock.calls[0] as any)?.[0] ?? '');
    expect(url).toContain('status=warning');
    expect(url).toContain('workshop=A');
  });

  it('throws business error when code != 0', async () => {
    vi.stubGlobal('fetch', vi.fn(async () =>
      new Response(JSON.stringify({ code: BIZ_CODE.VALIDATION, message: '参数错', data: null }), {
        status: 200, headers: { 'content-type': 'application/json' },
      }),
    ));
    await expect(http.get('/x')).rejects.toMatchObject({ kind: 'business', code: BIZ_CODE.VALIDATION });
  });

  it('throws HttpError on 500', async () => {
    vi.stubGlobal('fetch', vi.fn(async () =>
      new Response('boom', { status: 500, statusText: 'Server Error' }),
    ));
    await expect(http.get('/x')).rejects.toMatchObject({ kind: 'http', status: 500 });
  });

  it('throws AbortError when external signal aborted', async () => {
    const fetchMock = vi.fn((_url: any, init: any) => new Promise((_, reject) => {
      init.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    }));
    vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch);
    const ctrl = new AbortController();
    const p = http.get('/x', { signal: ctrl.signal, timeoutMs: 10_000 });
    // 等下一个 microtask 让 request 注册 listener
    await new Promise((r) => setTimeout(r, 5));
    ctrl.abort();
    await expect(p).rejects.toBeInstanceOf(AbortError);
  }, 2000);

  it('throws TimeoutError when fetch takes too long', async () => {
    vi.stubGlobal('fetch', vi.fn((_url: any, init: any) => new Promise((_, reject) => {
      init.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    })) as unknown as typeof fetch);
    await expect(http.get('/x', { timeoutMs: 50 })).rejects.toBeInstanceOf(TimeoutError);
  }, 2000);

  it('attaches Authorization header when logged in', async () => {
    authStore.write({
      accessToken: 'T', refreshToken: 'R', expiresAt: Date.now() + 600_000,
      user: { username: 'u', name: 'u', role: 'admin', loginTime: 0 },
    });
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify(OK_ENV(null)), { status: 200, headers: { 'content-type': 'application/json' } }),
    );
    vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch);
    await http.get('/me');
    const init = ((fetchMock.mock.calls[0] as any)?.[1] ?? {}) as RequestInit;
    const headers = (init.headers ?? {}) as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer T');
  });

  it('skips Authorization when noAuth=true', async () => {
    authStore.write({
      accessToken: 'T', refreshToken: 'R', expiresAt: Date.now() + 600_000,
      user: { username: 'u', name: 'u', role: 'admin', loginTime: 0 },
    });
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify(OK_ENV(null)), { status: 200, headers: { 'content-type': 'application/json' } }),
    );
    vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch);
    await http.post('/auth/login', { a: 1 }, { noAuth: true });
    const init = ((fetchMock.mock.calls[0] as any)?.[1] ?? {}) as RequestInit;
    const headers = (init.headers ?? {}) as Record<string, string>;
    expect(headers.Authorization).toBeUndefined();
  });

  it('calls onUnauthorized on 401', async () => {
    const onUnauth = vi.fn();
    const { interceptors } = await import('./http');
    interceptors.setOnUnauthorized(onUnauth);
    vi.stubGlobal('fetch', vi.fn(async () =>
      new Response(JSON.stringify({ code: 401, message: 'no' }), { status: 401, headers: { 'content-type': 'application/json' } }),
    ));
    await expect(http.get('/x')).rejects.toMatchObject({ status: 401 });
    expect(onUnauth).toHaveBeenCalled();
  });

  it('returns undefined for 204', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 204 })));
    const res = await http.delete('/x/1');
    expect(res).toBeUndefined();
  });

  it('handles non-json response gracefully', async () => {
    vi.stubGlobal('fetch', vi.fn(async () =>
      new Response('<html>oops</html>', { status: 500, statusText: 'oops' }),
    ));
    await expect(http.get('/x')).rejects.toBeInstanceOf(ApiError);
  });
});
