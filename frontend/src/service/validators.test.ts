/**
 * validators 单元测试
 * 覆盖: 正常响应、字段缺失、类型错位、枚举错值、空 items、嵌套字段
 */
import { describe, it, expect } from 'vitest';
import { validators, parseOrThrow, PageDeviceSchema, DeviceSchema } from './validators';
import { ApiError } from './errors';

describe('parseOrThrow', () => {
  it('通过合法数据', () => {
    const data = { items: [{ id: 'd1' }], total: 1, page: 1, pageSize: 20 };
    const out = parseOrThrow(PageDeviceSchema, data, 'req-1');
    expect(out.items[0].id).toBe('d1');
  });

  it('缺字段时抛 ApiError(kind=parse)', () => {
    expect(() => parseOrThrow(PageDeviceSchema, { items: [] }, 'req-2')).toThrowError(ApiError);
    try {
      parseOrThrow(PageDeviceSchema, { items: [] }, 'req-2');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).kind).toBe('parse');
      expect((err as ApiError).code).toBe(422);
      expect((err as ApiError).requestId).toBe('req-2');
    }
  });

  it('枚举值非法 → 抛 parse 错', () => {
    const bad = { id: 'd1', status: 'flying' };
    expect(() => parseOrThrow(DeviceSchema, bad)).toThrowError(ApiError);
  });

  it('passthrough 允许额外字段', () => {
    const data = { id: 'd1', customField: 'ok' };
    expect(() => parseOrThrow(DeviceSchema, data)).not.toThrow();
  });
});

describe('validators.*', () => {
  it('pageDevices 接受完整分页', () => {
    const out = validators.pageDevices({ items: [{ id: 'a' }], total: 1, page: 1, pageSize: 10 });
    expect(out.total).toBe(1);
  });

  it('pageWorkOrders 接受完整分页', () => {
    const out = validators.pageWorkOrders({ items: [{ id: 'w1' }], total: 1, page: 1, pageSize: 20 });
    expect(out.items[0].id).toBe('w1');
  });

  it('pageAlerts 空 items 通过', () => {
    const out = validators.pageAlerts({ items: [], total: 0, page: 1, pageSize: 0 });
    expect(out.items).toEqual([]);
  });

  it('pageQA 接受常见字段', () => {
    const out = validators.pageQA({ items: [{ key: 'q1', question: 'q', answer: 'a' }], total: 1, page: 1, pageSize: 10 });
    expect(out.items[0].key).toBe('q1');
  });
});
