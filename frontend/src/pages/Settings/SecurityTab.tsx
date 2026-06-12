import React from 'react';
import { Button, Divider, Tag, Typography } from 'antd';
import { Lock, History } from 'lucide-react';
import { MOCK_LOGIN_RECORDS } from './data';

const { Title } = Typography;

/**
 * 安全与审计 Tab
 *  - 当前角色 / 修改密码
 *  - 最近登录记录
 *  - 完整审计日志入口
 */
export const SecurityTab: React.FC = () => (
  <div className="pl-8 max-w-2xl space-y-6">
    <div className="space-y-4">
      <Title level={5}>权限管理</Title>
      <div className="flex items-center gap-4">
        <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex-1">
          <div className="text-xs text-slate-400">当前角色</div>
          <div className="font-bold flex items-center gap-2">
            高级运维工程师 <Tag color="gold">Admin</Tag>
          </div>
        </div>
        <Button icon={<Lock size={14} />}>修改密码</Button>
      </div>
    </div>
    <Divider />
    <div className="space-y-4">
      <Title level={5}>最近登录记录</Title>
      <div className="bg-slate-50 rounded-lg border border-slate-200 divide-y divide-slate-200">
        {MOCK_LOGIN_RECORDS.map((item, i) => (
          <div key={i} className="p-3 flex justify-between items-center text-xs">
            <div>
              <div className="font-medium text-slate-700">{item.time}</div>
              <div className="text-slate-400">{item.ip} · {item.device}</div>
            </div>
            <Tag color={item.status === '成功' ? 'success' : 'error'} className="mr-0">
              {item.status}
            </Tag>
          </div>
        ))}
      </div>
      <Button type="link" size="small" icon={<History size={14} />}>查看完整审计日志</Button>
    </div>
  </div>
);
