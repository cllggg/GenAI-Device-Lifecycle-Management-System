import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SidebarItem, type MenuItem } from './SidebarItem';
import { Home } from 'lucide-react';

const baseProps = {
  activeKey: '/dashboard',
  collapsed: false,
  onNavigate: vi.fn(),
  openKeys: [] as string[],
  onToggle: vi.fn(),
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('SidebarItem - 叶子节点', () => {
  it('渲染 label', () => {
    const item: MenuItem = { key: 'dash', label: '首页', path: '/dashboard', icon: Home };
    render(<SidebarItem item={item} {...baseProps} />);
    expect(screen.getByText('首页')).toBeInTheDocument();
  });

  it('点击叶子调用 onNavigate(path)', () => {
    const onNavigate = vi.fn();
    const item: MenuItem = { key: 'dash', label: '首页', path: '/dashboard' };
    render(<SidebarItem item={item} {...baseProps} onNavigate={onNavigate} />);
    fireEvent.click(screen.getByRole('menuitem'));
    expect(onNavigate).toHaveBeenCalledWith('/dashboard');
  });

  it('高亮 active path', () => {
    const item: MenuItem = { key: 'dash', label: '首页', path: '/dashboard' };
    const { container } = render(<SidebarItem item={item} {...baseProps} />);
    // active class: text-primary + bg-primary/10
    const el = container.querySelector('[role="menuitem"]');
    expect(el?.className).toContain('text-primary');
  });

  it('collapsed=true 时不渲染 label', () => {
    const item: MenuItem = { key: 'dash', label: '首页', path: '/dashboard' };
    render(<SidebarItem item={item} {...baseProps} collapsed />);
    expect(screen.queryByText('首页')).toBeNull();
  });

  it('键盘 Enter 触发 onNavigate', () => {
    const onNavigate = vi.fn();
    const item: MenuItem = { key: 'dash', label: '首页', path: '/dashboard' };
    render(<SidebarItem item={item} {...baseProps} onNavigate={onNavigate} />);
    fireEvent.keyDown(screen.getByRole('menuitem'), { key: 'Enter' });
    expect(onNavigate).toHaveBeenCalledWith('/dashboard');
  });
});

describe('SidebarItem - 含 children 的父节点', () => {
  const parent: MenuItem = {
    key: 'asset',
    label: '资产管理',
    children: [
      { key: 'am1', label: '总览', path: '/assets' },
      { key: 'am2', label: '详情', path: '/assets/M-001' },
    ],
  };

  it('点击父节点调用 onToggle 而非 onNavigate', () => {
    const onToggle = vi.fn();
    const onNavigate = vi.fn();
    render(
      <SidebarItem
        item={parent}
        {...baseProps}
        onToggle={onToggle}
        onNavigate={onNavigate}
      />,
    );
    fireEvent.click(screen.getByRole('button'));
    expect(onToggle).toHaveBeenCalledWith('asset');
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('isOpen=false 时不渲染子项', () => {
    render(<SidebarItem item={parent} {...baseProps} openKeys={[]} />);
    expect(screen.queryByText('总览')).toBeNull();
    expect(screen.queryByText('详情')).toBeNull();
  });

  it('isOpen=true 时渲染所有子项', () => {
    render(<SidebarItem item={parent} {...baseProps} openKeys={['asset']} />);
    expect(screen.getByText('总览')).toBeInTheDocument();
    expect(screen.getByText('详情')).toBeInTheDocument();
  });

  it('子项 active 时高亮子项而非父节点 (父不带高亮, 子菜单渲染)', () => {
    const item: MenuItem = {
      key: 'asset',
      label: '资产管理',
      children: [{ key: 'am1', label: '总览', path: '/assets' }],
    };
    const { container } = render(
      <SidebarItem item={item} {...baseProps} activeKey="/assets" openKeys={['asset']} />,
    );
    // 父节点用 button role, 不应高亮 (代码里 isActive && !hasChildren 才高亮)
    const parent = container.querySelector('[role="button"]');
    expect(parent?.className).not.toContain('text-primary');
    // 子项应该被渲染且高亮
    const child = screen.getByText('总览').closest('[role="menuitem"]');
    expect(child?.className).toContain('text-primary');
  });

  it('collapsed=true 时即使 openKeys 包含也不展开', () => {
    render(
      <SidebarItem item={parent} {...baseProps} collapsed openKeys={['asset']} />,
    );
    // collapsed 下不渲染 label
    expect(screen.queryByText('总览')).toBeNull();
  });
});
