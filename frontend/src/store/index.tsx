/**
 * 全局应用 Store。
 * - 用 React Context + useReducer 实现，零外部依赖
 * - localStorage 自动持久化（白名单 slice 持久化，避免每次写入大量瞬时状态）
 * - 提供细分 setter Hooks，便于组件按需订阅，避免无谓 re-render
 */
import React, { createContext, useContext, useEffect, useReducer, useMemo, useCallback } from 'react';
import type {
  Device, WorkOrder, SparePart, KbDocument, QAEntry,
  AssetNode, AppSettings, AuthUser, ChatMessage, FeedbackEntry,
  LineStat, AlertItem, PurchaseStatus, QAStatus,
} from '../types';
import {
  SEED_DEVICES, SEED_WORK_ORDERS, SEED_PARTS, SEED_DOCUMENTS, SEED_QA,
  SEED_HIERARCHY, SEED_SETTINGS, SEED_CHAT_MESSAGES, SEED_FEEDBACK,
  SEED_LINE_STATS, SEED_ALERTS,
} from '../mocks';

const STORAGE_KEY = 'genai-elm-store-v1';

interface PersistShape {
  devices: Device[];
  workOrders: WorkOrder[];
  parts: SparePart[];
  documents: KbDocument[];
  qa: QAEntry[];
  hierarchy: AssetNode[];
  settings: AppSettings;
  feedback: FeedbackEntry[];
  auth: AuthUser | null;
}

interface State extends PersistShape {
  alerts: AlertItem[];
  lineStats: LineStat[];
  chatMessages: ChatMessage[];
}

type Action =
  | { type: 'SET'; payload: Partial<PersistShape> }
  | { type: 'SET_ALERTS'; payload: AlertItem[] }
  | { type: 'ADD_ALERT'; payload: AlertItem }
  | { type: 'PUSH_CHAT'; payload: ChatMessage }
  | { type: 'UPDATE_CHAT'; payload: { id: string; patch: Partial<ChatMessage> } }
  | { type: 'CLEAR_CHAT' }
  | { type: 'ADD_FEEDBACK'; payload: FeedbackEntry }
  | { type: 'HYDRATE'; payload: State };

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
  chatMessages: SEED_CHAT_MESSAGES,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'HYDRATE':
      return { ...state, ...action.payload };
    case 'SET':
      return { ...state, ...action.payload };
    case 'SET_ALERTS':
      return { ...state, alerts: action.payload };
    case 'ADD_ALERT':
      return { ...state, alerts: [action.payload, ...state.alerts].slice(0, 50) };
    case 'PUSH_CHAT':
      return { ...state, chatMessages: [...state.chatMessages, action.payload] };
    case 'UPDATE_CHAT':
      return {
        ...state,
        chatMessages: state.chatMessages.map(m => m.id === action.payload.id ? { ...m, ...action.payload.patch } : m),
      };
    case 'CLEAR_CHAT':
      return { ...state, chatMessages: SEED_CHAT_MESSAGES };
    case 'ADD_FEEDBACK':
      return { ...state, feedback: [action.payload, ...state.feedback] };
    default:
      return state;
  }
}

// 持久化：从 state 中抽出需要写入 localStorage 的字段
function pickPersist(state: State): PersistShape {
  return {
    devices: state.devices,
    workOrders: state.workOrders,
    parts: state.parts,
    documents: state.documents,
    qa: state.qa,
    hierarchy: state.hierarchy,
    settings: state.settings,
    feedback: state.feedback,
    auth: state.auth,
  };
}

function loadFromStorage(): State {
  if (typeof window === 'undefined') return initialState;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialState;
    const parsed = JSON.parse(raw) as Partial<PersistShape>;
    return { ...initialState, ...parsed };
  } catch {
    return initialState;
  }
}

interface StoreApi {
  state: State;
  // Auth
  login: (username: string, password: string) => boolean;
  logout: () => void;
  // Devices
  updateDevice: (id: string, patch: Partial<Device>) => void;
  // WorkOrders
  addWorkOrder: (order: Omit<WorkOrder, 'id' | 'createdTime'>) => WorkOrder;
  updateWorkOrder: (id: string, patch: Partial<WorkOrder>) => void;
  // Parts
  setPartPurchase: (key: string, status: PurchaseStatus) => void;
  // Hierarchy
  addNode: (parentKey: string | null, node: AssetNode) => void;
  updateNode: (key: string, patch: Partial<AssetNode>) => void;
  deleteNode: (key: string) => void;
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
  // Settings
  updateSettings: (patch: Partial<AppSettings>) => void;
  // Feedback log
  addFeedback: (entry: FeedbackEntry) => void;
}

const StoreContext = createContext<StoreApi | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(reducer, undefined, loadFromStorage);

  // 自动持久化
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(pickPersist(state)));
    } catch {
      // 忽略 quota 错误
    }
  }, [state.devices, state.workOrders, state.parts, state.documents, state.qa,
      state.hierarchy, state.settings, state.feedback, state.auth]);

  const login = useCallback((username: string, password: string) => {
    // Demo 登录：用户名非空 + 密码至少 4 位
    if (!username.trim() || password.length < 4) return false;
    const u = username.trim().toLowerCase();
    // 角色映射：admin/engineer/operator (用户名中包含关键字)
    let role: 'admin' | 'engineer' | 'operator' = 'engineer';
    if (u.includes('admin') || u.includes('管理')) role = 'admin';
    else if (u.includes('op') || u.includes('操作') || u.includes('worker')) role = 'operator';
    const roleNames: Record<string, string> = {
      admin: '系统管理员',
      engineer: '运维工程师',
      operator: '车间操作员',
    };
    dispatch({
      type: 'SET',
      payload: {
        auth: {
          username: u,
          name: roleNames[role] + (u.match(/\d+/) ? ' ' + u.match(/\d+/)![0] : ''),
          role,
          loginTime: Date.now(),
        },
      },
    });
    return true;
  }, []);

  const logout = useCallback(() => {
    dispatch({ type: 'SET', payload: { auth: null } });
  }, []);

  const updateDevice = useCallback((id: string, patch: Partial<Device>) => {
    dispatch({
      type: 'SET',
      payload: { devices: state.devices.map(d => d.id === id ? { ...d, ...patch } : d) },
    });
  }, [state.devices]);

  const addWorkOrder = useCallback((order: Omit<WorkOrder, 'id' | 'createdTime'>) => {
    const newOrder: WorkOrder = {
      ...order,
      id: `WO-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(state.workOrders.length + 1).padStart(2, '0')}`,
      createdTime: new Date().toISOString().replace('T', ' ').slice(0, 16),
    };
    dispatch({ type: 'SET', payload: { workOrders: [newOrder, ...state.workOrders] } });
    return newOrder;
  }, [state.workOrders]);

  const updateWorkOrder = useCallback((id: string, patch: Partial<WorkOrder>) => {
    dispatch({
      type: 'SET',
      payload: { workOrders: state.workOrders.map(w => w.id === id ? { ...w, ...patch } : w) },
    });
  }, [state.workOrders]);

  const setPartPurchase = useCallback((key: string, status: PurchaseStatus) => {
    dispatch({
      type: 'SET',
      payload: { parts: state.parts.map(p => p.key === key ? { ...p, purchase: status } : p) },
    });
  }, [state.parts]);

  const addNode = useCallback((parentKey: string | null, node: AssetNode) => {
    if (!parentKey) {
      dispatch({ type: 'SET', payload: { hierarchy: [...state.hierarchy, { ...node, children: [] }] } });
      return;
    }
    const insert = (nodes: AssetNode[]): AssetNode[] => nodes.map(n => {
      if (n.key === parentKey) {
        return { ...n, children: [...(n.children || []), { ...node, children: [] }] };
      }
      if (n.children) return { ...n, children: insert(n.children) };
      return n;
    });
    dispatch({ type: 'SET', payload: { hierarchy: insert(state.hierarchy) } });
  }, [state.hierarchy]);

  const updateNode = useCallback((key: string, patch: Partial<AssetNode>) => {
    const update = (nodes: AssetNode[]): AssetNode[] => nodes.map(n => {
      if (n.key === key) return { ...n, ...patch };
      if (n.children) return { ...n, children: update(n.children) };
      return n;
    });
    dispatch({ type: 'SET', payload: { hierarchy: update(state.hierarchy) } });
  }, [state.hierarchy]);

  const deleteNode = useCallback((key: string) => {
    const remove = (nodes: AssetNode[]): AssetNode[] =>
      nodes.filter(n => n.key !== key).map(n => n.children ? { ...n, children: remove(n.children) } : n);
    dispatch({ type: 'SET', payload: { hierarchy: remove(state.hierarchy) } });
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
    const newEntry: QAEntry = { ...entry, key: `qa-${Date.now()}` };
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
    dispatch({ type: 'ADD_ALERT', payload: alert });
  }, []);

  const pushChat = useCallback((msg: ChatMessage) => {
    dispatch({ type: 'PUSH_CHAT', payload: msg });
  }, []);

  const updateChat = useCallback((id: string, patch: Partial<ChatMessage>) => {
    dispatch({ type: 'UPDATE_CHAT', payload: { id, patch } });
  }, []);

  const setChatFeedback = useCallback((id: string, feedback: 'positive' | 'negative' | null, text?: string) => {
    dispatch({ type: 'UPDATE_CHAT', payload: { id, patch: { feedback } } });
    if (text !== undefined) {
      dispatch({ type: 'ADD_FEEDBACK', payload: { messageId: id, text, timestamp: Date.now() } });
    }
  }, []);

  const clearChat = useCallback(() => dispatch({ type: 'CLEAR_CHAT' }), []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    dispatch({ type: 'SET', payload: { settings: { ...state.settings, ...patch } } });
  }, [state.settings]);

  const addFeedback = useCallback((entry: FeedbackEntry) => {
    dispatch({ type: 'ADD_FEEDBACK', payload: entry });
  }, []);

  const api = useMemo<StoreApi>(() => ({
    state, login, logout,
    updateDevice, addWorkOrder, updateWorkOrder,
    setPartPurchase,
    addNode, updateNode, deleteNode,
    addDocument, updateDocument, deleteDocument, addQA, updateQA, approveQA,
    pushAlert, pushChat, updateChat, setChatFeedback, clearChat,
    updateSettings, addFeedback,
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [state]);

  return <StoreContext.Provider value={api}>{children}</StoreContext.Provider>;
};

export function useStore(): StoreApi {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore 必须在 StoreProvider 内使用');
  return ctx;
}

// 细分选择器：避免无关 state 变更触发 re-render
export function useDevices() { return useStore().state.devices; }
export function useWorkOrders() { return useStore().state.workOrders; }
export function useParts() { return useStore().state.parts; }
export function useDocuments() { return useStore().state.documents; }
export function useQA() { return useStore().state.qa; }
export function useHierarchy() { return useStore().state.hierarchy; }
export function useSettings() { return useStore().state.settings; }
export function useAuth() { return useStore().state.auth; }
export function useAlerts() { return useStore().state.alerts; }
export function useChatMessages() { return useStore().state.chatMessages; }
export function useFeedbackLog() { return useStore().state.feedback; }
