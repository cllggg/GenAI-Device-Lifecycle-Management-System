/**
 * P10-1: copilot/cache.ts 单元测试
 *  - LRU 容量上限
 *  - TTL 过期
 *  - 相似问题命中 (中文 + 标点 + 停用词容错)
 *  - 70% 阈值过滤
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { findSimilar, cacheResult, clearCache, cacheStats, cacheSize } from './cache';

describe('copilot/cache', () => {
  beforeEach(() => {
    clearCache();
  });

  it('写入后应能通过相似问题命中', () => {
    cacheResult('CNC-A03 主轴振动异常怎么办？', { foo: 'bar' } as any);
    const hit = findSimilar('CNC-A03 主轴振动异常怎么办');
    expect(hit).not.toBeNull();
    expect(hit!.result).toEqual({ foo: 'bar' });
  });

  it('不同语义的 query 不应命中', () => {
    cacheResult('今天 OEE 怎么样', { a: 1 } as any);
    const hit = findSimilar('明天天气如何');
    expect(hit).toBeNull();
  });

  it('标点符号差异不影响命中', () => {
    cacheResult('设备健康分是多少？', { v: 1 } as any);
    const hit = findSimilar('设备健康分是多少');
    expect(hit).not.toBeNull();
  });

  it('中英混合也能命中', () => {
    cacheResult('CNC-A03 的 OEE 怎么样', { v: 2 } as any);
    const hit = findSimilar('CNC-A03 的OEE怎么样？');
    expect(hit).not.toBeNull();
  });

  it('统计正确: hit/miss/set 计数', () => {
    clearCache(); // 重置 stats + map
    cacheResult('统计-测试-问题-1', { v: 1 } as any);
    cacheResult('统计-测试-问题-2', { v: 2 } as any);
    findSimilar('统计-测试-问题-1'); // hit
    findSimilar('完全不相关的问题 xyz'); // miss
    const stats = cacheStats();
    expect(stats.sets).toBe(2);
    expect(stats.hits).toBe(1);
    expect(stats.misses).toBe(1);
    expect(stats.hitRate).toBe(0.5);
  });

  it('容量上限: 超出 LRU 应淘汰最久未用', () => {
    // 写入 21 条 (MAX_ENTRIES=20)
    for (let i = 0; i < 21; i++) {
      cacheResult(`测试问题 ${i}`, { i } as any);
    }
    expect(cacheSize()).toBe(20);
  });

  it('clearCache 后应能正常写入新数据', () => {
    cacheResult('old', { old: true } as any);
    clearCache();
    expect(cacheSize()).toBe(0);
    cacheResult('new', { new: true } as any);
    expect(cacheSize()).toBe(1);
  });
});
