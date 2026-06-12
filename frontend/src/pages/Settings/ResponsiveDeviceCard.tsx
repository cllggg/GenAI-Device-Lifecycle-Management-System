import React from 'react';
import { Tag } from 'antd';
import { Smartphone, Tablet, Monitor as MonitorIcon, CheckCircle2, XCircle } from 'lucide-react';
import { useResponsive } from '../../hooks/useResponsive';

interface Item {
  key: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  active: boolean;
  desc: string;
}

/**
 * 设备类型实时状态卡片
 *  - 移动端 / 平板 / 桌面端
 *  - 高亮当前命中项
 *  - 底部展示 deviceClass / 触控 / 分辨率
 */
export const ResponsiveDeviceCard: React.FC = () => {
  const { deviceClass, isMobile, isTablet, isDesktop, isTouch, width, height } = useResponsive();

  const items: Item[] = [
    { key: 'mobile',  label: '移动端', icon: Smartphone,  active: isMobile,  desc: '< 768px  · 抽屉式侧边栏 · 紧凑布局' },
    { key: 'tablet',  label: '平板',   icon: Tablet,      active: isTablet,  desc: '768-1024px  · 默认折叠侧边栏 · 触控友好' },
    { key: 'desktop', label: '桌面端', icon: MonitorIcon, active: isDesktop, desc: '>= 1024px  · 完整侧边栏 · 多列布局' },
  ];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {items.map(it => {
          const Icon = it.icon;
          return (
            <div
              key={it.key}
              className={`p-4 rounded-lg border-2 transition-all ${
                it.active
                  ? 'border-primary bg-primary/5 shadow-sm'
                  : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Icon size={18} className={it.active ? 'text-primary' : 'text-slate-400'} />
                  <span className={`font-medium ${it.active ? 'text-primary' : 'text-slate-600'}`}>
                    {it.label}
                  </span>
                </div>
                {it.active
                  ? <CheckCircle2 size={16} className="text-green-500" />
                  : <XCircle size={16} className="text-slate-300" />}
              </div>
              <div className="text-xs text-slate-500">{it.desc}</div>
            </div>
          );
        })}
      </div>
      <div className="text-xs text-slate-500 flex items-center gap-3">
        <Tag color="blue">当前: {deviceClass}</Tag>
        <Tag color={isTouch ? 'green' : 'default'}>
          {isTouch ? '🖐️ 触控' : '🖱️ 鼠标'}
        </Tag>
        <span>分辨率: {width} × {height}</span>
      </div>
    </div>
  );
};
