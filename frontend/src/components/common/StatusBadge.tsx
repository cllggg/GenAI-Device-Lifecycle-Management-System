/**
 * 通用状态徽标：根据状态值返回颜色 + 文案映射。
 * 统一设备/工单/备件等多场景状态展示。
 */
import React from 'react';
import { Tag, Badge } from 'antd';

type Variant = 'tag' | 'badge';

interface StatusBadgeProps {
  /** 内部枚举值 */
  value: string;
  /** 显示模式 */
  variant?: Variant;
  /** 状态 -> { color, text } 的映射 */
  map: Record<string, { color: string; text: string }>;
}

const StatusBadge: React.FC<StatusBadgeProps> = ({ value, variant = 'tag', map }) => {
  const config = map[value] || { color: 'default', text: value };
  if (variant === 'badge') {
    return <Badge status={config.color as 'default' | 'processing' | 'success' | 'error' | 'warning'} text={config.text} />;
  }
  return <Tag color={config.color}>{config.text}</Tag>;
};

export default StatusBadge;
