import React from 'react';
import { Input, Select, Tag, Space } from 'antd';
import { Filter } from 'lucide-react';
import type { WorkOrderStatus } from '../../../types';

const STATUS_LABELS: Record<WorkOrderStatus, string> = {
  pending: '待派工', assigned: '已派工', in_progress: '进行中',
  verified: '待验收', closed: '已关闭', cancelled: '已取消',
};

interface WorkOrderFiltersProps {
  searchText: string;
  onSearchChange: (v: string) => void;
  filterStatus: WorkOrderStatus | null;
  onFilterStatusChange: (v: WorkOrderStatus | null) => void;
  stats: {
    assigned: number;
    inProgress: number;
    verified: number;
    urgent: number;
  };
}

export const WorkOrderFilters: React.FC<WorkOrderFiltersProps> = ({
  searchText, onSearchChange,
  filterStatus, onFilterStatusChange,
  stats,
}) => (
  <div className="bg-surface rounded-lg p-4 shadow-sm border border-border flex flex-wrap gap-4 items-center">
    <Input
      prefix={<Filter size={16} />}
      placeholder="搜索工单编号 / 设备 / 描述..."
      className="max-w-xs"
      value={searchText}
      onChange={(e) => onSearchChange(e.target.value)}
      allowClear
    />
    <Select
      placeholder="筛选状态"
      allowClear
      style={{ width: 140 }}
      value={filterStatus}
      onChange={(v) => onFilterStatusChange(v ?? null)}
      options={Object.entries(STATUS_LABELS).map(([v, l]) => ({ value: v, label: l }))}
    />
    <div className="flex-1" />
    <Space wrap>
      <Tag color="cyan">已派工: {stats.assigned}</Tag>
      <Tag color="processing">进行中: {stats.inProgress}</Tag>
      <Tag color="gold">待验收: {stats.verified}</Tag>
      <Tag color="error">紧急: {stats.urgent}</Tag>
    </Space>
  </div>
);
