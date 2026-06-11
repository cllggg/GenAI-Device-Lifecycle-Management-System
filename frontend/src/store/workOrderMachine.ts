/**
 * Step 2.1: 工单状态机 (workOrderMachine)
 *
 * 从 store/index.tsx 抽离, 工单生命周期相关的 transition 都是纯函数
 * (state in → patch out), 方便:
 *   1. 单独单元测试 (不依赖 React reducer)
 *   2. 后端接入后, 这些纯函数可搬到 server action / 业务规则引擎
 *   3. UI 调用方式不变: dispatch({ type: 'SET', payload: workOrderMachine.xxx(...) })
 *
 * 状态机:
 *   pending → assigned → in_progress → verified → closed
 *                                    ↘ cancelled (任意 pending/assigned 状态)
 *                                    ↘ in_progress (verified 状态被 rejectVerify 退回)
 *
 * 注: WorkOrder.history 在 types 里用的是 ad-hoc 形状 {time,event,color,operator}
 *     (跟协同的 WorkOrderActivity 是两套), 这里保持一致, 不混用.
 */
import type { WorkOrder, AlertItem, WorkOrderType, WorkOrderPriority, WorkOrderActivity } from '../types';
import { businessId } from '../utils/id';
import { toMinute } from '../utils/datetime';

const nowStr = () => toMinute(new Date());

type HistoryEntry = { time: string; event: string; color?: string; operator?: string };

function appendHistory(order: WorkOrder, event: string, color: string, operator?: string): WorkOrder {
  const entry: HistoryEntry = { time: nowStr(), event, color, operator };
  return { ...order, history: [...(order.history || []), entry] };
}

// ============ 转换器 (transition): 接受数组 + 操作, 返回新数组 ============

/** pending → assigned (派工) */
export function assign(workOrders: WorkOrder[], id: string, assignee: string, operator?: string): WorkOrder[] {
  return workOrders.map((w) => {
    if (w.id !== id) return w;
    if (w.status !== 'pending') return w;
    return appendHistory(
      { ...w, assignee, status: 'assigned', assignedTime: nowStr() },
      `派工给 ${assignee}`,
      'cyan',
      operator,
    );
  });
}

/** pending/assigned → in_progress (开始) */
export function start(workOrders: WorkOrder[], id: string, operator?: string): WorkOrder[] {
  return workOrders.map((w) => {
    if (w.id !== id) return w;
    if (w.status !== 'assigned' && w.status !== 'pending') return w;
    return appendHistory(
      { ...w, status: 'in_progress', startedTime: nowStr() },
      '开始执行',
      'blue',
      operator,
    );
  });
}

/** in_progress → verified (提交验收) */
export function submitVerify(
  workOrders: WorkOrder[],
  id: string,
  payload: { resolution: string; partsUsed?: WorkOrder['partsUsed']; costActual?: number; operator?: string },
): WorkOrder[] {
  return workOrders.map((w) => {
    if (w.id !== id) return w;
    if (w.status !== 'in_progress') return w;
    return appendHistory(
      {
        ...w,
        status: 'verified',
        resolution: payload.resolution,
        partsUsed: payload.partsUsed,
        costActual: payload.costActual,
        completedTime: nowStr(),
      },
      '提交验收',
      'gold',
      payload.operator,
    );
  });
}

/** verified → closed (验收通过) */
export function verify(
  workOrders: WorkOrder[],
  id: string,
  payload: { verifier: string; note?: string; operator?: string },
): WorkOrder[] {
  return workOrders.map((w) => {
    if (w.id !== id) return w;
    if (w.status !== 'verified') return w;
    return appendHistory(
      {
        ...w,
        status: 'closed',
        verifier: payload.verifier,
        verificationNote: payload.note,
        verifiedTime: nowStr(),
        closedTime: nowStr(),
      },
      `验收通过${payload.note ? ' · ' + payload.note : ''}`,
      'green',
      payload.operator || payload.verifier,
    );
  });
}

/** verified → in_progress (验收退回) */
export function rejectVerify(
  workOrders: WorkOrder[],
  id: string,
  payload: { verifier: string; note: string; operator?: string },
): WorkOrder[] {
  return workOrders.map((w) => {
    if (w.id !== id) return w;
    if (w.status !== 'verified') return w;
    return appendHistory(
      {
        ...w,
        status: 'in_progress',
        verifier: payload.verifier,
        verificationNote: payload.note,
      },
      `验收退回 · ${payload.note}`,
      'orange',
      payload.operator || payload.verifier,
    );
  });
}

/** pending/assigned → cancelled */
export function cancel(workOrders: WorkOrder[], id: string, reason: string, operator?: string): WorkOrder[] {
  return workOrders.map((w) => {
    if (w.id !== id) return w;
    if (!['pending', 'assigned'].includes(w.status)) return w;
    return appendHistory(
      { ...w, status: 'cancelled', cancelReason: reason, closedTime: nowStr() },
      `工单取消 · ${reason}`,
      'red',
      operator,
    );
  });
}

// ============ 复杂动作 (createFromAlert) ============

export interface CreateFromAlertPayload {
  type: WorkOrderType;
  priority: WorkOrderPriority;
  description: string;
  creator: string;
}

export interface CreateFromAlertResult {
  workOrders: WorkOrder[];
  /** 新建工单 (供调用方继续操作) */
  newOrder: WorkOrder | null;
}

/**
 * 告警 → 工单: 创建并入列, 同时把 alert 标记为 workOrderKey
 * 不会修改 alerts 数组 (留给调用方合并)
 */
export function createFromAlert(
  workOrders: WorkOrder[],
  alerts: AlertItem[],
  alertKey: string,
  payload: CreateFromAlertPayload,
): CreateFromAlertResult {
  const alert = alerts.find((a) => a.key === alertKey);
  if (!alert) return { workOrders, newOrder: null };
  // 已有工单, 不重复创建
  if (alert.workOrderKey) {
    const existing = workOrders.find((w) => w.id === alert.workOrderKey);
    return { workOrders, newOrder: existing || null };
  }
  const slaHours = payload.priority === 'high' ? 4 : payload.priority === 'medium' ? 24 : 72;
  const slaDeadline = new Date(Date.now() + slaHours * 3600 * 1000).toISOString();
  const newOrder: WorkOrder = {
    id: businessId('WO', workOrders.length + 1),
    device: alert.device,
    type: payload.type,
    priority: payload.priority,
    status: 'pending',
    assignee: '待派工',
    creator: payload.creator,
    description: payload.description,
    slaDeadline,
    createdTime: nowStr(),
    relatedAlertKey: alertKey,
    history: [
      { time: nowStr(), event: `由告警 ${alertKey} 触发创建`, color: 'volcano', operator: payload.creator },
      { time: nowStr(), event: '工单创建', color: 'blue', operator: payload.creator },
    ],
  };
  return {
    workOrders: [newOrder, ...workOrders],
    newOrder,
  };
}

// ============ 进度 / 活动 / 关联 ============

export function appendActivity(
  workOrders: WorkOrder[],
  workOrderId: string,
  activity: { time?: string; event: string; color?: string; operator?: string },
): WorkOrder[] {
  return workOrders.map((w) => {
    if (w.id !== workOrderId) return w;
    return { ...w, history: [...(w.history || []), { ...activity, time: activity.time || nowStr() }] };
  });
}

export function linkKb(workOrders: WorkOrder[], workOrderId: string, kbKey: string): WorkOrder[] {
  return workOrders.map((w) => {
    if (w.id !== workOrderId) return w;
    const linked = w.relatedKbEntries || [];
    if (linked.includes(kbKey)) return w;
    return appendHistory(
      { ...w, relatedKbEntries: [...linked, kbKey] },
      `关联知识条目 ${kbKey}`,
      'geekblue',
    );
  });
}

export function unlinkKb(workOrders: WorkOrder[], workOrderId: string, kbKey: string): WorkOrder[] {
  return workOrders.map((w) => {
    if (w.id !== workOrderId) return w;
    return appendHistory(
      { ...w, relatedKbEntries: (w.relatedKbEntries || []).filter((k) => k !== kbKey) },
      `取消关联知识条目 ${kbKey}`,
      'grey',
    );
  });
}

export function reservePart(
  workOrders: WorkOrder[],
  workOrderId: string,
  part: { partKey: string; partName: string; qty: number; unitPrice?: number },
  actor?: string,
): WorkOrder[] {
  if (part.qty <= 0) return workOrders;
  return workOrders.map((w) => {
    if (w.id !== workOrderId) return w;
    const existing = w.reservedParts || [];
    const dup = existing.find((r) => r.partKey === part.partKey);
    const next = dup
      ? existing.map((r) => r.partKey === part.partKey ? { ...r, qty: r.qty + part.qty } : r)
      : [...existing, part];
    return appendHistory(
      { ...w, reservedParts: next },
      `预留备件 ${part.partName} × ${part.qty}`,
      'cyan',
      actor,
    );
  });
}

export function unreservePart(workOrders: WorkOrder[], workOrderId: string, partKey: string, actor?: string): WorkOrder[] {
  return workOrders.map((w) => {
    if (w.id !== workOrderId) return w;
    const next = (w.reservedParts || []).filter((r) => r.partKey !== partKey);
    return appendHistory(
      { ...w, reservedParts: next },
      `释放备件预留 ${partKey}`,
      'grey',
      actor,
    );
  });
}

// ============ P4-2 协同工单：追加活动 (评论/进度/状态/系统) ============

/** 业务生成的活动 id, 用 timestamp + random 防止重复 */
function genActivityId(): string {
  return `ACT-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

/**
 * 给指定工单追加一条活动 (评论/进度/状态变更/系统消息等), 纯函数.
 * 返回新数组, 若 workOrderId 不存在则原样返回.
 */
export function addActivity(
  workOrders: WorkOrder[],
  workOrderId: string,
  activity: Omit<WorkOrderActivity, 'id' | 'time'> & { time?: string },
): { list: WorkOrder[]; activity: WorkOrderActivity | null } {
  let result: WorkOrderActivity | null = null;
  const list = workOrders.map((w) => {
    if (w.id !== workOrderId) return w;
    const full: WorkOrderActivity = {
      id: genActivityId(),
      time: activity.time ?? new Date().toISOString(),
      ...activity,
    } as WorkOrderActivity;
    result = full;
    return { ...w, activities: [...(w.activities || []), full] };
  });
  return { list, activity: result };
}

/**
 * 设置工单进度 (0-100), 同时:
 *  - 追加一条 type='progress' 的活动
 *  - 在 history 里留下一条进度更新记录
 *  返回新数组, 若 workOrderId 不存在则原样返回.
 */
export function setProgress(
  workOrders: WorkOrder[],
  workOrderId: string,
  progress: number,
  actor: string,
  note?: string,
): WorkOrder[] {
  const pct = Math.max(0, Math.min(100, Math.round(progress)));
  return workOrders.map((w) => {
    if (w.id !== workOrderId) return w;
    const act: WorkOrderActivity = {
      id: genActivityId(),
      time: new Date().toISOString(),
      actor,
      type: 'progress',
      content: note || `更新进度至 ${pct}%`,
      progress: pct,
    };
    const withActivity: WorkOrder = { ...w, activities: [...(w.activities || []), act] };
    return appendActivityInner(withActivity, { event: `进度更新 ${pct}%`, color: 'cyan', operator: actor });
  });
}

/** 内部 helper: 单纯追加一条 history 项 (与 appendActivity 同名导出, 这里重命名避免循环) */
function appendActivityInner(order: WorkOrder, ev: { event: string; color?: string; operator?: string; time?: string }): WorkOrder {
  return { ...order, history: [...(order.history || []), { time: ev.time || nowStr(), event: ev.event, color: ev.color, operator: ev.operator }] };
}

// ============ 工单创建 (含 SLA / ID / 初始 history) ============

/** 优先级 → SLA 小时数 */
const PRIORITY_SLA_HOURS: Record<WorkOrderPriority, number> = {
  high: 4,
  medium: 24,
  low: 72,
};

/**
 * 创建工单 (含自动 SLA / 业务 ID / 初始 history). 纯函数.
 * @param order 业务侧传入的 Omit<WorkOrder, 'id' | 'createdTime'>
 * @param seqNumber 序号 (通常为 workOrders.length + 1)
 * @param now Date 实例, 默认当前, 测试时可注入以保证 ID 稳定
 */
export function create(
  order: Omit<WorkOrder, 'id' | 'createdTime'>,
  seqNumber: number,
  now: Date = new Date(),
): WorkOrder {
  const slaHours = PRIORITY_SLA_HOURS[order.priority];
  const slaDeadline = order.slaDeadline || new Date(now.getTime() + slaHours * 3600 * 1000).toISOString();
  const stamp = toMinute(now);
  const id = businessId('WO', seqNumber, now);
  return {
    ...order,
    id,
    createdTime: stamp,
    slaDeadline,
    history: [
      ...(order.history || []),
      { time: stamp, event: '工单创建', color: 'blue', operator: order.creator },
    ],
  };
}

