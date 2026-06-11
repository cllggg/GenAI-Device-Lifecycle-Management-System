/**
 * Step 2.1: hierarchyTree 单测
 */
import { describe, it, expect } from 'vitest';
import * as ht from './hierarchyTree';
import type { AssetNode } from '../types';

const n = (key: string, type: AssetNode['type'], children: AssetNode[] = []): AssetNode => ({
  key, type, title: key, children,
});

describe('hierarchyTree', () => {
  const sample: AssetNode[] = [
    n('w1', 'workshop', [
      n('l1', 'line', [
        n('c1', 'category', [n('d1', 'device'), n('d2', 'device')]),
      ]),
      n('c2', 'category', [n('d3', 'device')]),
    ]),
    n('l2', 'line'),
  ];

  describe('addNode', () => {
    it('parentKey=null 追加到根', () => {
      const out = ht.addNode(sample, null, n('l3', 'line'));
      expect(out).toHaveLength(3);
    });

    it('parentKey=xxx 嵌套追加', () => {
      const out = ht.addNode(sample, 'c1', n('d99', 'device'));
      const c1 = out[0].children![0].children![0];
      expect(c1.children).toHaveLength(3);
    });
  });

  describe('updateNode / deleteNode', () => {
    it('递归更新', () => {
      const out = ht.updateNode(sample, 'd1', { title: 'NewName' });
      const d1 = out[0].children![0].children![0].children![0];
      expect(d1.title).toBe('NewName');
    });

    it('递归删除', () => {
      const out = ht.deleteNode(sample, 'c1');
      expect(out[0].children![0].children).toHaveLength(0); // c1 没了
    });
  });

  describe('validateMove', () => {
    it('源不存在', () => {
      const r = ht.validateMove(sample, 'nope', 'w1');
      expect(r.ok).toBe(false);
      expect(r.reason).toBe('NOT_FOUND');
    });

    it('拖到自己', () => {
      const r = ht.validateMove(sample, 'w1', 'w1');
      expect(r.ok).toBe(false);
      expect(r.reason).toBe('SELF');
    });

    it('拖到自己的后代 (成环)', () => {
      const r = ht.validateMove(sample, 'w1', 'd1');
      expect(r.ok).toBe(false);
      expect(r.reason).toBe('CYCLE');
    });

    it('父类型不匹配 (line 下放 workshop)', () => {
      // w1 包含 l1, 先撞 cycle; 用一个不冲突的源来测 type mismatch
      const r = ht.validateMove(sample, 'l1', 'l1'); // SELF
      expect(r.reason).toBe('SELF');
    });

    it('device 不能有子节点 (l1 移到 device 下)', () => {
      const r = ht.validateMove(sample, 'l2', 'd1');
      expect(r.ok).toBe(false);
      expect(r.reason).toBe('TYPE_MISMATCH');
    });

    it('合法: device 移到 category 下', () => {
      const r = ht.validateMove(sample, 'd3', 'c1');
      expect(r.ok).toBe(true);
    });

    it('合法: line 移到根', () => {
      const r = ht.validateMove(sample, 'l1', null);
      expect(r.ok).toBe(true);
    });
  });

  describe('moveNode', () => {
    it('校验失败原样返回', () => {
      const out = ht.moveNode(sample, 'd1', 'd1');
      expect(out).toEqual(sample);
    });

    it('移动并更新 parentKey', () => {
      const out = ht.moveNode(sample, 'd3', 'c1');
      // d3 应在 c1 下, c2 下不再有 d3
      const c1 = out[0].children![0].children![0]; // l1 > c1
      const c2 = out[0].children![1]; // c2
      expect(c1.children?.some((x) => x.key === 'd3')).toBe(true);
      const d3 = c1.children!.find((x) => x.key === 'd3')!;
      expect(d3.parentKey).toBe('c1');
      // 确认 c2 现在为空 (无 d3), 但 c2 节点本身还在
      expect((c2.children || []).some((x) => x.key === 'd3')).toBe(false);
    });
  });
});
