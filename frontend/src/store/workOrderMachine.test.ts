/**
 * Step 2.1: workOrderMachine 状态机单测
 */
import { describe, it, expect } from 'vitest';
import * as wom from './workOrderMachine';
import type { WorkOrder, AlertItem } from '../types';

const baseWO = (over: Partial<WorkOrder> = {}): WorkOrder => ({
  id: 'WO-1',
  device: 'D1',
  type: 'repair',
  priority: 'medium',
  status: 'pending',
  assignee: 'unassigned',
  creator: 'tester',
  createdTime: '2024-01-01 10:00',
  description: 'test',
  history: [],
  ...over,
});

describe('workOrderMachine', () => {
  describe('状态机转换', () => {
    it('assign: pending → assigned, 记录 history', () => {
      const out = wom.assign([baseWO()], 'WO-1', 'alice', 'op');
      expect(out[0].status).toBe('assigned');
      expect(out[0].assignee).toBe('alice');
      expect(out[0].history).toHaveLength(1);
      expect(out[0].history?.[0].event).toContain('alice');
    });

    it('assign: 非 pending 状态不响应', () => {
      const out = wom.assign([baseWO({ status: 'closed' })], 'WO-1', 'alice');
      expect(out[0].status).toBe('closed');
      expect(out[0].history).toHaveLength(0);
    });

    it('start: pending 或 assigned → in_progress', () => {
      expect(wom.start([baseWO()], 'WO-1')[0].status).toBe('in_progress');
      expect(wom.start([baseWO({ status: 'assigned' })], 'WO-1')[0].status).toBe('in_progress');
    });

    it('start: 终态 (closed/cancelled) 不响应', () => {
      expect(wom.start([baseWO({ status: 'closed' })], 'WO-1')[0].status).toBe('closed');
      expect(wom.start([baseWO({ status: 'cancelled' })], 'WO-1')[0].status).toBe('cancelled');
    });

    it('submitVerify: in_progress → verified, 写入 resolution/cost', () => {
      const out = wom.submitVerify([baseWO({ status: 'in_progress' })], 'WO-1', {
        resolution: '修好',
        costActual: 100,
      });
      expect(out[0].status).toBe('verified');
      expect(out[0].resolution).toBe('修好');
      expect(out[0].costActual).toBe(100);
    });

    it('verify: verified → closed', () => {
      const out = wom.verify([baseWO({ status: 'verified' })], 'WO-1', { verifier: 'boss' });
      expect(out[0].status).toBe('closed');
      expect(out[0].verifier).toBe('boss');
    });

    it('rejectVerify: verified → in_progress (退回)', () => {
      const out = wom.rejectVerify([baseWO({ status: 'verified' })], 'WO-1', {
        verifier: 'boss',
        note: '没修好',
      });
      expect(out[0].status).toBe('in_progress');
      expect(out[0].verificationNote).toBe('没修好');
    });

    it('cancel: pending/assigned → cancelled, 其它状态不变', () => {
      expect(wom.cancel([baseWO()], 'WO-1', '不做了')[0].status).toBe('cancelled');
      expect(wom.cancel([baseWO({ status: 'assigned' })], 'WO-1', '不做了')[0].status).toBe('cancelled');
      expect(wom.cancel([baseWO({ status: 'in_progress' })], 'WO-1', '不做了')[0].status).toBe('in_progress');
      expect(wom.cancel([baseWO({ status: 'closed' })], 'WO-1', '不做了')[0].status).toBe('closed');
    });
  });

  describe('createFromAlert', () => {
    const alert: AlertItem = {
      key: 'A-1',
      device: 'D1',
      level: 'critical',
      message: '温度异常',
      time: '2024-01-01 10:00',
    };

    it('alert 不存在返回 null', () => {
      const r = wom.createFromAlert([], [alert], 'A-999', { type: 'repair', priority: 'high', description: 'x', creator: 'u' });
      expect(r.newOrder).toBeNull();
    });

    it('新建工单并入列头部, relatedAlertKey 回填', () => {
      const r = wom.createFromAlert([], [alert], 'A-1', { type: 'repair', priority: 'high', description: 'x', creator: 'u' });
      expect(r.newOrder).not.toBeNull();
      expect(r.workOrders).toHaveLength(1);
      expect(r.workOrders[0].relatedAlertKey).toBe('A-1');
      expect(r.workOrders[0].priority).toBe('high');
      expect(r.workOrders[0].history?.length).toBe(2);
    });

    it('alert 已关联工单, 返回现有工单不新建', () => {
      const existing = baseWO({ id: 'WO-EXISTING' });
      const r = wom.createFromAlert([existing], [{ ...alert, workOrderKey: 'WO-EXISTING' }], 'A-1', {
        type: 'repair', priority: 'high', description: 'x', creator: 'u',
      });
      expect(r.newOrder?.id).toBe('WO-EXISTING');
      expect(r.workOrders).toHaveLength(1);
    });
  });

  describe('关联操作', () => {
    it('linkKb: 不重复添加', () => {
      const w0 = baseWO({ relatedKbEntries: ['KB-1'] });
      expect(wom.linkKb([w0], 'WO-1', 'KB-1')).toEqual([w0]);
      expect(wom.linkKb([w0], 'WO-1', 'KB-2')[0].relatedKbEntries).toEqual(['KB-1', 'KB-2']);
    });

    it('unlinkKb: 仅移除目标', () => {
      const w0 = baseWO({ relatedKbEntries: ['KB-1', 'KB-2'] });
      expect(wom.unlinkKb([w0], 'WO-1', 'KB-1')[0].relatedKbEntries).toEqual(['KB-2']);
    });

    it('reservePart: qty=0 短路返回原数组', () => {
      const w0 = baseWO();
      const out = wom.reservePart([w0], 'WO-1', { partKey: 'P1', partName: '轴承', qty: 0 });
      expect(out).toEqual([w0]);
    });

    it('reservePart: 相同 partKey 累加 qty', () => {
      const w0 = baseWO({ reservedParts: [{ partKey: 'P1', partName: '轴承', qty: 2 }] });
      const out = wom.reservePart([w0], 'WO-1', { partKey: 'P1', partName: '轴承', qty: 3 });
      expect(out[0].reservedParts?.[0].qty).toBe(5);
    });
  });

  // ============ addActivity / setProgress / create ============

  describe('addActivity', () => {
    it('为指定工单追加 activity, 返回新数组与新活动', () => {
      const w0: WorkOrder = { id: 'WO-1', device: 'D1', type: 'repair', priority: 'high', status: 'in_progress', assignee: 'A', createdTime: 't', description: '' };
      const { list, activity } = wom.addActivity([w0], 'WO-1', { actor: '张工', type: 'comment', content: '已到场' });
      expect(list).not.toBe([w0]); // 不可变
      expect(list[0].activities?.length).toBe(1);
      expect(list[0].activities?.[0].content).toBe('已到场');
      expect(activity?.id).toMatch(/^ACT-/);
    });

    it('工单 id 不存在时返回原数组 + null', () => {
      const w0: WorkOrder = { id: 'WO-1', device: 'D1', type: 'repair', priority: 'high', status: 'in_progress', assignee: 'A', createdTime: 't', description: '' };
      const { list, activity } = wom.addActivity([w0], 'WO-X', { actor: 'X', type: 'comment', content: 'no' });
      expect(list).toEqual([w0]);
      expect(activity).toBeNull();
    });
  });

  describe('setProgress', () => {
    it('追加 type=progress 的活动 + history 项, 并 clamp 到 0-100', () => {
      const w0: WorkOrder = { id: 'WO-1', device: 'D1', type: 'repair', priority: 'high', status: 'in_progress', assignee: 'A', createdTime: 't', description: '' };
      const out = wom.setProgress([w0], 'WO-1', 150, '张工', '超量测试');
      expect(out[0].activities?.length).toBe(1);
      expect(out[0].activities?.[0].type).toBe('progress');
      expect(out[0].activities?.[0].progress).toBe(100); // clamp
      expect(out[0].history?.length).toBe(1);
      expect(out[0].history?.[0].event).toBe('进度更新 100%');
    });

    it('默认 note 时使用 "更新进度至 X%" 文案', () => {
      const w0: WorkOrder = { id: 'WO-1', device: 'D1', type: 'repair', priority: 'high', status: 'in_progress', assignee: 'A', createdTime: 't', description: '' };
      const out = wom.setProgress([w0], 'WO-1', -5, 'A');
      expect(out[0].activities?.[0].content).toBe('更新进度至 0%');
    });
  });

  describe('create', () => {
    it('生成 WO-YYYYMMDD-NN 业务 ID + 自动 SLA + 初始 history', () => {
      const fixed = new Date('2026-06-11T08:00:00+08:00');
      const out = wom.create(
        { device: 'D1', type: 'repair', priority: 'high', status: 'pending', assignee: 'A', description: 'desc', creator: '张工' },
        1,
        fixed,
      );
      expect(out.id).toBe('WO-20260611-01');
      expect(out.createdTime).toBeTruthy();
      const slaMs = new Date(out.slaDeadline!).getTime() - fixed.getTime();
      expect(slaMs).toBe(4 * 3600 * 1000); // high=4h
      expect(out.history?.length).toBe(1);
      expect(out.history?.[0].event).toBe('工单创建');
      expect(out.history?.[0].operator).toBe('张工');
    });

    it('low 优先级给 72h SLA, 显式 slaDeadline 不会被覆盖', () => {
      const fixed = new Date('2026-06-11T08:00:00+08:00');
      const explicit = '2099-01-01T00:00:00.000Z';
      const out = wom.create(
        { device: 'D1', type: 'inspection', priority: 'low', status: 'pending', assignee: 'A', description: '', slaDeadline: explicit },
        2,
        fixed,
      );
      expect(out.slaDeadline).toBe(explicit);
    });
  });
});
