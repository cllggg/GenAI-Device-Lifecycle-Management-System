/**
 * RBAC 守卫组件
 */
import React from 'react';
import { Tooltip } from 'antd';
import { Lock } from 'lucide-react';
import { useCurrentUser } from '../hooks/useAuth';
import {
  hasPermission, hasAnyPermission, hasAllPermissions,
  type Permission,
} from './permissions';

/** 有权限才渲染子节点;无权限可选择禁用、隐藏或显示锁定占位 */
interface CanAccessProps {
  perm?: Permission;
  anyOf?: Permission[];
  allOf?: Permission[];
  /** 'hide' = 无权限不渲染; 'disable' = 渲染但带锁; 'placeholder' = 渲染灰色占位 */
  fallback?: 'hide' | 'disable' | 'placeholder';
  children: React.ReactNode;
}

export const CanAccess: React.FC<CanAccessProps> = ({ perm, anyOf, allOf, fallback = 'hide', children }) => {
  const auth = useCurrentUser();
  const role = auth?.role;
  const allowed = (() => {
    if (perm) return hasPermission(role, perm);
    if (anyOf) return hasAnyPermission(role, anyOf);
    if (allOf) return hasAllPermissions(role, allOf);
    return true;
  })();
  if (allowed) return <>{children}</>;
  if (fallback === 'hide') return null;
  if (fallback === 'placeholder') {
    return (
      <Tooltip title="无访问权限">
        <span className="inline-flex items-center gap-1 opacity-40 cursor-not-allowed select-none">
          <Lock size={12} />
          <span>{children}</span>
        </span>
      </Tooltip>
    );
  }
  // disable
  return (
    <Tooltip title="无访问权限">
      <span className="inline-flex items-center opacity-50 cursor-not-allowed pointer-events-none">
        {children}
      </span>
    </Tooltip>
  );
};
