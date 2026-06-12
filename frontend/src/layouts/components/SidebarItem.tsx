import React from 'react';
import clsx from 'clsx';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface MenuItem {
  key: string;
  label: string;
  icon?: LucideIcon;
  path?: string;
  children?: MenuItem[];
}

export interface SidebarItemProps {
  item: MenuItem;
  activeKey: string;
  collapsed: boolean;
  onNavigate: (path: string) => void;
  level?: number;
  openKeys: string[];
  onToggle: (key: string) => void;
}

/**
 * 侧边栏菜单项 - 递归组件，支持多级折叠
 */
export const SidebarItem: React.FC<SidebarItemProps> = ({
  item, activeKey, collapsed, onNavigate, level = 0, openKeys, onToggle,
}) => {
  const hasChildren = item.children && item.children.length > 0;
  const isOpen = openKeys.includes(item.key);
  const isActive = activeKey === item.path || (hasChildren && item.children!.some((c) => c.path === activeKey));

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (hasChildren) onToggle(item.key);
      else if (item.path) onNavigate(item.path);
    }
  };

  return (
    <>
      <div
        role={hasChildren ? 'button' : 'menuitem'}
        aria-expanded={hasChildren ? isOpen : undefined}
        aria-current={isActive && !hasChildren ? 'page' : undefined}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onClick={() => hasChildren ? onToggle(item.key) : onNavigate(item.path ?? '')}
        className={clsx(
          "flex items-center gap-3 px-4 py-3 cursor-pointer transition-all duration-200 rounded-lg mx-2 mb-1",
          isActive && !hasChildren ? "bg-primary/10 text-primary font-medium" : "text-slate-500 hover:bg-slate-100 hover:text-slate-900",
          level > 0 && "pl-10"
        )}
      >
        {item.icon && <item.icon size={20} aria-hidden="true" />}
        {!collapsed && (
          <>
            <span className="flex-1 text-sm whitespace-nowrap">{item.label}</span>
            {hasChildren && (
              isOpen ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />
            )}
          </>
        )}
        {collapsed && isActive && !hasChildren && (
          <div className="absolute right-2 w-1.5 h-1.5 rounded-full bg-primary" aria-hidden="true" />
        )}
      </div>

      {/* Submenu */}
      <AnimatePresence>
        {!collapsed && hasChildren && isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
            role="group"
            aria-label={item.label}
          >
            {item.children!.map((child: MenuItem) => (
              <SidebarItem
                key={child.key}
                item={child}
                activeKey={activeKey}
                collapsed={collapsed}
                onNavigate={onNavigate}
                level={level + 1}
                openKeys={openKeys}
                onToggle={onToggle}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
