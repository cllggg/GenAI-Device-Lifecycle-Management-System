import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { WorkOrderHistory } from './WorkOrderHistory';
import type { WorkOrder } from '../../../types';

const makeOrder = (history: WorkOrder['history'] = []): WorkOrder => ({
  id: 'WO-1',
  type: 'repair',
  priority: 'high',
  status: 'in_progress',
  device: 'M-001',
  assignee: '张三',
  description: '测试',
  createdTime: '2025-01-01 10:00:00',
  history,
} as WorkOrder);

const wrap = (ui: React.ReactElement) => render(<div>{ui}</div>);

describe('WorkOrderHistory', () => {
  it('空历史: 显示 暂无历史记录', () => {
    wrap(<WorkOrderHistory order={makeOrder([])} />);
    expect(screen.getByText('暂无历史记录')).toBeInTheDocument();
  });

  it('history 字段缺失: 显示 暂无历史记录', () => {
    wrap(<WorkOrderHistory order={makeOrder(undefined as unknown as [])} />);
    expect(screen.getByText('暂无历史记录')).toBeInTheDocument();
  });

  it('有历史: 渲染 event + time + operator', () => {
    wrap(
      <WorkOrderHistory
        order={makeOrder([
          { event: '工单创建', time: '2025-01-01 10:00', operator: '系统', color: 'blue' },
          { event: '派工给张三', time: '2025-01-01 10:05', operator: '管理员', color: 'green' },
        ])}
      />,
    );
    expect(screen.getByText('工单创建')).toBeInTheDocument();
    expect(screen.getByText('派工给张三')).toBeInTheDocument();
    expect(screen.getByText('2025-01-01 10:00')).toBeInTheDocument();
    expect(screen.getByText('操作人: 系统')).toBeInTheDocument();
    expect(screen.getByText('操作人: 管理员')).toBeInTheDocument();
  });

  it('无 operator 时: 不显示 操作人 文本', () => {
    wrap(
      <WorkOrderHistory
        order={makeOrder([{ event: '创建', time: '2025-01-01 10:00' }])}
      />,
    );
    expect(screen.getByText('创建')).toBeInTheDocument();
    expect(screen.queryByText(/操作人/)).toBeNull();
  });
});
