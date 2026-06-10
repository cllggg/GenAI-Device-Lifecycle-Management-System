/**
 * 全局共享类型定义。
 * 一切页面/组件都应通过这些类型契约来访问数据，避免 any 泛滥。
 */

export type DeviceStatus = 'running' | 'warning' | 'stopped' | 'maintenance';
export type HealthTrend = 'up' | 'down' | 'stable';
export type WorkOrderType = 'repair' | 'maintenance' | 'inspection';
export type WorkOrderPriority = 'high' | 'medium' | 'low';
export type WorkOrderStatus = 'pending' | 'in_progress' | 'completed';
export type PartStatus = 'critical' | 'warning' | 'normal';
export type PurchaseStatus = 'pending' | 'ordered' | 'arrived';
export type DocumentStatus = 'processing' | 'completed' | 'error';
export type QAStatus = 'verified' | 'pending' | 'rejected';
export type AlertLevel = 'critical' | 'warning' | 'info';
export type NodeType = 'workshop' | 'line' | 'category' | 'device';
export type FeedbackType = 'positive' | 'negative' | null;
export type UserRole = 'admin' | 'engineer' | 'operator' | 'viewer';

export interface AssetNode {
  key: string;
  title: string;
  type: NodeType;
  parentKey?: string;
  meta?: {
    model?: string;
    location?: string;
    healthModelWebhook?: string;
  };
  children?: AssetNode[];
}

export interface HealthDimensions {
  /** 主轴单元 (振动/温度) */
  spindle: number;
  /** 伺服系统 */
  servo: number;
  /** 液压气动 */
  hydraulics: number;
  /** 润滑冷却 */
  lubrication: number;
  /** 电气控制 */
  electrical: number;
}

export interface RealtimeMetric {
  /** 当前主轴振动 (mm/s) */
  vibration: number;
  /** 主轴温度 (°C) */
  temperature: number;
  /** 主轴负载 (%) */
  load: number;
  /** 电流 (A) */
  current: number;
  /** 实时功率 (kW) */
  powerKw: number;
}

export interface Device {
  id: string;                 // 业务编号，如 CNC-001
  name: string;
  model: string;
  workshop: string;
  line: string;
  category: string;
  location: string;
  status: DeviceStatus;
  healthScore: number;
  healthTrend: HealthTrend;
  healthDimensions?: HealthDimensions;
  realtime?: RealtimeMetric;
  /** 安全阈值：温度上限、振动上限等 */
  thresholds?: {
    temperatureMax: number;
    vibrationMax: number;
    loadMax: number;
  };
  /** 设备小时单价 (¥/h)，用于估算停机损失 */
  hourlyCost?: number;
  lastMaintenance: string;    // ISO date
  image: string;
  prediction?: string;        // AI 预测备注
}

export interface LineStat {
  line: string;
  avgHealth: number;
  total: number;
  warnings: number;
}

export interface AlertItem {
  key: string;
  time: string;
  device: string;
  message: string;
  level: AlertLevel;
}

export interface WorkOrder {
  id: string;
  device: string;
  type: WorkOrderType;
  priority: WorkOrderPriority;
  status: WorkOrderStatus;
  assignee: string;
  createdTime: string;
  description: string;
  resolution?: string;
  history?: { time: string; event: string; color?: string }[];
}

export interface SparePart {
  key: string;
  partName: string;
  device: string;
  remainingLife: string;
  status: PartStatus;
  stock: number;
  price: string;
  supplier: string;
  purchase?: PurchaseStatus;
  suggestedQty?: number;
  estimatedTotal?: string;
}

export interface KbDocument {
  key: string;
  name: string;
  type: string;
  size: string;
  uploadTime: string;
  status: DocumentStatus;
  progress: number;
  vectors: number;
}

export interface QAEntry {
  key: string;
  question: string;
  answer: string;
  source: string;
  category: string;
  confidence: number;
  status: QAStatus;
  /** 补充描述/提问人/时间（来自提交表单） */
  description?: string;
  asker?: string;
  updatedAt?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  isStreaming?: boolean;
  citations?: { id: string; title: string; page?: string; text?: string }[];
  feedback?: FeedbackType;
}

export interface FeedbackEntry {
  messageId: string;
  text: string;
  timestamp: number;
}

export interface AppSettings {
  language: 'zh-CN' | 'en-US' | 'ja-JP';
  theme: 'light' | 'dark';
  refreshRate: '1s' | '5s' | '30s';
  model: string;
  temperature: number;
  topK: number;
  apiBase: string;
  autoCreateWorkOrder: boolean;
  realtimeMultimodal: boolean;
  quietHours: string[];
  notifyChannels: { level: AlertLevel; app: boolean; email: boolean; sms: boolean }[];
}

export interface AuthUser {
  username: string;
  name: string;
  role: UserRole;
  loginTime: number;
}
