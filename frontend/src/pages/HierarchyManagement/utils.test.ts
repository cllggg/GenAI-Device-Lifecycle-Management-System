import { describe, it, expect } from 'vitest';
import type { AssetNode } from '../../types';
import { flatten, findPath, collectDeviceKeys, toTreeData } from './utils';

const makeNode = (overrides: Partial<AssetNode> & Pick<AssetNode, 'key' | 'title' | 'type'>): AssetNode => ({
  children: [],
  meta: {},
  ...overrides,
} as AssetNode);

describe('HierarchyManagement/utils', () => {
  describe('flatten', () => {
    it('空输入返回空数组', () => {
      expect(flatten(undefined)).toEqual([]);
      expect(flatten([])).toEqual([]);
    });

    it('拍平单层节点', () => {
      const a = makeNode({ key: 'a', title: 'A', type: 'workshop' });
      const b = makeNode({ key: 'b', title: 'B', type: 'workshop' });
      const result = flatten([a, b]);
      expect(result.map(n => n.key)).toEqual(['a', 'b']);
    });

    it('深度优先拍平多层级', () => {
      const root = makeNode({ key: 'r', title: 'R', type: 'workshop' });
      const child1 = makeNode({ key: 'c1', title: 'C1', type: 'line' });
      const child2 = makeNode({ key: 'c2', title: 'C2', type: 'line' });
      const grand = makeNode({ key: 'g', title: 'G', type: 'device' });
      root.children = [child1, child2];
      child1.children = [grand];

      const result = flatten([root]);
      expect(result.map(n => n.key)).toEqual(['r', 'c1', 'g', 'c2']);
    });
  });

  describe('findPath', () => {
    it('找不到节点返回 null', () => {
      const root = makeNode({ key: 'r', title: 'R', type: 'workshop' });
      expect(findPath([root], 'missing')).toBeNull();
    });

    it('单层节点直接返回', () => {
      const root = makeNode({ key: 'r', title: 'R', type: 'workshop' });
      const result = findPath([root], 'r');
      expect(result).toEqual([root]);
    });

    it('返回从根到目标节点的完整路径', () => {
      const root = makeNode({ key: 'r', title: 'R', type: 'workshop' });
      const line = makeNode({ key: 'l', title: 'L', type: 'line' });
      const cat = makeNode({ key: 'c', title: 'C', type: 'category' });
      const dev = makeNode({ key: 'd', title: 'D', type: 'device' });
      root.children = [line];
      line.children = [cat];
      cat.children = [dev];

      const path = findPath([root], 'd');
      expect(path?.map(n => n.key)).toEqual(['r', 'l', 'c', 'd']);
    });
  });

  describe('collectDeviceKeys', () => {
    it('空树返回空 Set', () => {
      expect(collectDeviceKeys(undefined).size).toBe(0);
      expect(collectDeviceKeys([]).size).toBe(0);
    });

    it('只收集 type=device 的节点', () => {
      const root = makeNode({ key: 'r', title: 'R', type: 'workshop' });
      const line = makeNode({ key: 'l', title: 'L', type: 'line' });
      const d1 = makeNode({ key: 'd1', title: 'D1', type: 'device' });
      const d2 = makeNode({ key: 'd2', title: 'D2', type: 'device' });
      root.children = [line];
      line.children = [d1, d2];

      const keys = collectDeviceKeys([root]);
      expect([...keys].sort()).toEqual(['d1', 'd2']);
    });
  });

  describe('toTreeData', () => {
    it('转换单层节点并保留 meta', () => {
      const node = makeNode({ key: 'k', title: 'T', type: 'workshop' });
      const result = toTreeData([node], []);
      expect(result).toHaveLength(1);
      expect(result[0].key).toBe('k');
      expect(result[0].title).toBe('T');
      expect(result[0].meta).toBe(node);
      expect((result[0] as { expanded?: boolean }).expanded).toBe(false);
    });

    it('expanded 反映 expandedKeys 状态', () => {
      const node = makeNode({ key: 'k', title: 'T', type: 'workshop' });
      const result = toTreeData([node], ['k']);
      expect((result[0] as { expanded?: boolean }).expanded).toBe(true);
    });

    it('递归构建 children', () => {
      const parent = makeNode({ key: 'p', title: 'P', type: 'workshop' });
      const child = makeNode({ key: 'c', title: 'C', type: 'line' });
      parent.children = [child];
      const result = toTreeData([parent], []);
      expect(result[0].children).toHaveLength(1);
      expect(result[0].children![0].key).toBe('c');
    });
  });
});
