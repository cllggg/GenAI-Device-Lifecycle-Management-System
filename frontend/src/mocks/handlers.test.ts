/**
 * MSW 集成测试: 验证 handlers 与 service 层契约一致
 * 这里只覆盖核心 list / 错误码, 详细契约见 service/contracts.test.ts
 */
import { describe, it, expect } from 'vitest';
import { deviceApi, workOrderApi, alertApi, sparePartApi, kbApi, authApi } from '../service';

describe('MSW handlers (integration)', () => {
  it('deviceApi.list 返回分页结构', async () => {
    const page = await deviceApi.list({ page: 1, pageSize: 5 });
    expect(page.page).toBe(1);
    expect(page.pageSize).toBe(5);
    expect(Array.isArray(page.items)).toBe(true);
    expect(page.items[0]).toHaveProperty('id');
  });

  it('workOrderApi.list 默认 20 条', async () => {
    const page = await workOrderApi.list({});
    expect(page.pageSize).toBe(20);
  });

  it('alertApi.list + ack', async () => {
    const list = await alertApi.list({ limit: 5 });
    expect(list.items.length).toBeGreaterThan(0);
    if (list.items[0]) await alertApi.acknowledge(list.items[0].key);
  });

  it('sparePartApi.list 支持 lowStock 过滤', async () => {
    const page = await sparePartApi.list({ lowStock: true });
    expect(Array.isArray(page.items)).toBe(true);
  });

  it('kbApi.listQA 返回分页', async () => {
    const page = await kbApi.listQA({});
    expect(page.items.length).toBeGreaterThan(0);
  });

  it('authApi.login 走 mock validator', async () => {
    const res = await authApi.login({ username: 'admin', password: 'admin123' });
    expect(res.accessToken).toBeTruthy();
    expect(res.user.username).toBe('admin');
  });

  it('deviceApi.get 找不到时抛业务码 404', async () => {
    await expect(deviceApi.get('DOES-NOT-EXIST')).rejects.toMatchObject({ code: 404 });
  });
});
