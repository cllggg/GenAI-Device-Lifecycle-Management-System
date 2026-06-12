import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import { LinkageSection } from './LinkageSection';
import type { WorkOrder, Device, AlertItem, SparePart, KbDocument, QAEntry } from '../../../types';

const wrap = (ui: React.ReactElement) => render(<ConfigProvider>{ui}</ConfigProvider>);

const baseOrder: WorkOrder = {
  key: 'WO-1', id: 'WO-1', title: '修车', device: 'M-001', priority: 'P1',
  status: 'open', type: 'corrective', assignee: '张工', createdTime: '2024-01-01 09:00',
  description: '主轴异常', createdAt: '2024-01-01',
  relatedKbEntries: ['QA-1'],
  reservedParts: [{ partKey: 'P-1', partName: '轴承', qty: 2, unitPrice: 100 }],
} as unknown as WorkOrder;

const baseProps = {
  order: baseOrder,
  device: { id: 'M-001', name: '加工中心' } as Device,
  alerts: [{ key: 'A-1', device: 'M-001', level: 'critical', message: '主轴震动', time: '12:00' }] as AlertItem[],
  parts: [
    { key: 'P-1', partName: '轴承', stock: 10, status: 'critical' },
    { key: 'P-2', partName: '电机', stock: 5, status: 'warning' },
  ] as SparePart[],
  documents: [{ key: 'DOC-1', name: '维修手册', type: 'PDF' }] as KbDocument[],
  qa: [
    // q.status='verified' 才能进入 recommendKb;
    // q.confidence=0.8 让 score * confidence > 0;
    // question 含 "主轴震动" 子串命中 alert.message
    { key: 'QA-1', question: '主轴震动如何处理？', answer: '检查轴承', status: 'verified', confidence: 0.8, category: '机械' },
  ] as QAEntry[],
  allWorkOrders: [],
  onLinkKb: vi.fn(),
  onUnlinkKb: vi.fn(),
  onReservePart: vi.fn(),
  onUnreservePart: vi.fn(),
};

beforeEach(() => vi.clearAllMocks());

describe('LinkageSection - 告警', () => {
  it('有 relatedAlertKey 时显示告警 message', () => {
    const order = { ...baseOrder, relatedAlertKey: 'A-1' } as unknown as WorkOrder;
    wrap(<LinkageSection {...baseProps} order={order} />);
    expect(screen.getByText('主轴震动')).toBeInTheDocument();
  });

  it('无 relatedAlertKey 时显示 "并非由告警触发"', () => {
    wrap(<LinkageSection {...baseProps} order={{ ...baseOrder, relatedAlertKey: undefined } as unknown as WorkOrder} />);
    expect(screen.getByText(/并非由告警触发/)).toBeInTheDocument();
  });
});

describe('LinkageSection - 知识库', () => {
  const QA_TEXT = '主轴震动如何处理？';

  it('已关联 QA-1 渲染在 "已关联" 区', () => {
    wrap(<LinkageSection {...baseProps} />);
    expect(screen.getByText(QA_TEXT)).toBeInTheDocument();
  });

  it('点击 unlink 按钮触发 onUnlinkKb', () => {
    const onUnlink = vi.fn();
    wrap(<LinkageSection {...baseProps} onUnlinkKb={onUnlink} />);
    const row = screen.getByText(QA_TEXT).closest('div.flex');
    const unlinkBtn = row!.parentElement!.querySelector('button.ant-btn-text-danger, .ant-btn-dangerous') as HTMLElement | null
      ?? row!.parentElement!.querySelector('button') as HTMLElement | null;
    expect(unlinkBtn).not.toBeNull();
    fireEvent.click(unlinkBtn!);
    expect(onUnlink).toHaveBeenCalledWith('QA-1');
  });

  it('点击已关联 KB 标题打开 Modal 预览', () => {
    wrap(<LinkageSection {...baseProps} />);
    fireEvent.click(screen.getByText(QA_TEXT));
    expect(screen.getByText('Q&A 预览')).toBeInTheDocument();
    expect(screen.getByText('检查轴承')).toBeInTheDocument();
  });

  it('AI 推荐区有匹配 QA 时渲染 "关联" 按钮', () => {
    const onLink = vi.fn();
    // 第 2 条 QA 没被 order.relatedKbEntries 关联, 故推荐区渲染 "关联" 按钮
    const props = {
      ...baseProps,
      order: { ...baseOrder, relatedAlertKey: 'A-1' } as unknown as WorkOrder,
      qa: [
        { key: 'QA-1', question: '主轴震动如何处理？', answer: '检查轴承', status: 'verified', confidence: 0.8, category: '机械' },
        { key: 'QA-2', question: '主轴震动如何拆装？', answer: '先拆防护罩', status: 'verified', confidence: 0.7, category: '机械' },
      ] as QAEntry[],
      onLinkKb: onLink,
    };
    const { container } = wrap(<LinkageSection {...props} />);
    expect(container.textContent).toContain('AI 推荐 (基于设备/告警相似度)');
    const linkBtns = Array.from(container.querySelectorAll('button'))
      .filter(b => (b.textContent || '').replace(/\s+/g, '') === '关联');
    expect(linkBtns.length).toBeGreaterThan(0);
    fireEvent.click(linkBtns[0]);
    expect(onLink).toHaveBeenCalledTimes(1);
  });
});

describe('LinkageSection - 备件', () => {
  it('显示已预留的备件数量', () => {
    wrap(<LinkageSection {...baseProps} />);
    expect(screen.getByText('轴承')).toBeInTheDocument();
    expect(screen.getByText('x 2')).toBeInTheDocument();
  });

  it('已预留备件点击 X 触发 onUnreservePart', () => {
    const onUnr = vi.fn();
    wrap(<LinkageSection {...baseProps} onUnreservePart={onUnr} />);
    const row = screen.getByText('轴承').closest('div.flex');
    const unreserveBtn = row!.parentElement!.querySelector('button.ant-btn-text-danger, .ant-btn-dangerous') as HTMLElement | null
      ?? row!.parentElement!.querySelector('button') as HTMLElement | null;
    expect(unreserveBtn).not.toBeNull();
    fireEvent.click(unreserveBtn!);
    expect(onUnr).toHaveBeenCalledWith('P-1');
  });

  it('点击 "添加预留" 展开 AI 推荐区', () => {
    wrap(<LinkageSection {...baseProps} />);
    const toggleBtn = screen.getByText('添加预留');
    fireEvent.click(toggleBtn);
    // 展开后应该看到 "AI 推荐备件" 标签
    expect(screen.getByText(/AI 推荐备件/)).toBeInTheDocument();
    // 收起按钮文字变化
    expect(screen.getByText('收起')).toBeInTheDocument();
  });

  it('点击预留按钮触发 onReservePart', () => {
    const onReserve = vi.fn();
    const props = {
      ...baseProps,
      parts: [
        { key: 'P-1', partName: '轴承', stock: 10, device: 'M-001' },
        { key: 'P-2', partName: '电机', stock: 5, device: 'M-001' },
      ] as SparePart[],
      onReservePart: onReserve,
    };
    const { container } = wrap(<LinkageSection {...props} />);
    fireEvent.click(screen.getByText('添加预留'));
    // Antd Button + icon 会插入空格, 故用 replace(/\\s+/g, '') 规整
    const reserveBtns = Array.from(container.querySelectorAll('button'))
      .filter(b => (b.textContent || '').replace(/\s+/g, '') === '预留');
    expect(reserveBtns.length).toBeGreaterThan(0);
    fireEvent.click(reserveBtns[0]);
    expect(onReserve).toHaveBeenCalledWith(expect.any(String), 1);
  });
});
