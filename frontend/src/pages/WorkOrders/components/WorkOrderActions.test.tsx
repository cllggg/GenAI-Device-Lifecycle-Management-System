import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { WorkOrderActions } from './WorkOrderActions';
import type { WorkOrder } from '../../../types';
import type { WorkOrderTableActions } from './WorkOrderTable';

const makeOrder = (overrides: Partial<WorkOrder> = {}): WorkOrder => ({
  id: 'WO-1',
  type: 'repair',
  priority: 'high',
  status: 'pending',
  device: 'M-001',
  assignee: '张三',
  description: '测试',
  createdTime: '2025-01-01 10:00:00',
  history: [],
  ...overrides,
} as WorkOrder);

const baseActions = (): WorkOrderTableActions => ({
  openDrawer: vi.fn(),
  openAssign: vi.fn(),
  openCancel: vi.fn(),
  openSubmit: vi.fn(),
  openVerify: vi.fn(),
  openReject: vi.fn(),
  handleStart: vi.fn(),
});

const wrap = (ui: React.ReactElement) => render(<div>{ui}</div>);

describe('WorkOrderActions', () => {
  it('pending 状态: 渲染 派工/取消 两个按钮', () => {
    const actions = baseActions();
    wrap(<WorkOrderActions order={makeOrder({ status: 'pending' })} actions={actions} />);
    expect(screen.getByText('派工')).toBeInTheDocument();
    expect(screen.getByText('取消工单')).toBeInTheDocument();
  });

  it('pending 状态: 点击 派工 触发 openAssign', () => {
    const actions = baseActions();
    const order = makeOrder({ status: 'pending' });
    wrap(<WorkOrderActions order={order} actions={actions} />);
    fireEvent.click(screen.getByText('派工'));
    expect(actions.openAssign).toHaveBeenCalledWith(order);
  });

  it('pending 状态: 点击 取消 触发 openCancel', () => {
    const actions = baseActions();
    const order = makeOrder({ status: 'pending' });
    wrap(<WorkOrderActions order={order} actions={actions} />);
    fireEvent.click(screen.getByText('取消工单'));
    expect(actions.openCancel).toHaveBeenCalledWith(order);
  });

  it('assigned 状态: 点击 开始执行 触发 handleStart', () => {
    const actions = baseActions();
    const order = makeOrder({ status: 'assigned' });
    wrap(<WorkOrderActions order={order} actions={actions} />);
    fireEvent.click(screen.getByText('开始执行'));
    expect(actions.handleStart).toHaveBeenCalledWith(order.id);
  });

  it('in_progress 状态: 渲染 提交验收 按钮', () => {
    const actions = baseActions();
    wrap(<WorkOrderActions order={makeOrder({ status: 'in_progress' })} actions={actions} />);
    expect(screen.getByText('提交验收')).toBeInTheDocument();
  });

  it('verified 状态: 点击 验收通过 触发 openVerify', () => {
    const actions = baseActions();
    const order = makeOrder({ status: 'verified' });
    wrap(<WorkOrderActions order={order} actions={actions} />);
    fireEvent.click(screen.getByText('验收通过'));
    expect(actions.openVerify).toHaveBeenCalledWith(order);
  });

  it('verified 状态: 点击 退回返工 触发 openReject', () => {
    const actions = baseActions();
    const order = makeOrder({ status: 'verified' });
    wrap(<WorkOrderActions order={order} actions={actions} />);
    fireEvent.click(screen.getByText('退回返工'));
    expect(actions.openReject).toHaveBeenCalledWith(order);
  });

  it('closed 状态: 显示 已结束 提示', () => {
    const actions = baseActions();
    wrap(<WorkOrderActions order={makeOrder({ status: 'closed' })} actions={actions} />);
    expect(screen.getByText('工单已结束')).toBeInTheDocument();
  });

  it('cancelled 状态: 显示 已结束 提示', () => {
    const actions = baseActions();
    wrap(<WorkOrderActions order={makeOrder({ status: 'cancelled' })} actions={actions} />);
    expect(screen.getByText('工单已结束')).toBeInTheDocument();
  });
});
