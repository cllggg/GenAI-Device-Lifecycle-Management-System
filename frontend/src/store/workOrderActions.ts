/**
 * workOrder 相关 action 工厂 (Step 6)
 *
 * 把 store/index.tsx 中 13 个 useCallback(..., [state.workOrders|alerts|parts])
 * 合并为一个纯函数工厂, 接收 state 子集 + dispatch, 返回稳定的 action 集合.
 *
 * 设计原则:
 *  - 纯函数: 每次入参变化才返回新对象 (调用方用 useMemo 包裹以保证引用稳定)
 *  - 行为完全等价于原 useCallback 实现 (同一份 wom.* 调用)
 *  - 不耦合 React: 便于直接单测, 不需要 Provider 环境
 */
import * as wom from './workOrderMachine';
import type { Action, State } from './reducer';
import type { WorkOrder, WorkOrderActivity } from '../types';

/** 工厂入参: 工厂仅依赖 state.workOrders / state.alerts / state.parts */
export interface WorkOrderActionsDeps {
  workOrders: State['workOrders'];
  alerts: State['alerts'];
  parts: State['parts'];
  dispatch: (action: Action) => void;
}

/** 工厂返回: 与 StoreApi 中工单相关方法签名保持一致 */
export interface WorkOrderActions {
  addWorkOrder: (order: Omit<WorkOrder, 'id' | 'createdTime'>) => WorkOrder;
  updateWorkOrder: (id: string, patch: Partial<WorkOrder>) => void;
  assignWorkOrder: (id: string, assignee: string, operator?: string) => void;
  startWorkOrder: (id: string, operator?: string) => void;
  submitVerifyWorkOrder: (id: string, payload: { resolution: string; partsUsed?: WorkOrder['partsUsed']; costActual?: number; operator?: string }) => void;
  verifyWorkOrder: (id: string, payload: { verifier: string; note?: string; operator?: string }) => void;
  rejectVerifyWorkOrder: (id: string, payload: { verifier: string; note: string; operator?: string }) => void;
  cancelWorkOrder: (id: string, reason: string, operator?: string) => void;
  /** 创建工单时关联告警: 自动把 alert.workOrderKey 指向新建的工单 */
  createWorkOrderFromAlert: (alertKey: string, payload: { type: WorkOrder['type']; priority: WorkOrder['priority']; description: string; creator: string }) => WorkOrder | null;
  /** 关联知识条目到工单 */
  linkKbToWorkOrder: (workOrderId: string, kbKey: string) => void;
  /** 取消关联知识条目 */
  unlinkKbFromWorkOrder: (workOrderId: string, kbKey: string) => void;
  /** 预留备件给工单 */
  reservePartForWorkOrder: (workOrderId: string, partKey: string, qty: number) => void;
  /** 释放预留备件 */
  unreservePartForWorkOrder: (workOrderId: string, partKey: string) => void;
  /** 追加活动 (评论/进度/状态/系统) */
  appendWorkOrderActivity: (workOrderId: string, activity: Omit<WorkOrderActivity, 'id' | 'time'> & { time?: string }) => WorkOrderActivity | null;
  /** 设置工单进度 (0-100) */
  setWorkOrderProgress: (workOrderId: string, progress: number, actor: string, note?: string) => void;
}

export function createWorkOrderActions(deps: WorkOrderActionsDeps): WorkOrderActions {
  const { workOrders, alerts, parts, dispatch } = deps;
  return {
    addWorkOrder: (order) => {
      const newOrder = wom.create(order, workOrders.length + 1);
      dispatch({ type: 'SET', payload: { workOrders: [newOrder, ...workOrders] } });
      return newOrder;
    },
    updateWorkOrder: (id, patch) => {
      dispatch({
        type: 'SET',
        payload: { workOrders: workOrders.map(w => w.id === id ? { ...w, ...patch } : w) },
      });
    },
    assignWorkOrder: (id, assignee, operator) => {
      dispatch({ type: 'SET', payload: { workOrders: wom.assign(workOrders, id, assignee, operator) } });
    },
    startWorkOrder: (id, operator) => {
      dispatch({ type: 'SET', payload: { workOrders: wom.start(workOrders, id, operator) } });
    },
    submitVerifyWorkOrder: (id, payload) => {
      dispatch({ type: 'SET', payload: { workOrders: wom.submitVerify(workOrders, id, payload) } });
    },
    verifyWorkOrder: (id, payload) => {
      dispatch({ type: 'SET', payload: { workOrders: wom.verify(workOrders, id, payload) } });
    },
    rejectVerifyWorkOrder: (id, payload) => {
      dispatch({ type: 'SET', payload: { workOrders: wom.rejectVerify(workOrders, id, payload) } });
    },
    cancelWorkOrder: (id, reason, operator) => {
      dispatch({ type: 'SET', payload: { workOrders: wom.cancel(workOrders, id, reason, operator) } });
    },
    createWorkOrderFromAlert: (alertKey, payload) => {
      const { workOrders: next, newOrder } = wom.createFromAlert(workOrders, alerts, alertKey, payload);
      if (!newOrder) return null;
      if (next === workOrders) return newOrder; // 已存在, 无需 dispatch
      dispatch({ type: 'SET', payload: { workOrders: next } });
      dispatch({
        type: 'SET_ALERTS',
        payload: alerts.map(a => a.key === alertKey ? { ...a, workOrderKey: newOrder.id } : a),
      });
      return newOrder;
    },
    linkKbToWorkOrder: (workOrderId, kbKey) => {
      dispatch({ type: 'SET', payload: { workOrders: wom.linkKb(workOrders, workOrderId, kbKey) } });
    },
    unlinkKbFromWorkOrder: (workOrderId, kbKey) => {
      dispatch({ type: 'SET', payload: { workOrders: wom.unlinkKb(workOrders, workOrderId, kbKey) } });
    },
    reservePartForWorkOrder: (workOrderId, partKey, qty) => {
      if (qty <= 0) return;
      const part = parts.find(p => p.key === partKey);
      if (!part) return;
      const unitPriceNum = Number(String(part.price).replace(/[^\d.]/g, '')) || 0;
      dispatch({
        type: 'SET',
        payload: {
          workOrders: wom.reservePart(
            workOrders,
            workOrderId,
            { partKey, partName: part.partName, qty, unitPrice: unitPriceNum },
          ),
        },
      });
    },
    unreservePartForWorkOrder: (workOrderId, partKey) => {
      dispatch({ type: 'SET', payload: { workOrders: wom.unreservePart(workOrders, workOrderId, partKey) } });
    },
    appendWorkOrderActivity: (workOrderId, activity) => {
      const { list, activity: created } = wom.addActivity(workOrders, workOrderId, activity);
      if (list === workOrders) return null; // 工单不存在
      dispatch({ type: 'SET', payload: { workOrders: list } });
      return created;
    },
    setWorkOrderProgress: (workOrderId, progress, actor, note) => {
      const next = wom.setProgress(workOrders, workOrderId, progress, actor, note);
      if (next === workOrders) return;
      dispatch({ type: 'SET', payload: { workOrders: next } });
    },
  };
}
