/**
 * 通用空状态组件。
 * 用于表格为空、列表为空、检索无结果等场景。
 */
import React from 'react';
import { Empty } from 'antd';
import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  description?: string;
  action?: React.ReactNode;
  size?: 'small' | 'default';
}

const EmptyState: React.FC<EmptyStateProps> = ({ description = '暂无数据', action, size = 'default' }) => {
  const h = size === 'small' ? 160 : 280;
  return (
    <div
      className="flex flex-col items-center justify-center text-slate-400"
      style={{ minHeight: h }}
    >
      <Empty
        image={<Inbox size={size === 'small' ? 36 : 56} className="text-slate-300 mx-auto" />}
        description={<span className="text-slate-400">{description}</span>}
      />
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
};

export default EmptyState;
