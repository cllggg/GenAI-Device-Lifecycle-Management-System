import React from 'react';
import { Tag, Tooltip } from 'antd';
import { Timer } from 'lucide-react';

function getSlaHoursLeft(deadline?: string): number | null {
  if (!deadline) return null;
  const diffMs = new Date(deadline).getTime() - Date.now();
  return Math.round(diffMs / 3_600_000);
}

interface SlaTagProps {
  deadline: string;
  showDeadline?: boolean;
}

export const SlaTag: React.FC<SlaTagProps> = ({ deadline, showDeadline }) => {
  const hoursLeft = getSlaHoursLeft(deadline);
  if (hoursLeft === null) return null;
  let color: 'red' | 'orange' | 'green' = 'green';
  let text = '';
  if (hoursLeft < 0) {
    color = 'red';
    text = `已超时 ${Math.abs(hoursLeft)}h`;
  } else if (hoursLeft < 2) {
    color = 'red';
    text = `剩 ${hoursLeft}h`;
  } else if (hoursLeft < 8) {
    color = 'orange';
    text = `剩 ${hoursLeft}h`;
  } else {
    color = 'green';
    text = `剩 ${hoursLeft}h`;
  }
  return (
    <Tooltip title={showDeadline ? `截止: ${new Date(deadline).toLocaleString('zh-CN')}` : ''}>
      <Tag color={color} className="mt-1">
        <Timer size={10} className="mr-0.5" /> {text}
      </Tag>
    </Tooltip>
  );
};
