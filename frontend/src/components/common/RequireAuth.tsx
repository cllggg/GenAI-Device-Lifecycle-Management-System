import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Result, Button, Spin } from 'antd';
import { Lock } from 'lucide-react';
import { useStore } from '../../store/selectors';
import { useCurrentUser } from '../../hooks/useAuth';
import { hasPermission, ROUTE_PERMISSIONS, type Permission } from '../../auth/permissions';

interface Props {
  children: React.ReactNode;
  /** 可选:覆盖默认路由权限 */
  perm?: Permission;
}

const RequireAuth: React.FC<Props> = ({ children, perm }) => {
  const auth = useCurrentUser();
  const hydrated = useStore().hydrated;
  const location = useLocation();

  // 等 store hydrate 完, 避免刷新已登录用户被瞬间踢去 /login
  if (!hydrated) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 p-12" role="status" aria-live="polite">
        <Spin size="large" />
        <span className="text-slate-500 text-sm">正在恢复登录状态…</span>
      </div>
    );
  }

  if (!auth) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // 确定本路由所需权限
  const path = location.pathname.startsWith('/devices/')
    ? '/asset-monitor'
    : location.pathname;
  const required = perm ?? ROUTE_PERMISSIONS[path];

  if (required && !hasPermission(auth.role, required)) {
    return (
      <div className="flex items-center justify-center h-full p-12">
        <Result
          icon={<Lock size={64} className="text-slate-300" />}
          status="403"
          title="无访问权限"
          subTitle={`您的角色「${auth.role}」无权访问该页面,缺少权限: ${required}`}
          extra={
            <Button type="primary" onClick={() => window.history.back()}>
              返回上一页
            </Button>
          }
        />
      </div>
    );
  }

  return <>{children}</>;
};

export default RequireAuth;
