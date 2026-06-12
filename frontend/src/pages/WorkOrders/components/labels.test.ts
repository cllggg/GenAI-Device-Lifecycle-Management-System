import { describe, it, expect } from 'vitest';
import {
  TYPE_LABELS, PRIORITY_LABELS, PRIORITY_COLORS,
  STATUS_LABELS, STATUS_COLORS,
} from './labels';
import type {
  WorkOrderType, WorkOrderPriority, WorkOrderStatus,
} from '../../../types';

describe('WorkOrders/components/labels', () => {
  describe('TYPE_LABELS', () => {
    it('所有 WorkOrderType 都有中文标签', () => {
      const types: WorkOrderType[] = ['repair', 'maintenance', 'inspection'];
      types.forEach(t => {
        expect(TYPE_LABELS[t]).toBeTruthy();
        expect(TYPE_LABELS[t].length).toBeGreaterThan(0);
      });
    });

    it('与类型一一对应 (无缺失无多余)', () => {
      const expected: WorkOrderType[] = ['repair', 'maintenance', 'inspection'];
      expect(Object.keys(TYPE_LABELS).sort()).toEqual([...expected].sort());
    });

    it('包含预期的具体取值', () => {
      expect(TYPE_LABELS.repair).toBe('维修');
      expect(TYPE_LABELS.maintenance).toBe('保养');
      expect(TYPE_LABELS.inspection).toBe('巡检');
    });
  });

  describe('PRIORITY_LABELS', () => {
    it('覆盖高/中/低三档', () => {
      const keys: WorkOrderPriority[] = ['high', 'medium', 'low'];
      expect(Object.keys(PRIORITY_LABELS).sort()).toEqual([...keys].sort());
      expect(PRIORITY_LABELS.high).toBe('紧急');
      expect(PRIORITY_LABELS.medium).toBe('普通');
      expect(PRIORITY_LABELS.low).toBe('低');
    });
  });

  describe('PRIORITY_COLORS', () => {
    it('与 PRIORITY_LABELS key 完全一致', () => {
      expect(Object.keys(PRIORITY_COLORS).sort()).toEqual(
        Object.keys(PRIORITY_LABELS).sort(),
      );
    });

    it('颜色取自 AntD Tag 调色板', () => {
      const validColors = ['red', 'orange', 'blue', 'green', 'gold', 'purple', 'cyan', 'magenta', 'volcano', 'geekblue', 'lime'];
      (Object.values(PRIORITY_COLORS) as string[]).forEach(c => {
        expect(validColors).toContain(c);
      });
    });
  });

  describe('STATUS_LABELS', () => {
    it('覆盖工单全部 6 个状态', () => {
      const expected: WorkOrderStatus[] = [
        'pending', 'assigned', 'in_progress', 'verified', 'closed', 'cancelled',
      ];
      expect(Object.keys(STATUS_LABELS).sort()).toEqual([...expected].sort());
    });

    it('每个状态都有非空中文标签', () => {
      (Object.keys(STATUS_LABELS) as WorkOrderStatus[]).forEach(k => {
        expect(STATUS_LABELS[k]).toBeTruthy();
      });
    });
  });

  describe('STATUS_COLORS', () => {
    it('与 STATUS_LABELS key 完全一致', () => {
      expect(Object.keys(STATUS_COLORS).sort()).toEqual(
        Object.keys(STATUS_LABELS).sort(),
      );
    });

    it('颜色取自 AntD Badge status 取值', () => {
      const validBadgeStatus = ['default', 'processing', 'success', 'error', 'warning'];
      (Object.values(STATUS_COLORS) as string[]).forEach(c => {
        expect(validBadgeStatus).toContain(c);
      });
    });

    it('已关闭 = success, 已取消 = error', () => {
      expect(STATUS_COLORS.closed).toBe('success');
      expect(STATUS_COLORS.cancelled).toBe('error');
    });
  });
});
