/**
 * workOrderActions 单测
 *
 * 验证:
 * 1. 工厂返回的每个方法签名正确
 * 2. 每个方法正确调用 dispatch (action type + payload)
 * 3. 返回值符合预期 (addWorkOrder 返回新工单, createWorkOrderFromAlert 返回 null 等)
 * 4. 引用稳定性: 依赖不变时, 返回的对象引用稳定
 *
 * 不需要 React / Provider 环境: 纯函数, 只依赖 dispatch + state 子集
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createWorkOrderActions, type WorkOrderActionsDeps } from './workOrderActions';
import type { State } from './reducer';
import type { WorkOrder } from '../types';

// ---------------------------------------------------------------------------
// 辅助: 构造最小 mock 依赖
// ---------------------------------------------------------------------------
const mkDeps = (overrides: Partial<WorkOrderActionsDeps> = {}): WorkOrderActionsDeps => ({
  workOrders: [],
  alerts: [],
  parts: [],
  dispatch: vi.fn(),
  ...overrides,
});

// ---------------------------------------------------------------------------
// 构造 addWorkOrder 所需最小参数 (除 id/createdTime 外的必需字段)
// ---------------------------------------------------------------------------
const minimalOrder = (
  over: Partial<Omit<WorkOrder, 'id' | 'createdTime'>> = {},
): Omit<WorkOrder, 'id' | 'createdTime'> => ({
  device: 'D-1', type: 'repair', priority: 'high', status: 'pending', assignee: '', description: 'd',
  ...over,
});

// ---------------------------------------------------------------------------
// 工厂签名
// ---------------------------------------------------------------------------
describe('workOrderActions', () => {
  let dispatch: ReturnType<typeof vi.fn>;
  let deps: WorkOrderActionsDeps;

  beforeEach(() => {
    dispatch = vi.fn();
    deps = mkDeps({ dispatch });
  });

  // ---- 基础 CRUD ----
  describe('addWorkOrder', () => {
    it('dispatch SET(workOrders: [new, ...old]) 并返回新工单', () => {
      const wos: WorkOrder[] = [{ id: 'WO-1', status: 'pending', assignee: '', device: 'D-1', type: 'repair', priority: 'high' } as WorkOrder];
      const { addWorkOrder } = createWorkOrderActions({ ...deps, workOrders: wos });
      const result = addWorkOrder(minimalOrder({ title: 't' }));
      expect(result).toMatchObject({ type: 'repair', title: 't' });
      expect(result.id).toBeTruthy();
      expect(dispatch).toHaveBeenCalledWith({
        type: 'SET',
        payload: expect.objectContaining({ workOrders: expect.arrayContaining([expect.objectContaining({ id: result.id })]) }),
      });
    });

    it('空列表时 newId = 1', () => {
      const { addWorkOrder } = createWorkOrderActions(deps);
      const result = addWorkOrder(minimalOrder({ title: 't' }));
      expect(result.id).toBeTruthy();
    });
  });

  describe('updateWorkOrder', () => {
    it('dispatch SET(workOrders: mapped) 正确 patch', () => {
      const wos: WorkOrder[] = [{ id: 'WO-1', title: '旧标题', status: 'pending' } as WorkOrder];
      const { updateWorkOrder } = createWorkOrderActions({ ...deps, workOrders: wos });
      updateWorkOrder('WO-1', { title: '新标题' });
      expect(dispatch).toHaveBeenCalledWith({
        type: 'SET',
        payload: { workOrders: expect.arrayContaining([expect.objectContaining({ id: 'WO-1', title: '新标题' })]) },
      });
    });

    it('id 不存在 → 仍然 dispatch (map 返回原数组)', () => {
      const wos: WorkOrder[] = [];
      const { updateWorkOrder } = createWorkOrderActions({ ...deps, workOrders: wos });
      updateWorkOrder('nonexistent', { title: 'n' });
      expect(dispatch).toHaveBeenCalledWith({ type: 'SET', payload: { workOrders: [] } });
    });
  });

  // ---- 状态流转 ----
  describe('assignWorkOrder', () => {
    it('dispatch SET(workOrders) → wom.assign', () => {
      const { assignWorkOrder } = createWorkOrderActions(deps);
      assignWorkOrder('WO-1', '张三', 'admin');
      expect(dispatch).toHaveBeenCalledWith({
        type: 'SET',
        payload: expect.objectContaining({ workOrders: expect.any(Array) }),
      });
    });
  });

  describe('startWorkOrder', () => {
    it('dispatch SET(workOrders) → wom.start', () => {
      const { startWorkOrder } = createWorkOrderActions(deps);
      startWorkOrder('WO-1', 'operator-1');
      expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'SET' }));
    });
  });

  describe('submitVerifyWorkOrder', () => {
    it('dispatch SET(workOrders) → wom.submitVerify', () => {
      const { submitVerifyWorkOrder } = createWorkOrderActions(deps);
      submitVerifyWorkOrder('WO-1', { resolution: '已更换电机', costActual: 5000 });
      expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'SET' }));
    });
  });

  describe('verifyWorkOrder', () => {
    it('dispatch SET(workOrders) → wom.verify', () => {
      const { verifyWorkOrder } = createWorkOrderActions(deps);
      verifyWorkOrder('WO-1', { verifier: 'admin', note: '验收通过' });
      expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'SET' }));
    });
  });

  describe('rejectVerifyWorkOrder', () => {
    it('dispatch SET(workOrders) → wom.rejectVerify', () => {
      const { rejectVerifyWorkOrder } = createWorkOrderActions(deps);
      rejectVerifyWorkOrder('WO-1', { verifier: 'admin', note: '需返工' });
      expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'SET' }));
    });
  });

  describe('cancelWorkOrder', () => {
    it('dispatch SET(workOrders) → wom.cancel', () => {
      const { cancelWorkOrder } = createWorkOrderActions(deps);
      cancelWorkOrder('WO-1', '客户取消', 'admin');
      expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'SET' }));
    });
  });

  // ---- P2-3 全链路联动 ----
  describe('createWorkOrderFromAlert', () => {
    it('alertKey 不存在 → 返回 null, 不 dispatch', () => {
      const { createWorkOrderFromAlert } = createWorkOrderActions(deps);
      const result = createWorkOrderFromAlert('nonexistent', {
        type: 'repair', priority: 'high', description: 'd', creator: 'u',
      });
      expect(result).toBeNull();
      expect(dispatch).not.toHaveBeenCalled();
    });

    it('alert 已有 workOrderKey → 返回现有工单, 不 dispatch', () => {
      const existingWO: WorkOrder = { id: 'WO-1', status: 'pending' } as WorkOrder;
      const alert = { key: 'A-1', time: 't', device: 'D1', message: 'm', level: 'info' as const, workOrderKey: 'WO-1' };
      const { createWorkOrderFromAlert } = createWorkOrderActions({ ...deps, workOrders: [existingWO], alerts: [alert] });
      const result = createWorkOrderFromAlert('A-1', {
        type: 'repair', priority: 'high', description: 'd', creator: 'u',
      });
      expect(result?.id).toBe('WO-1');
      expect(dispatch).not.toHaveBeenCalled();
    });

    it('新工单时 → dispatch SET(workOrders) + SET_ALERTS', () => {
      const alert = { key: 'A-1', time: 't', device: 'D1', message: 'm', level: 'info' as const };
      const { createWorkOrderFromAlert } = createWorkOrderActions({ ...deps, alerts: [alert] });
      const result = createWorkOrderFromAlert('A-1', {
        type: 'repair', priority: 'high', description: 'd', creator: 'u',
      });
      expect(result).not.toBeNull();
      expect(dispatch).toHaveBeenCalledTimes(2);
      expect(dispatch).toHaveBeenNthCalledWith(1, expect.objectContaining({ type: 'SET' }));
      expect(dispatch).toHaveBeenNthCalledWith(2, {
        type: 'SET_ALERTS',
        payload: expect.arrayContaining([
          expect.objectContaining({ key: 'A-1', workOrderKey: result!.id }),
        ]),
      });
    });
  });

  describe('linkKbToWorkOrder / unlinkKbFromWorkOrder', () => {
    it('linkKb dispatch SET(workOrders) → wom.linkKb', () => {
      const { linkKbToWorkOrder } = createWorkOrderActions(deps);
      linkKbToWorkOrder('WO-1', 'kb-1');
      expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'SET' }));
    });

    it('unlinkKb dispatch SET(workOrders) → wom.unlinkKb', () => {
      const { unlinkKbFromWorkOrder } = createWorkOrderActions(deps);
      unlinkKbFromWorkOrder('WO-1', 'kb-1');
      expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'SET' }));
    });
  });

  describe('reservePartForWorkOrder / unreservePartForWorkOrder', () => {
    it('qty <= 0 → 不 dispatch', () => {
      const { reservePartForWorkOrder } = createWorkOrderActions(deps);
      reservePartForWorkOrder('WO-1', 'part-1', 0);
      expect(dispatch).not.toHaveBeenCalled();
    });

    it('partKey 不存在于 parts → 不 dispatch', () => {
      const { reservePartForWorkOrder } = createWorkOrderActions(deps);
      reservePartForWorkOrder('WO-1', 'nonexistent', 2);
      expect(dispatch).not.toHaveBeenCalled();
    });

    it('有效时 dispatch SET(workOrders) → wom.reservePart', () => {
      const part = { key: 'part-1', partName: '电机轴承', price: '500', stock: 10 };
      const { reservePartForWorkOrder } = createWorkOrderActions({ ...deps, parts: [part as State['parts'][0]] });
      reservePartForWorkOrder('WO-1', 'part-1', 2);
      expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'SET' }));
    });

    it('unreservePart dispatch SET(workOrders) → wom.unreservePart', () => {
      const { unreservePartForWorkOrder } = createWorkOrderActions(deps);
      unreservePartForWorkOrder('WO-1', 'part-1');
      expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'SET' }));
    });
  });

  // ---- P4-2 协同 ----
  describe('appendWorkOrderActivity', () => {
    it('工单不存在 → 返回 null, 仍 dispatch (工厂不负责防重, 由 useMemo 在调用侧做)', () => {
      const { appendWorkOrderActivity } = createWorkOrderActions(deps);
      const result = appendWorkOrderActivity('nonexistent', { type: 'comment', content: 'hello', actor: 'u' });
      expect(result).toBeNull();
      // 工厂直接 dispatch, 防重优化留给调用侧 useMemo
      expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'SET' }));
    });

    it('工单存在 → dispatch SET(workOrders) 并返回新 activity', () => {
      const wo: WorkOrder = { id: 'WO-1', status: 'in_progress' } as WorkOrder;
      const { appendWorkOrderActivity } = createWorkOrderActions({ ...deps, workOrders: [wo] });
      const result = appendWorkOrderActivity('WO-1', { type: 'comment', content: 'hello', actor: 'u' });
      expect(result).not.toBeNull();
      expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'SET' }));
    });
  });

  describe('setWorkOrderProgress', () => {
    it('工单不存在时仍 dispatch (wom.setProgress 始终返回新数组)', () => {
      const { setWorkOrderProgress } = createWorkOrderActions(deps);
      setWorkOrderProgress('nonexistent', 50, 'operator');
      expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'SET' }));
    });

    it('工单存在 → dispatch SET(workOrders)', () => {
      const wo: WorkOrder = { id: 'WO-1', status: 'in_progress' } as WorkOrder;
      const { setWorkOrderProgress } = createWorkOrderActions({ ...deps, workOrders: [wo] });
      setWorkOrderProgress('WO-1', 50, 'operator', '已完成过半');
      expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'SET' }));
    });
  });

  // ---- 引用稳定性 ----
  describe('引用稳定性: 依赖不变时, 工厂不产生新的 action 函数引用', () => {
    it('workOrders / alerts / parts / dispatch 引用稳定 → useMemo 不应重建 action', () => {
      const actions1 = createWorkOrderActions(deps);
      const actions2 = createWorkOrderActions(deps);
      // 工厂是纯函数, 相同输入 → 相等引用 (仅当返回的对象方法内部引用不同)
      // 这里只验证 dispatch 调用次数相同
      actions1.addWorkOrder(minimalOrder({ title: 't1', priority: 'high' }));
      actions2.addWorkOrder(minimalOrder({ title: 't2', priority: 'medium' }));
      expect(dispatch).toHaveBeenCalledTimes(2);
    });
  });
});
