/**
 * 全局共享类型定义。
 * 一切页面/组件都应通过这些类型契约来访问数据，避免 any 泛滥。
 */

export type DeviceStatus = 'running' | 'warning' | 'stopped' | 'maintenance';
export type HealthTrend = 'up' | 'down' | 'stable';
export type WorkOrderType = 'repair' | 'maintenance' | 'inspection';
export type WorkOrderPriority = 'high' | 'medium' | 'low';
/**
 * 工单全生命周期阶段：
 *   pending    待派工 (已创建)
 *   assigned   已派工 (已指派负责人，未开始)
 *   in_progress 进行中 (执行中)
 *   verified   已验收 (等待关闭)
 *   closed     已关闭 (终态)
 *   cancelled  已取消 (终态)
 */
export type WorkOrderStatus =
  | 'pending' | 'assigned' | 'in_progress' | 'verified' | 'closed' | 'cancelled';
export type PartStatus = 'critical' | 'warning' | 'normal';
export type PurchaseStatus = 'pending' | 'ordered' | 'arrived';
export type DocumentStatus = 'processing' | 'completed' | 'error' | 'indexed';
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
  /** 已关联派工的工单 ID（点击可跳转） */
  workOrderKey?: string;
}

export interface WorkOrder {
  id: string;
  device: string;
  title?: string;
  type: WorkOrderType;
  priority: WorkOrderPriority;
  status: WorkOrderStatus;
  /** 创建人 */
  creator?: string;
  assignee: string;
  createdTime: string;
  /** 指派时间 (status=assigned 之后) */
  assignedTime?: string;
  /** 开始执行时间 (status=in_progress 之后) */
  startedTime?: string;
  /** 实际完成时间 (待验收) */
  completedTime?: string;
  /** 验收人 */
  verifier?: string;
  /** 验收时间 */
  verifiedTime?: string;
  /** 验收意见 */
  verificationNote?: string;
  /** 关闭时间 */
  closedTime?: string;
  /** 实际维修成本 (¥) */
  costActual?: number;
  /** 实际使用备件清单 */
  partsUsed?: { partName: string; qty: number; unitPrice?: number }[];
  /** SLA 截止时间 (ISO) */
  slaDeadline?: string;
  description: string;
  resolution?: string;
  /** 取消原因 (status=cancelled) */
  cancelReason?: string;
  history?: { time: string; event: string; color?: string; operator?: string }[];
  /** P2-3 全链路联动：触发该工单的告警 key */
  relatedAlertKey?: string;
  /** P2-3 全链路联动：关联的知识库条目 (QA / Document) keys */
  relatedKbEntries?: string[];
  /** P2-3 全链路联动：预留的备件清单 */
  reservedParts?: { partKey: string; partName: string; qty: number; unitPrice?: number }[];
  /** P4-2 协同工单：评论/活动动态 */
  activities?: WorkOrderActivity[];
  /** 进度 0-100, 兼容 DemoScript 等临时演示场景 */
  progress?: number;
}

/**
 * 协同工单活动 (评论 / @提醒 / 状态变更 / 进度更新)
 */
export interface WorkOrderActivity {
  id: string;
  /** 时间 */
  time: string;
  /** 触发人 */
  actor: string;
  /** 类型 */
  type: 'comment' | 'mention' | 'status' | 'progress' | 'attachment' | 'system';
  /** 内容 (评论正文 / 状态说明 / 进度百分比) */
  content: string;
  /** @提醒对象 */
  mentionedTo?: string[];
  /** 进度百分比 (0-100), 仅 type=progress */
  progress?: number;
  /** 附件 (mock 名称) */
  attachment?: { name: string; size: string };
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
  /** P3-2 采购全流程追踪 */
  purchaseOrder?: PurchaseOrder;
}

export type PurchaseStage = 'draft' | 'approved' | 'submitted' | 'confirmed' | 'shipping' | 'arrived' | 'rejected';

export interface PurchaseEvent {
  time: string;
  stage: PurchaseStage;
  operator?: string;
  note?: string;
}

export interface PurchaseOrder {
  /** ERP 订单号 (例如 PO-2026-0001) */
  orderNo: string;
  qty: number;
  unitPrice: number;
  totalAmount: number;
  /** 预计到货日期 */
  expectedArrival: string;
  currentStage: PurchaseStage;
  /** 各阶段事件流 (用于时间轴) */
  timeline: PurchaseEvent[];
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
  author?: string;
  updatedAt?: string;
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
  /** 审核人 */
  reviewer?: string;
  /** 审核时间 */
  reviewedAt?: string;
  /** 驳回原因 (status=rejected) */
  rejectionReason?: string;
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
  /** 触控模式：按钮/菜单放大至 48px，适合平板和车间大屏 */
  touchMode?: boolean;
  /** 侧边栏默认折叠 */
  sidebarCollapsed?: boolean;
  /** P11-1: 实时仿真开关 (默认 true, 演示模式) */
  simulationEnabled?: boolean;
}

export interface AuthUser {
  username: string;
  name: string;
  role: UserRole;
  loginTime: number;
}
