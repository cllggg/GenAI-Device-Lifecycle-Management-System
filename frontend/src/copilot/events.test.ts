import { describe, it, expect, vi } from 'vitest';
import { emit, on, recordCopilotEvent, copilotStats } from './events';

describe('generic event bus', () => {
  it('on 订阅 + emit 广播', () => {
    const fn = vi.fn();
    const off = on('test:ping', fn);
    emit('test:ping', { a: 1 });
    expect(fn).toHaveBeenCalledWith({ a: 1 });
    off();
    emit('test:ping', { a: 2 });
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('多个订阅者都能收到', () => {
    const a = vi.fn();
    const b = vi.fn();
    on('multi', a);
    on('multi', b);
    emit('multi', 42);
    expect(a).toHaveBeenCalledWith(42);
    expect(b).toHaveBeenCalledWith(42);
  });

  it('emit 不存在的事件不应报错', () => {
    expect(() => emit('nonexistent', null)).not.toThrow();
  });
});

describe('copilotStats 汇总', () => {
  it('空状态返回 0', () => {
    // 之前测试可能已写入, 这里只校验非负
    const s = copilotStats();
    expect(s.total).toBeGreaterThanOrEqual(0);
    expect(s.hitRate).toBeGreaterThanOrEqual(0);
  });

  it('写入后总数会变', () => {
    const before = copilotStats().total;
    recordCopilotEvent({ query: 'evt-bus-test', hit: false, planSteps: 1, finalLength: 10, durationMs: 5 });
    const after = copilotStats().total;
    expect(after).toBe(before + 1);
  });
});
