/**
 * 全局应用 Store。
 * - 用 React Context + useReducer 实现，零外部依赖
 * - P7-4: IndexedDB 持久化大对象 (devices/workOrders/parts/documents/qa/hierarchy/feedback)
 *         localStorage 仅保留轻量设置 (settings/auth), 加快首屏
 * - 提供细分 setter Hooks，便于组件按需订阅，避免无谓 re-render
 */
import React, { useEffect, useReducer, useMemo, useCallback } from 'react';
import { idbGet, idbSet } from '../utils/idb';
import { genId } from '../utils/id';
import { StoreContext } from './context';
export { StoreContext };
import { reducer, type State } from './reducer';
import * as wom from './workOrderMachine';
import * as ht from './hierarchyTree';
import * as po from './purchaseOrder';
import * as al from './activityLog';
import { performLogin, performLogout } from './authActions';
import type {
  Device, WorkOrder, SparePart, KbDocument, QAEntry, WorkOrderActivity,
  AssetNode, AppSettings, AuthUser, ChatMessage, FeedbackEntry,
  AlertItem, PurchaseStatus, QAStatus,
} from '../types';
import {
  SEED_DEVICES, SEED_WORK_ORDERS, SEED_PARTS, SEED_DOCUMENTS, SEED_QA,
  SEED_HIERARCHY, SEED_SETTINGS, SEED_FEEDBACK,
  SEED_LINE_STATS, SEED_ALERTS,
} from '../mocks';
import { authStore } from '../service';

// re-export 给外部使用 (兼容旧 import)
export type { State, Action, PersistShape } from './reducer';

const initialState: State = {
  devices: SEED_DEVICES,
  workOrders: SEED_WORK_ORDERS,
  parts: SEED_PARTS,
  documents: SEED_DOCUMENTS,
  qa: SEED_QA,
  hierarchy: SEED_HIERARCHY,
  settings: SEED_SETTINGS,
  feedback: SEED_FEEDBACK,
  auth: null,
  alerts: SEED_ALERTS,
  lineStats: SEED_LINE_STATS,
  chatMessages: [], // 由 reducer CLEAR_CHAT 时从 SEED_CHAT_MESSAGES 恢复, 首次进入页面就是空会话
};

// ====== P7-4 持久化策略 ======
// 大对象 (devices/workOrders/parts/documents/qa/hierarchy/feedback) → IndexedDB
// 小对象 (settings/auth) → localStorage (同步读取, 首屏快)
// 状态字段 (alerts/lineStats/chatMessages) → 不持久化, 每次重置

const IDB_KEY = 'genai-elm:state-bulk';     // IndexedDB 内的主键
const LS_KEY = 'genai-elm:state-lite';      // localStorage 内的小数据 (settings)

interface LiteState {
  settings: AppSettings;
}

/** auth 不再进 LS_KEY, 由 service/authStore 单独持久化 (含 token) */
function pickLite(state: State): LiteState {
  return { settings: state.settings };
}

function pickBulk(state: State): Partial<State> {
  return {
    devices: state.devices,
    workOrders: state.workOrders,
    parts: state.parts,
    documents: state.documents,
    qa: state.qa,
    hierarchy: state.hierarchy,
    feedback: state.feedback,
  };
}

/** 加载: localStorage(快) + IndexedDB(可能慢) 并行 */
async function loadPersisted(initial: State): Promise<State> {
  // 1. 先同步读 localStorage (settings)
  let lite: LiteState | null = null;
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) lite = JSON.parse(raw);
  } catch { /* ignore */ }

  // 2. 异步读 IndexedDB (大对象)
  let bulk: Partial<State> | null = null;
  try {
    const idbRaw = await idbGet<Partial<State>>(IDB_KEY);
    if (idbRaw) bulk = idbRaw;
  } catch { /* ignore */ }

  // 3. auth 由 service/authStore 单独管理, 这里只读 user
  let authUser: AuthUser | null = null;
  try {
    const stored = authStore.read();
    if (stored && stored.expiresAt > Date.now()) authUser = stored.user;
  } catch { /* ignore */ }

  return {
    ...initial,
    ...(lite || {}),
    ...(bulk || {}),
    auth: authUser,
  };
}

export interface StoreApi {
  state: State;
  /** 已从 IndexedDB + authStore 完成首屏 hydrate, 路由鉴权应等待此值变 true */
  hydrated: boolean;
  // Auth (异步: 走 authApi / authStore, 与 useAuth hook 同一来源)
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  // Devices
  updateDevice: (id: string, patch: Partial<Device>) => void;
  // WorkOrders
  addWorkOrder: (order: Omit<WorkOrder, 'id' | 'createdTime'>) => WorkOrder;
  updateWorkOrder: (id: string, patch: Partial<WorkOrder>) => void;
  /** 派工：pending → assigned */
  assignWorkOrder: (id: string, assignee: string, operator?: string) => void;
  /** 开始执行：assigned → in_progress */
  startWorkOrder: (id: string, operator?: string) => void;
  /** 提交验收：in_progress → verified */
  submitVerifyWorkOrder: (id: string, payload: { resolution: string; partsUsed?: WorkOrder['partsUsed']; costActual?: number; operator?: string }) => void;
  /** 验收通过：verified → closed */
  verifyWorkOrder: (id: string, payload: { verifier: string; note?: string; operator?: string }) => void;
  /** 退回返工：verified → in_progress */
  rejectVerifyWorkOrder: (id: string, payload: { verifier: string; note: string; operator?: string }) => void;
  /** 取消工单：pending/assigned → cancelled */
  cancelWorkOrder: (id: string, reason: string, operator?: string) => void;
  // P2-3 全链路联动
  /** 创建工单时关联告警：自动把 alert.workOrderKey 指向新建的工单 */
  createWorkOrderFromAlert: (alertKey: string, payload: { type: WorkOrder['type']; priority: WorkOrder['priority']; description: string; creator: string }) => WorkOrder | null;
  /** 关联知识条目到工单 */
  linkKbToWorkOrder: (workOrderId: string, kbKey: string) => void;
  /** 取消关联知识条目 */
  unlinkKbFromWorkOrder: (workOrderId: string, kbKey: string) => void;
  /** 预留备件给工单 */
  reservePartForWorkOrder: (workOrderId: string, partKey: string, qty: number) => void;
  /** 释放预留备件 */
  unreservePartForWorkOrder: (workOrderId: string, partKey: string) => void;
  /** P4-2 协同工单：追加活动（评论/进度/状态/系统） */
  appendWorkOrderActivity: (workOrderId: string, activity: Omit<WorkOrderActivity, 'id' | 'time'> & { time?: string }) => WorkOrderActivity | null;
  /** P4-2 设置工单进度 (0-100) */
  setWorkOrderProgress: (workOrderId: string, progress: number, actor: string, note?: string) => void;
  // Parts
  setPartPurchase: (key: string, status: PurchaseStatus) => void;
  /** P3-2 创建/更新采购订单 */
  upsertPurchaseOrder: (partKey: string, patch: Partial<NonNullable<SparePart['purchaseOrder']>>) => void;
  /** P3-2 推进采购订单到指定阶段 */
  advancePurchaseStage: (partKey: string, stage: NonNullable<SparePart['purchaseOrder']>['currentStage'], note?: string, operator?: string) => void;
  // Hierarchy
  addNode: (parentKey: string | null, node: AssetNode) => void;
  updateNode: (key: string, patch: Partial<AssetNode>) => void;
  deleteNode: (key: string) => void;
  /**
   * 移动节点到新父节点下 (用于拖拽归位)。
   * - sourceKey: 要移动的节点 key
   * - targetParentKey: 目标父节点 key，传 null 表示移动到根
   * - 返回 true 表示成功，false 表示被阻止（如：会形成循环 / 类型不兼容）
   */
  moveNode: (sourceKey: string, targetParentKey: string | null) => boolean;
  // Knowledge Base
  addDocument: (doc: KbDocument) => void;
  updateDocument: (key: string, patch: Partial<KbDocument>) => void;
  deleteDocument: (key: string) => void;
  addQA: (entry: Omit<QAEntry, 'key'>) => void;
  updateQA: (key: string, patch: Partial<QAEntry>) => void;
  approveQA: (key: string) => void;
  // Alerts
  pushAlert: (alert: AlertItem) => void;
  // Chat
  pushChat: (msg: ChatMessage) => void;
  updateChat: (id: string, patch: Partial<ChatMessage>) => void;
  setChatFeedback: (id: string, feedback: 'positive' | 'negative' | null, text?: string) => void;
  clearChat: () => void;
  // P11-1: 仿真引擎
  setDevices: (next: Device[]) => void;
  // Settings
  updateSettings: (patch: Partial<AppSettings>) => void;
  // Feedback log
  addFeedback: (entry: FeedbackEntry) => void;
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // P7-4: useReducer 初始化用 initialState, 异步从 IDB + authStore 加载
  //  - 大对象 (devices/workOrders/parts/...) → IndexedDB
  //  - settings → localStorage (同步)
  //  - auth (含 token) → service/authStore
  const [state, dispatch] = useReducer(reducer, initialState);
  const [hydrated, setHydrated] = React.useState(false);

  // 首次挂载: 异步从 IndexedDB 拉取大对象
  useEffect(() => {
    let cancelled = false;
    loadPersisted(initialState).then((loaded) => {
      if (cancelled) return;
      // 只 hydrate 大对象, 保留 initialState 中的 alerts/lineStats/chatMessages
      dispatch({
        type: 'SET',
        payload: {
          devices: loaded.devices,
          workOrders: loaded.workOrders,
          parts: loaded.parts,
          documents: loaded.documents,
          qa: loaded.qa,
          hierarchy: loaded.hierarchy,
          feedback: loaded.feedback,
          settings: loaded.settings,
          auth: loaded.auth,
        },
      });
      setHydrated(true);
    });
    return () => { cancelled = true; };
  }, []);

  // P7-4: 分离持久化 - settings 走 localStorage (同步), 业务对象走 IndexedDB (异步)
  // 注: auth 由 service/authStore 单独管理, 不再写入这里
  useEffect(() => {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(pickLite(state)));
    } catch { /* quota */ }
  }, [state.settings, state]);

  useEffect(() => {
    if (!hydrated) return; // 首次挂载前不写, 避免覆盖 IDB
    idbSet(IDB_KEY, pickBulk(state)).catch(() => { /* swallow */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 显式列举各业务字段, state 整体变化过于频繁
  }, [state.devices, state.workOrders, state.parts, state.documents, state.qa,
      state.hierarchy, state.feedback, hydrated]);

  const login = useCallback(async (username: string, password: string): Promise<boolean> => {
    const r = await performLogin({ username, password });
    if (!r.ok) return false;
    dispatch({ type: 'SET', payload: { auth: r.user } });
    return true;
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    const r = await performLogout();
    dispatch({ type: 'SET', payload: r });
  }, []);

  const updateDevice = useCallback((id: string, patch: Partial<Device>) => {
    dispatch({
      type: 'SET',
      payload: { devices: state.devices.map(d => d.id === id ? { ...d, ...patch } : d) },
    });
  }, [state.devices]);

  const addWorkOrder = useCallback((order: Omit<WorkOrder, 'id' | 'createdTime'>) => {
    const newOrder = wom.create(order, state.workOrders.length + 1);
    dispatch({ type: 'SET', payload: { workOrders: [newOrder, ...state.workOrders] } });
    return newOrder;
  }, [state.workOrders]);

  const updateWorkOrder = useCallback((id: string, patch: Partial<WorkOrder>) => {
    dispatch({
      type: 'SET',
      payload: { workOrders: state.workOrders.map(w => w.id === id ? { ...w, ...patch } : w) },
    });
  }, [state.workOrders]);

  // P11-1: 仿真引擎专用, 直接更新设备列表 (含 healthScore/status)
  const setDevices = useCallback((next: Device[]) => {
    dispatch({ type: 'SET', payload: { devices: next } });
  }, []);

  const assignWorkOrder = useCallback((id: string, assignee: string, operator?: string) => {
    dispatch({ type: 'SET', payload: { workOrders: wom.assign(state.workOrders, id, assignee, operator) } });
  }, [state.workOrders]);

  const startWorkOrder = useCallback((id: string, operator?: string) => {
    dispatch({ type: 'SET', payload: { workOrders: wom.start(state.workOrders, id, operator) } });
  }, [state.workOrders]);

  const submitVerifyWorkOrder = useCallback((id: string, payload: { resolution: string; partsUsed?: WorkOrder['partsUsed']; costActual?: number; operator?: string }) => {
    dispatch({ type: 'SET', payload: { workOrders: wom.submitVerify(state.workOrders, id, payload) } });
  }, [state.workOrders]);

  const verifyWorkOrder = useCallback((id: string, payload: { verifier: string; note?: string; operator?: string }) => {
    dispatch({ type: 'SET', payload: { workOrders: wom.verify(state.workOrders, id, payload) } });
  }, [state.workOrders]);

  const rejectVerifyWorkOrder = useCallback((id: string, payload: { verifier: string; note: string; operator?: string }) => {
    dispatch({ type: 'SET', payload: { workOrders: wom.rejectVerify(state.workOrders, id, payload) } });
  }, [state.workOrders]);

  const cancelWorkOrder = useCallback((id: string, reason: string, operator?: string) => {
    dispatch({ type: 'SET', payload: { workOrders: wom.cancel(state.workOrders, id, reason, operator) } });
  }, [state.workOrders]);

  // ====== P2-3 全链路联动方法实现 ======
  const createWorkOrderFromAlert = useCallback((
    alertKey: string,
    payload: { type: WorkOrder['type']; priority: WorkOrder['priority']; description: string; creator: string },
  ): WorkOrder | null => {
    const { workOrders: next, newOrder } = wom.createFromAlert(state.workOrders, state.alerts, alertKey, payload);
    if (!newOrder) return null;
    if (next === state.workOrders) return newOrder; // 已存在
    dispatch({ type: 'SET', payload: { workOrders: next } });
    dispatch({
      type: 'SET_ALERTS',
      payload: state.alerts.map(a => a.key === alertKey ? { ...a, workOrderKey: newOrder.id } : a),
    });
    return newOrder;
  }, [state.workOrders, state.alerts]);

  const linkKbToWorkOrder = useCallback((workOrderId: string, kbKey: string) => {
    dispatch({ type: 'SET', payload: { workOrders: wom.linkKb(state.workOrders, workOrderId, kbKey) } });
  }, [state.workOrders]);

  const unlinkKbFromWorkOrder = useCallback((workOrderId: string, kbKey: string) => {
    dispatch({ type: 'SET', payload: { workOrders: wom.unlinkKb(state.workOrders, workOrderId, kbKey) } });
  }, [state.workOrders]);

  const reservePartForWorkOrder = useCallback((workOrderId: string, partKey: string, qty: number) => {
    if (qty <= 0) return;
    const part = state.parts.find(p => p.key === partKey);
    if (!part) return;
    const unitPriceNum = Number(String(part.price).replace(/[^\d.]/g, '')) || 0;
    dispatch({
      type: 'SET',
      payload: {
        workOrders: wom.reservePart(
          state.workOrders,
          workOrderId,
          { partKey, partName: part.partName, qty, unitPrice: unitPriceNum },
        ),
      },
    });
  }, [state.workOrders, state.parts]);

  const unreservePartForWorkOrder = useCallback((workOrderId: string, partKey: string) => {
    dispatch({ type: 'SET', payload: { workOrders: wom.unreservePart(state.workOrders, workOrderId, partKey) } });
  }, [state.workOrders]);

  // ====== P4-2 协同工单：追加活动 & 设置进度 ======
  const appendWorkOrderActivity = useCallback((workOrderId: string, activity: Omit<WorkOrderActivity, 'id' | 'time'> & { time?: string }) => {
    const { list, activity: created } = wom.addActivity(state.workOrders, workOrderId, activity);
    if (list === state.workOrders) return null; // 工单不存在
    dispatch({ type: 'SET', payload: { workOrders: list } });
    return created;
  }, [state.workOrders]);

  const setWorkOrderProgress = useCallback((workOrderId: string, progress: number, actor: string, note?: string) => {
    const next = wom.setProgress(state.workOrders, workOrderId, progress, actor, note);
    if (next === state.workOrders) return;
    dispatch({ type: 'SET', payload: { workOrders: next } });
  }, [state.workOrders]);

  const setPartPurchase = useCallback((key: string, status: PurchaseStatus) => {
    dispatch({ type: 'SET', payload: { parts: po.setStatus(state.parts, key, status) } });
  }, [state.parts]);

  const upsertPurchaseOrder = useCallback((partKey: string, patch: Partial<NonNullable<SparePart['purchaseOrder']>>) => {
    dispatch({ type: 'SET', payload: { parts: po.upsert(state.parts, partKey, patch) } });
  }, [state.parts]);

  const advancePurchaseStage = useCallback((
    partKey: string,
    stage: NonNullable<SparePart['purchaseOrder']>['currentStage'],
    note?: string,
    operator: string = '当前用户',
  ) => {
    dispatch({ type: 'SET', payload: { parts: po.advanceStage(state.parts, partKey, stage, note, operator) } });
  }, [state.parts]);

  const addNode = useCallback((parentKey: string | null, node: AssetNode) => {
    dispatch({ type: 'SET', payload: { hierarchy: ht.addNode(state.hierarchy, parentKey, node) } });
  }, [state.hierarchy]);

  const updateNode = useCallback((key: string, patch: Partial<AssetNode>) => {
    dispatch({ type: 'SET', payload: { hierarchy: ht.updateNode(state.hierarchy, key, patch) } });
  }, [state.hierarchy]);

  const deleteNode = useCallback((key: string) => {
    dispatch({ type: 'SET', payload: { hierarchy: ht.deleteNode(state.hierarchy, key) } });
  }, [state.hierarchy]);

  const moveNode = useCallback((sourceKey: string, targetParentKey: string | null): boolean => {
    if (!ht.validateMove(state.hierarchy, sourceKey, targetParentKey).ok) return false;
    dispatch({ type: 'SET', payload: { hierarchy: ht.moveNode(state.hierarchy, sourceKey, targetParentKey) } });
    return true;
  }, [state.hierarchy]);

  const addDocument = useCallback((doc: KbDocument) => {
    dispatch({ type: 'SET', payload: { documents: [doc, ...state.documents] } });
  }, [state.documents]);

  const updateDocument = useCallback((key: string, patch: Partial<KbDocument>) => {
    dispatch({
      type: 'SET',
      payload: { documents: state.documents.map(d => d.key === key ? { ...d, ...patch } : d) },
    });
  }, [state.documents]);

  const deleteDocument = useCallback((key: string) => {
    dispatch({ type: 'SET', payload: { documents: state.documents.filter(d => d.key !== key) } });
  }, [state.documents]);

  const addQA = useCallback((entry: Omit<QAEntry, 'key'>) => {
    const newEntry: QAEntry = { ...entry, key: genId('qa') };
    dispatch({ type: 'SET', payload: { qa: [newEntry, ...state.qa] } });
  }, [state.qa]);

  const updateQA = useCallback((key: string, patch: Partial<QAEntry>) => {
    dispatch({
      type: 'SET',
      payload: { qa: state.qa.map(q => q.key === key ? { ...q, ...patch } : q) },
    });
  }, [state.qa]);

  const approveQA = useCallback((key: string) => {
    updateQA(key, { status: 'verified' as QAStatus });
  }, [updateQA]);

  const pushAlert = useCallback((alert: AlertItem) => {
    dispatch({ type: 'SET_ALERTS', payload: al.pushAlert(state.alerts, alert) });
  }, [state.alerts]);

  const pushChat = useCallback((msg: ChatMessage) => {
    dispatch({ type: 'PUSH_CHAT', payload: msg });
  }, []);

  const updateChat = useCallback((id: string, patch: Partial<ChatMessage>) => {
    dispatch({ type: 'UPDATE_CHAT', payload: { id, patch } });
  }, []);

  const setChatFeedback = useCallback((id: string, feedback: 'positive' | 'negative' | null, text?: string) => {
    const r = al.setChatFeedback(state.chatMessages, state.feedback, id, feedback, text);
    dispatch({ type: 'UPDATE_CHAT', payload: { id, patch: { feedback } } });
    dispatch({ type: 'SET', payload: { feedback: r.feedbacks } });
  }, [state.chatMessages, state.feedback]);

  const clearChat = useCallback(() => dispatch({ type: 'CLEAR_CHAT' }), []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    dispatch({ type: 'SET', payload: { settings: { ...state.settings, ...patch } } });
  }, [state.settings]);

  const addFeedback = useCallback((entry: FeedbackEntry) => {
    dispatch({ type: 'SET', payload: { feedback: al.addFeedback(state.feedback, entry) } });
  }, [state.feedback]);

  const api = useMemo<StoreApi>(() => ({
    state, hydrated, login, logout,
    updateDevice,
    addWorkOrder, updateWorkOrder,
    assignWorkOrder, startWorkOrder,
    submitVerifyWorkOrder, verifyWorkOrder, rejectVerifyWorkOrder, cancelWorkOrder,
    // P2-3 联动
    createWorkOrderFromAlert,
    linkKbToWorkOrder, unlinkKbFromWorkOrder,
    reservePartForWorkOrder, unreservePartForWorkOrder,
    appendWorkOrderActivity, setWorkOrderProgress,
    setPartPurchase, upsertPurchaseOrder, advancePurchaseStage,
    addNode, updateNode, deleteNode, moveNode,
    addDocument, updateDocument, deleteDocument, addQA, updateQA, approveQA,
    pushAlert, pushChat, updateChat, setChatFeedback, clearChat,
    setDevices,
    updateSettings, addFeedback,
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [state, hydrated]);

  return <StoreContext.Provider value={api}>{children}</StoreContext.Provider>;
};
