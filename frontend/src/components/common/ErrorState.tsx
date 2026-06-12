/**
 * 通用错误状态组件。
 * 用于数据加载失败、权限不足、服务不可用等场景。
 */
import React from 'react';
import { Button } from 'antd';
import { AlertTriangle, RefreshCw, Lock, ServerCrash, WifiOff } from 'lucide-react';

export type ErrorType = 'network' | 'server' | 'permission' | 'not_found' | 'unknown';

interface ErrorStateProps {
  type?: ErrorType;
  title?: string;
  description?: string;
  onRetry?: () => void;
  size?: 'small' | 'default';
}

const TYPE_MAP: Record<ErrorType, { icon: React.ReactNode; defaultTitle: string; defaultDesc: string; color: string }> = {
  network: {
    icon: <WifiOff size={48} />,
    defaultTitle: '网络连接异常',
    defaultDesc: '请检查您的网络连接，或稍后再试',
    color: 'text-amber-500',
  },
  server: {
    icon: <ServerCrash size={48} />,
    defaultTitle: '服务暂不可用',
    defaultDesc: '服务器开了小差，请稍后重试',
    color: 'text-red-500',
  },
  permission: {
    icon: <Lock size={48} />,
    defaultTitle: '权限不足',
    defaultDesc: '您没有权限访问此内容，请联系管理员',
    color: 'text-slate-400',
  },
  not_found: {
    icon: <AlertTriangle size={48} />,
    defaultTitle: '内容不存在',
    defaultDesc: '您要查找的内容已被删除或不存在',
    color: 'text-slate-400',
  },
  unknown: {
    icon: <AlertTriangle size={48} />,
    defaultTitle: '出错了',
    defaultDesc: '页面遇到了一些问题，请刷新重试',
    color: 'text-amber-500',
  },
};

const ErrorState: React.FC<ErrorStateProps> = ({
  type = 'unknown',
  title,
  description,
  onRetry,
  size = 'default',
}) => {
  const cfg = TYPE_MAP[type];
  const h = size === 'small' ? 160 : 280;
  return (
    <div
      className="flex flex-col items-center justify-center text-slate-400"
      style={{ minHeight: h }}
    >
      <div className={cfg.color}>{cfg.icon}</div>
      <div className="mt-3 text-base font-medium text-slate-700">{title || cfg.defaultTitle}</div>
      <div className="mt-1 text-sm text-slate-400">{description || cfg.defaultDesc}</div>
      {onRetry && (
        <Button
          type="primary"
          ghost
          icon={<RefreshCw size={14} />}
          className="mt-4"
          onClick={onRetry}
        >
          重试
        </Button>
      )}
    </div>
  );
};

export default ErrorState;
