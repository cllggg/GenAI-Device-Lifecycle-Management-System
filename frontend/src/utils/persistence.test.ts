/**
 * Step 4.3 utils/persistence 单元测试
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { persistence } from './persistence';

describe('utils/persistence', () => {
  beforeEach(() => {
    persistence.sync.clear();
  });

  describe('sync (localStorage)', () => {
    it('set / get 往返', () => {
      persistence.sync.set('hello', { x: 1, y: 'foo' });
      expect(persistence.sync.get<{ x: number; y: string }>('hello')).toEqual({ x: 1, y: 'foo' });
    });

    it('get 不存在返回 null', () => {
      expect(persistence.sync.get('nope')).toBeNull();
    });

    it('坏 JSON 不抛错, 返回 null', () => {
      localStorage.setItem(persistence.prefix + 'broken', 'not-json{');
      expect(persistence.sync.get('broken')).toBeNull();
    });

    it('set 加项目前缀, listKeys 去掉前缀', () => {
      persistence.sync.set('a', 1);
      persistence.sync.set('b', 2);
      const keys = persistence.sync.listKeys();
      expect(keys.sort()).toEqual(['a', 'b']);
    });

    it('clear 只清项目前缀, 不动其他', () => {
      persistence.sync.set('mine', 1);
      localStorage.setItem('foreign-key', 'x');
      persistence.sync.clear();
      expect(persistence.sync.get('mine')).toBeNull();
      expect(localStorage.getItem('foreign-key')).toBe('x');
    });
  });

  describe('memory', () => {
    it('memory 独立于 sync', () => {
      persistence.sync.set('k', 'sync');
      persistence.memory.set('k', 'mem');
      expect(persistence.sync.get('k')).toBe('sync');
      expect(persistence.memory.get('k')).toBe('mem');
    });
  });
});
