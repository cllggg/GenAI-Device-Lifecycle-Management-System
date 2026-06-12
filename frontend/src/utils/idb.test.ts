/**
 * P10-1: utils/idb 单元测试
 *  - 用 fake-indexeddb 提供 IndexedDB
 *  - 验证 set/get/remove/clear/setMany
 */
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { idbGet, idbSet, idbRemove, idbClear, idbSetMany } from './idb';

describe('utils/idb', () => {
  beforeEach(async () => {
    // 重置数据库 - 先清空 store
    await idbClear();
  });

  it('set 后 get 能读回', async () => {
    await idbSet('key1', { name: 'Alice', age: 30 });
    const value = await idbGet<{ name: string; age: number }>('key1');
    expect(value).toEqual({ name: 'Alice', age: 30 });
  });

  it('不存在的 key 返回 null', async () => {
    const value = await idbGet('nonexistent');
    expect(value).toBeNull();
  });

  it('remove 后 get 应为 null', async () => {
    await idbSet('k', 'v');
    await idbRemove('k');
    expect(await idbGet('k')).toBeNull();
  });

  it('setMany 应一次性写入多条', async () => {
    await idbSetMany([
      ['a', 1],
      ['b', 2],
      ['c', 3],
    ]);
    expect(await idbGet('a')).toBe(1);
    expect(await idbGet('b')).toBe(2);
    expect(await idbGet('c')).toBe(3);
  });

  it('覆盖写入: 第二次 set 相同 key 应覆盖', async () => {
    await idbSet('k', 'v1');
    await idbSet('k', 'v2');
    expect(await idbGet('k')).toBe('v2');
  });

  it('clear 后所有 key 都为 null', async () => {
    await idbSet('a', 1);
    await idbSet('b', 2);
    await idbClear();
    expect(await idbGet('a')).toBeNull();
    expect(await idbGet('b')).toBeNull();
  });

  it('支持存储复杂对象 (数组/嵌套)', async () => {
    const data = { list: [1, 2, 3], nested: { a: { b: 'c' } } };
    await idbSet('complex', data);
    const out = await idbGet<typeof data>('complex');
    expect(out).toEqual(data);
  });
});
