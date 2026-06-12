/**
 * 权限 Hook (与组件解耦, 让 CanAccess 组件文件只剩 component export)
 */
import { useCurrentUser } from '../hooks/useAuth';
import {
  hasPermission, hasAnyPermission, hasAllPermissions,
  type Permission,
} from './permissions';

export function usePermission(perm: Permission): boolean {
  const auth = useCurrentUser();
  return hasPermission(auth?.role, perm);
}

export function useAnyPermission(perms: Permission[]): boolean {
  const auth = useCurrentUser();
  return hasAnyPermission(auth?.role, perms);
}

export function useAllPermissions(perms: Permission[]): boolean {
  const auth = useCurrentUser();
  return hasAllPermissions(auth?.role, perms);
}
