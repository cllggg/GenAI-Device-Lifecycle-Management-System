import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { WorkOrderResolution } from './WorkOrderResolution';
import type { WorkOrder } from '../../../types';

const makeOrder = (overrides: Partial<WorkOrder> = {}): WorkOrder => ({
  id: 'WO-1',
  type: 'repair',
  priority: 'high',
  status: 'verified',
  device: 'M-001',
  assignee: '张三',
  description: '测试',
  createdTime: '2025-01-01 10:00:00',
  history: [],
  ...overrides,
} as WorkOrder);

const wrap = (ui: React.ReactElement) => render(<div>{ui}</div>);

describe('WorkOrderResolution', () => {
  it('无 resolution 且无 verificationNote: 不渲染维修/验收区块', () => {
    const { container } = wrap(<WorkOrderResolution order={makeOrder()} />);
    expect(container.textContent).toBe('');
  });

  it('有 resolution 时: 显示维修详情文本', () => {
    wrap(
      <WorkOrderResolution
        order={makeOrder({ resolution: '更换轴承并加注润滑油' })}
      />,
    );
    expect(screen.getByText('更换轴承并加注润滑油')).toBeInTheDocument();
    expect(screen.getByText('维修详情')).toBeInTheDocument();
  });

  it('有 partsUsed 时: 显示备件名 + 数量 + 单价行小计', () => {
    wrap(
      <WorkOrderResolution
        order={makeOrder({
          resolution: '更换',
          partsUsed: [
            { partName: '轴承', qty: 2, unitPrice: 100 },
            { partName: '润滑油', qty: 1, unitPrice: 50 },
          ],
        })}
      />,
    );
    expect(screen.getByText('轴承')).toBeInTheDocument();
    expect(screen.getByText('润滑油')).toBeInTheDocument();
    expect(screen.getByText('x 2')).toBeInTheDocument();
    expect(screen.getByText('¥200')).toBeInTheDocument();
    expect(screen.getByText('¥50')).toBeInTheDocument();
  });

  it('costActual 存在时: 显示总成本', () => {
    wrap(
      <WorkOrderResolution
        order={makeOrder({
          resolution: '更换',
          partsUsed: [{ partName: 'A', qty: 1, unitPrice: 100 }],
          costActual: 250,
        })}
      />,
    );
    expect(screen.getByText('总成本: ¥250')).toBeInTheDocument();
  });

  it('有 verificationNote 时: 显示验收意见 + 验收人', () => {
    wrap(
      <WorkOrderResolution
        order={makeOrder({
          verificationNote: '运转正常, 验收通过',
          verifier: '李四',
        })}
      />,
    );
    expect(screen.getByText('运转正常, 验收通过')).toBeInTheDocument();
    expect(screen.getByText(/验收意见/)).toBeInTheDocument();
    expect(screen.getByText(/李四/)).toBeInTheDocument();
  });

  it('verificationNote 存在但 verifier 为空: 不显示验收人后缀', () => {
    wrap(
      <WorkOrderResolution
        order={makeOrder({
          verificationNote: 'ok',
          verifier: '',
        })}
      />,
    );
    expect(screen.getByText('ok')).toBeInTheDocument();
    // 文本应仅是 "验收意见", 不带 · xxx
    expect(screen.queryByText(/·/)).toBeNull();
  });
});
