import React from 'react';
import { Alert, Divider, Radio, Switch, Tag, Typography } from 'antd';
import { Hand } from 'lucide-react';
import type { AppSettings } from '../../types';
import { ResponsiveDeviceCard } from './ResponsiveDeviceCard';

const { Title } = Typography;

interface InteractionTabProps {
  settings: AppSettings;
  onChange: (patch: Partial<AppSettings>) => void;
}

/**
 * 交互体验 Tab
 *  - 触控模式 / 侧边栏默认折叠
 *  - 实时仿真开关 (P11-1)
 *  - 设备类型实时状态
 *  - 界面密度
 */
export const InteractionTab: React.FC<InteractionTabProps> = ({ settings, onChange }) => (
  <div className="pl-8 max-w-3xl space-y-6">
    <Alert
      message="交互体验"
      description="针对车间大屏、平板点检和桌面端管理三种使用场景，提供差异化的交互方式。"
      type="info"
      showIcon
      icon={<Hand size={20} />}
    />

    <Title level={5}>触控模式</Title>
    <div className="space-y-4">
      <SettingRow
        title="启用触控模式（按钮和菜单放大至 48px）"
        desc="适合平板点检、车间大屏等触屏设备。桌面鼠标用户可关闭以节省屏幕空间。"
        checked={!!settings.touchMode}
        onChange={(v) => onChange({ touchMode: v })}
      />
      <SettingRow
        title="侧边栏默认折叠"
        desc="在桌面端默认折叠侧边栏，仅显示图标。适合大屏看板或宽屏较少时使用。"
        checked={!!settings.sidebarCollapsed}
        onChange={(v) => onChange({ sidebarCollapsed: v })}
      />
      <div className="flex items-center justify-between gap-4 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50">
        <div>
          <div className="font-medium flex items-center gap-2">
            实时仿真 <Tag color="processing">P11-1</Tag>
          </div>
          <div className="text-xs text-slate-400">
            开启后, 系统会每 20s 随机漂移设备健康分, 每 30s 注入 1 条工业告警 (可点击右侧 toast 关闭). 关闭则全部停止.
          </div>
        </div>
        <Switch
          checked={settings.simulationEnabled !== false}
          onChange={(v) => onChange({ simulationEnabled: v })}
        />
      </div>
    </div>

    <Divider />

    <Title level={5}>设备类型实时状态</Title>
    <ResponsiveDeviceCard />

    <Divider />

    <Title level={5}>界面密度</Title>
    <Radio.Group
      value={settings.refreshRate}
      onChange={(e) => onChange({ refreshRate: e.target.value })}
      optionType="button"
      buttonStyle="solid"
    >
      <Radio.Button value="1s">紧凑</Radio.Button>
      <Radio.Button value="5s">标准</Radio.Button>
      <Radio.Button value="30s">宽松</Radio.Button>
    </Radio.Group>
    <div className="text-xs text-slate-400">仅作展示：用于自定义 Ant Design 组件的间距与字号</div>
  </div>
);

interface SettingRowProps {
  title: string;
  desc: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}

const SettingRow: React.FC<SettingRowProps> = ({ title, desc, checked, onChange }) => (
  <div className="flex justify-between items-center">
    <div>
      <div className="font-medium">{title}</div>
      <div className="text-xs text-slate-400">{desc}</div>
    </div>
    <Switch checked={checked} onChange={onChange} />
  </div>
);
