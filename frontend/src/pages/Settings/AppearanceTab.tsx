import React from 'react';
import { Alert, Form, Radio, Select, Divider, Typography } from 'antd';
import { Sun, Moon, Palette } from 'lucide-react';
import type { AppSettings } from '../../types';
import { LANG_OPTIONS, REFRESH_OPTIONS } from './data';

const { Title } = Typography;

interface AppearanceTabProps {
  settings: AppSettings;
  onChange: (patch: Partial<AppSettings>) => void;
}

/**
 * 外观与偏好 Tab
 *  - 主题 (亮/暗)
 *  - 语言
 *  - 刷新频率
 *  - 主题预览 (健康度卡片 / 告警卡片)
 */
export const AppearanceTab: React.FC<AppearanceTabProps> = ({ settings, onChange }) => (
  <div className="pl-8 max-w-2xl space-y-6">
    <Alert
      message="主题与显示偏好"
      description="调整界面主题、语言、刷新频率等全局设置,所有更改会立即生效并自动保存。"
      type="info"
      showIcon
      icon={<Palette size={20} />}
    />
    <Form layout="vertical">
      <Form.Item label="界面主题">
        <Radio.Group
          value={settings.theme}
          onChange={(e) => onChange({ theme: e.target.value })}
          optionType="button"
          buttonStyle="solid"
        >
          <Radio.Button value="light"><Sun size={14} className="inline mr-1" />亮色模式</Radio.Button>
          <Radio.Button value="dark"><Moon size={14} className="inline mr-1" />深色模式</Radio.Button>
        </Radio.Group>
        <div className="mt-2 text-xs text-slate-400">
          设计规范:亮色模式作为主视觉,深色模式适合车间低光环境与大屏展示
        </div>
      </Form.Item>

      <Form.Item label="界面语言" initialValue={settings.language}>
        <Select
          value={settings.language}
          onChange={(v) => onChange({ language: v })}
          options={LANG_OPTIONS}
        />
      </Form.Item>

      <Form.Item label="数据刷新频率">
        <Radio.Group
          value={settings.refreshRate}
          onChange={(e) => onChange({ refreshRate: e.target.value })}
          optionType="button"
          options={REFRESH_OPTIONS.map(o => ({ value: o.value, label: o.label }))}
        />
      </Form.Item>

      <Divider />
      <Title level={5}>预览</Title>
      <div className="grid grid-cols-2 gap-4">
        <PreviewCard
          theme={settings.theme}
          title="设备健康度"
          big="87"
          bigSub="/100"
          small="较上周 +2.3"
        />
        <PreviewCard
          theme={settings.theme}
          title="活跃告警"
          big="3"
          bigClass="text-red-500"
          small="其中紧急 1 条"
        />
      </div>
    </Form>
  </div>
);

interface PreviewCardProps {
  theme: 'light' | 'dark';
  title: string;
  big: string;
  bigSub?: string;
  small: string;
  bigClass?: string;
}

/** 主题预览卡片 - 跟随 settings.theme 切换色 */
const PreviewCard: React.FC<PreviewCardProps> = ({ theme, title, big, bigSub, small, bigClass }) => {
  const dark = theme === 'dark';
  return (
    <div
      className="p-4 rounded-lg border"
      style={{
        background: dark ? '#0F172A' : '#FFFFFF',
        borderColor: dark ? '#334155' : '#E2E8F0',
        color: dark ? '#F8FAFC' : '#0F172A',
      }}
    >
      <div className="text-sm font-medium mb-1">{title}</div>
      <div className={`text-2xl font-bold ${bigClass ?? ''}`}>
        {big}
        {bigSub && <span className="text-sm font-normal text-slate-500">{bigSub}</span>}
      </div>
      <div className="text-xs mt-1" style={{ color: dark ? '#94A3B8' : '#64748B' }}>{small}</div>
    </div>
  );
};
