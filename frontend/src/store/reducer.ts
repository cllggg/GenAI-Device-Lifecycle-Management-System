/**
 * 抽离的 store reducer (Step 2.2)
 *
 * 原本写在 store/index.tsx 内的 switch/case, 单独拆出, 便于:
 *  - 单元测试 (直接调用 reducer, 无需 React 环境)
 *  - 类型独立维护, 不会污染 Provider
 *  - 后续若引入 zustand / redux 工具, 这层 reducer 是兼容的
 */
import type {
  Device, WorkOrder, SparePart, KbDocument, QAEntry,
  AssetNode, AppSettings, AuthUser, ChatMessage, FeedbackEntry,
  LineStat, AlertItem,
} from '../types';
import { SEED_CHAT_MESSAGES } from '../mocks';

/** 需要被持久化到 IndexedDB / localStorage 的字段 */
export interface PersistShape {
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

/** 完整运行时 State (PersistShape + 内存态) */
export interface State extends PersistShape {
  /** 实时告警列表, 每次重置 (不持久化) */
  alerts: AlertItem[];
  /** 产线统计, 每次重置 (不持久化) */
  lineStats: LineStat[];
  /** 当前会话聊天记录, 每次重置 (不持久化) */
  chatMessages: ChatMessage[];
}

/** 全部 reducer action 类型 */
export type Action =
  | { type: 'HYDRATE'; payload: State }
  | { type: 'SET'; payload: Partial<PersistShape> }
  | { type: 'SET_ALERTS'; payload: AlertItem[] }
  | { type: 'ADD_ALERT'; payload: AlertItem }
  | { type: 'PUSH_CHAT'; payload: ChatMessage }
  | { type: 'UPDATE_CHAT'; payload: { id: string; patch: Partial<ChatMessage> } }
  | { type: 'CLEAR_CHAT' }
  | { type: 'ADD_FEEDBACK'; payload: FeedbackEntry };

/** 实时告警保留条数上限, 避免内存膨胀 */
const ALERT_LIMIT = 50;

/** 纯函数 reducer: 接收旧 state + action, 返回新 state (不可变) */
export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'HYDRATE':
      return { ...state, ...action.payload };
    case 'SET':
      return { ...state, ...action.payload };
    case 'SET_ALERTS':
      return { ...state, alerts: action.payload };
    case 'ADD_ALERT':
      return { ...state, alerts: [action.payload, ...state.alerts].slice(0, ALERT_LIMIT) };
    case 'PUSH_CHAT':
      return { ...state, chatMessages: [...state.chatMessages, action.payload] };
    case 'UPDATE_CHAT':
      return {
        ...state,
        chatMessages: state.chatMessages.map(m =>
          m.id === action.payload.id ? { ...m, ...action.payload.patch } : m,
        ),
      };
    case 'CLEAR_CHAT':
      return { ...state, chatMessages: SEED_CHAT_MESSAGES };
    case 'ADD_FEEDBACK':
      return { ...state, feedback: [action.payload, ...state.feedback] };
    default:
      return state;
  }
}
