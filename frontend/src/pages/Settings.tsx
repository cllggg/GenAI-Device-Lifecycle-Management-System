import React, { useState } from 'react';
import { Card, Tabs, Button, Divider, Typography, message } from 'antd';
import { Save, Palette, User, Bot, Hand, Bell, Shield } from 'lucide-react';
import { useStore, useSettings } from '../store/selectors';
import { AppearanceTab } from './Settings/AppearanceTab';
import { ProfileTab } from './Settings/ProfileTab';
import { AiConfigTab } from './Settings/AiConfigTab';
import { InteractionTab } from './Settings/InteractionTab';
import { NotificationsTab } from './Settings/NotificationsTab';
import { SecurityTab } from './Settings/SecurityTab';

const { Title, Text } = Typography;

const Settings: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const settings = useSettings();
  const { updateSettings } = useStore();

  const onSave = () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      message.success('设置保存成功');
    }, 1000);
  };

  return (
    <div className="p-6 space-y-6 max-w-[1200px] mx-auto">
      <div className="flex justify-between items-center">
        <div>
          <Title level={2}>系统设置</Title>
          <Text type="secondary">管理您的个人偏好、AI 模型配置及系统安全选项。</Text>
        </div>
        <Button type="primary" icon={<Save size={16} />} loading={loading} onClick={onSave}>
          保存更改
        </Button>
      </div>

      <Card className="shadow-sm border-slate-200">
        <Tabs
          tabPosition="left"
          items={[
            {
              key: 'appearance',
              label: <span className="flex items-center gap-2 py-2"><Palette size={18} /> 外观与偏好</span>,
              children: <AppearanceTab settings={settings} onChange={updateSettings} />,
            },
            {
              key: 'profile',
              label: <span className="flex items-center gap-2 py-2"><User size={18} /> 个人资料</span>,
              children: <ProfileTab />,
            },
            {
              key: 'ai-config',
              label: <span className="flex items-center gap-2 py-2"><Bot size={18} /> AI 脑力配置</span>,
              children: <AiConfigTab settings={settings} onChange={updateSettings} />,
            },
            {
              key: 'interaction',
              label: <span className="flex items-center gap-2 py-2"><Hand size={18} /> 交互体验</span>,
              children: <InteractionTab settings={settings} onChange={updateSettings} />,
            },
            {
              key: 'notifications',
              label: <span className="flex items-center gap-2 py-2"><Bell size={18} /> 通知路由</span>,
              children: <NotificationsTab />,
            },
            {
              key: 'security',
              label: <span className="flex items-center gap-2 py-2"><Shield size={18} /> 安全与审计</span>,
              children: <SecurityTab />,
            },
          ]}
        />
      </Card>

      <div className="flex justify-end gap-3 text-xs text-slate-400">
        <span>系统版本: v2.4.0-stable</span>
        <Divider type="vertical" />
        <span>最后同步时间: 2024-03-22 11:30</span>
      </div>
    </div>
  );
};

export default Settings;
