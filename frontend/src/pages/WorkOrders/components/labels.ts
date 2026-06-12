/**
 * 工单相关状态/类型/优先级的标签与色值集中管理
 * 避免在多个组件里重复定义 STATUS_LABELS / TYPE_LABELS / PRIORITY_LABELS
 */
import type { WorkOrderType, WorkOrderPriority, WorkOrderStatus } from '../../../types';

export const TYPE_LABELS: Record<WorkOrderType, string> = {
  repair: '维修', maintenance: '保养', inspection: '巡检',
};

export const PRIORITY_LABELS: Record<WorkOrderPriority, string> = {
  high: '紧急', medium: '普通', low: '低',
};

export const PRIORITY_COLORS: Record<WorkOrderPriority, string> = {
  high: 'red', medium: 'orange', low: 'blue',
};

export const STATUS_LABELS: Record<WorkOrderStatus, string> = {
  pending: '待派工',
  assigned: '已派工',
  in_progress: '进行中',
  verified: '待验收',
  closed: '已关闭',
  cancelled: '已取消',
};

export const STATUS_COLORS: Record<WorkOrderStatus, 'default' | 'processing' | 'success' | 'error'> = {
  pending: 'default',
  assigned: 'processing',
  in_progress: 'processing',
  verified: 'default',
  closed: 'success',
  cancelled: 'error',
};
