import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import { DeviceLibrary } from './DeviceLibrary';
import type { Device } from '../../types';

const wrap = (ui: React.ReactElement) => render(<ConfigProvider>{ui}</ConfigProvider>);

const device = (over: Partial<Device> = {}): Device => ({
  id: 'M-001', name: '加工中心', status: 'running', ...over,
} as Device);

const baseProps = {
  onDragStart: vi.fn(),
  onDragEnd: vi.fn(),
  onCreatePlaceHolder: vi.fn(),
};

beforeEach(() => vi.clearAllMocks());

describe('DeviceLibrary - 空状态', () => {
  it('空列表渲染 Empty', () => {
    wrap(<DeviceLibrary devices={[]} {...baseProps} />);
    expect(screen.getByText(/设备库为空/)).toBeInTheDocument();
  });

  it('空状态点击 "返回树形视图" 触发 onCreatePlaceHolder', () => {
    const onCreate = vi.fn();
    wrap(<DeviceLibrary devices={[]} {...baseProps} onCreatePlaceHolder={onCreate} />);
    fireEvent.click(screen.getByText('返回树形视图'));
    expect(onCreate).toHaveBeenCalled();
  });
});

describe('DeviceLibrary - 有设备', () => {
  it('渲染所有设备 id', () => {
    wrap(
      <DeviceLibrary
        devices={[device({ id: 'A' }), device({ id: 'B' })]}
        {...baseProps}
      />,
    );
    expect(screen.getByText('A')).toBeInTheDocument();
    expect(screen.getByText('B')).toBeInTheDocument();
  });

  it('运行中状态显示 "运行"', () => {
    wrap(<DeviceLibrary devices={[device({ status: 'running' })]} {...baseProps} />);
    expect(screen.getByText('运行')).toBeInTheDocument();
  });

  it('warning 状态显示 "预警"', () => {
    wrap(<DeviceLibrary devices={[device({ status: 'warning' })]} {...baseProps} />);
    expect(screen.getByText('预警')).toBeInTheDocument();
  });

  it('stopped 状态显示 "停机"', () => {
    wrap(<DeviceLibrary devices={[device({ status: 'stopped' })]} {...baseProps} />);
    expect(screen.getByText('停机')).toBeInTheDocument();
  });

  it('dragstart 触发 onDragStart 并传 device', () => {
    const onStart = vi.fn();
    const d = device({ id: 'X' });
    wrap(<DeviceLibrary devices={[d]} {...baseProps} onDragStart={onStart} />);
    const card = screen.getByText('X').closest('[draggable]');
    expect(card).not.toBeNull();
    fireEvent.dragStart(card!);
    expect(onStart).toHaveBeenCalledTimes(1);
    const [eventArg, devArg] = onStart.mock.calls[0];
    expect(devArg).toBe(d);
    expect(eventArg).toBeDefined();
  });

  it('dragend 触发 onDragEnd', () => {
    const onEnd = vi.fn();
    wrap(<DeviceLibrary devices={[device()]} {...baseProps} onDragEnd={onEnd} />);
    const card = screen.getByText('M-001').closest('[draggable]');
    fireEvent.dragEnd(card!);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});
