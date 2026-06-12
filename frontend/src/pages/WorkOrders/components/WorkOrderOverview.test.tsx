import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { WorkOrderOverview } from './WorkOrderOverview';
import type { WorkOrder } from '../../../types';
import { LIFECYCLE_STEPS } from './lifecycleSteps';

const makeOrder = (overrides: Partial<WorkOrder> = {}): WorkOrder => ({
  id: 'WO-100',
  type: 'repair',
  priority: 'high',
  status: 'in_progress',
  device: 'M-001',
  assignee: '张三',
  description: '电机异响',
  createdTime: '2025-01-01 10:00:00',
  history: [],
  ...overrides,
} as WorkOrder);

const wrap = (ui: React.ReactElement) => render(<div>{ui}</div>);

describe('WorkOrderOverview', () => {
  it('cancelled 状态: 显示 取消提示', () => {
    wrap(
      <WorkOrderOverview
        order={makeOrder({ status: 'cancelled', cancelReason: '重复工单' })}
        currentStepIndex={-1}
      />,
    );
    expect(screen.getByText('工单已取消')).toBeInTheDocument();
    expect(screen.getByText('重复工单')).toBeInTheDocument();
  });

  it('in_progress 状态: Stepper 标题全部渲染', () => {
    const currentStepIndex = LIFECYCLE_STEPS.findIndex(s => s.status === 'in_progress');
    wrap(
      <WorkOrderOverview
        order={makeOrder({ status: 'in_progress' })}
        currentStepIndex={currentStepIndex}
      />,
    );
    for (const step of LIFECYCLE_STEPS) {
      expect(screen.getByText(step.title)).toBeInTheDocument();
    }
  });

  it('基本 Descriptions 字段全部渲染', () => {
    wrap(
      <WorkOrderOverview
        order={makeOrder({ id: 'WO-200', device: 'M-999' })}
        currentStepIndex={0}
      />,
    );
    expect(screen.getByText('WO-200')).toBeInTheDocument();
    expect(screen.getByText('M-999')).toBeInTheDocument();
    expect(screen.getByText('张三')).toBeInTheDocument();
    expect(screen.getByText('电机异响')).toBeInTheDocument();
  });

  it('assignee 为空时显示 未指派', () => {
    wrap(
      <WorkOrderOverview
        order={makeOrder({ assignee: '' })}
        currentStepIndex={0}
      />,
    );
    expect(screen.getByText('未指派')).toBeInTheDocument();
  });

  it('slaDeadline 缺失时显示 -', () => {
    wrap(
      <WorkOrderOverview
        order={makeOrder({ slaDeadline: undefined, creator: '管理员' })}
        currentStepIndex={0}
      />,
    );
    // creator 已提供, 所以唯一的一个 '-' 来自 slaDeadline
    expect(screen.getAllByText('-')).toHaveLength(1);
  });

  it('故障描述文本被独立展示', () => {
    wrap(
      <WorkOrderOverview
        order={makeOrder({ description: '轴承温度过高' })}
        currentStepIndex={0}
      />,
    );
    expect(screen.getByText('轴承温度过高')).toBeInTheDocument();
  });
});
