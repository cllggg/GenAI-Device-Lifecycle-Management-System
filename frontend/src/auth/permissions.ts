/**
 * RBAC 权限模型 (前端实现版)
 * 与设计文档 §2.1「数据主权优先:RBAC权限管控」对齐
 * 4 种角色 + 路由级 + 按钮级 + 数据级
 */
import type { UserRole } from '../types';

export type Permission =
  // 设备
  | 'device:view'
  | 'device:edit'
  | 'device:delete'
  | 'device:control'    // 远程控制/停机/参数下发
  // 工单
  | 'workorder:view'
  | 'workorder:create'
  | 'workorder:assign'
  | 'workorder:execute'
  | 'workorder:approve'
  | 'workorder:close'
  // 备件
  | 'sparepart:view'
  | 'sparepart:purchase'   // 批准采购
  // 健康
  | 'health:view'
  | 'health:export'
  // 知识库
  | 'kb:view'
  | 'kb:upload'
  | 'kb:approve'
  // AI
  | 'ai:chat'
  | 'ai:advisor'
  | 'ai:settings'          // 模型/温度/Top-K 等
  // 资产层级
  | 'hierarchy:view'
  | 'hierarchy:edit'
  // 维保计划
  | 'maintenance:view'
  | 'maintenance:edit'
  // 巡检
  | 'inspection:view'
  | 'inspection:submit'
  // 系统
  | 'settings:view'
  | 'settings:edit'
  | 'settings:security'    // 安全/审计/密钥
  | 'audit:view';          // 审计日志

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  admin: [
    'device:view', 'device:edit', 'device:delete', 'device:control',
    'workorder:view', 'workorder:create', 'workorder:assign', 'workorder:execute', 'workorder:approve', 'workorder:close',
    'sparepart:view', 'sparepart:purchase',
    'health:view', 'health:export',
    'kb:view', 'kb:upload', 'kb:approve',
    'ai:chat', 'ai:advisor', 'ai:settings',
    'hierarchy:view', 'hierarchy:edit',
    'maintenance:view', 'maintenance:edit',
    'inspection:view', 'inspection:submit',
    'settings:view', 'settings:edit', 'settings:security', 'audit:view',
  ],
  engineer: [
    'device:view', 'device:edit',
    'workorder:view', 'workorder:create', 'workorder:assign', 'workorder:execute', 'workorder:close',
    'sparepart:view',
    'health:view', 'health:export',
    'kb:view', 'kb:upload',
    'ai:chat', 'ai:advisor', 'ai:settings',
    'hierarchy:view',
    'maintenance:view', 'maintenance:edit',
    'inspection:view', 'inspection:submit',
    'settings:view',
  ],
  operator: [
    'device:view',
    'workorder:view', 'workorder:execute',
    'sparepart:view',
    'health:view',
    'kb:view',
    'ai:chat',
    'maintenance:view',
    'inspection:view', 'inspection:submit',
    'settings:view',
  ],
  viewer: [
    'device:view',
    'workorder:view',
    'sparepart:view',
    'health:view',
    'kb:view',
    'maintenance:view',
    'inspection:view',
    'settings:view',
  ],
};

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: '系统管理员',
  engineer: '运维工程师',
  operator: '车间操作员',
  viewer: '访客/观摩',
};

export const ROLE_COLORS: Record<UserRole, string> = {
  admin: 'red',
  engineer: 'blue',
  operator: 'green',
  viewer: 'default',
};

export function hasPermission(role: UserRole | undefined | null, perm: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.includes(perm) ?? false;
}

export function hasAnyPermission(role: UserRole | undefined | null, perms: Permission[]): boolean {
  return perms.some(p => hasPermission(role, p));
}

export function hasAllPermissions(role: UserRole | undefined | null, perms: Permission[]): boolean {
  return perms.every(p => hasPermission(role, p));
}

/** 路由级权限映射:某路由需要的最低权限 */
export const ROUTE_PERMISSIONS: Record<string, Permission> = {
  '/dashboard': 'device:view',
  '/cycle-time': 'device:view',
  '/oee': 'device:view',
  '/hierarchy': 'hierarchy:view',
  '/asset-monitor': 'device:view',
  '/health-overview': 'health:view',
  '/spare-parts': 'sparepart:view',
  '/reliability': 'health:view',
  '/inspection': 'inspection:view',
  '/ai-advisor': 'ai:advisor',
  '/maintenance-schedule': 'maintenance:view',
  '/work-orders': 'workorder:view',
  '/knowledge-base': 'kb:view',
  '/knowledge-graph': 'kb:view',
  '/remote-assist': 'device:view',
  '/settings': 'settings:view',
  '/help': 'device:view',
};
