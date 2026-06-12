import React from 'react';
import { Avatar, Button, Form, Input, Select } from 'antd';
import { User, Mail } from 'lucide-react';
import { DEPT_OPTIONS } from './data';

/**
 * 个人资料 Tab
 *  - 头像更换
 *  - 姓名 / 工号 / 邮箱 / 部门
 */
export const ProfileTab: React.FC = () => (
  <div className="pl-8 max-w-2xl space-y-6">
    <div className="flex items-center gap-6">
      <Avatar size={80} icon={<User />} className="bg-primary/10 text-primary" />
      <div>
        <Button>更换头像</Button>
        <div className="mt-2 text-xs text-slate-400">支持 JPG、PNG 格式，大小不超过 2MB</div>
      </div>
    </div>
    <Form layout="vertical">
      <div className="grid grid-cols-2 gap-4">
        <Form.Item label="姓名" initialValue="张工">
          <Input />
        </Form.Item>
        <Form.Item label="工号" initialValue="ENG-2024-001">
          <Input disabled />
        </Form.Item>
      </div>
      <Form.Item label="电子邮箱" initialValue="zhang.gong@factory-ai.com">
        <Input prefix={<Mail size={14} className="text-slate-400" />} />
      </Form.Item>
      <Form.Item label="所属部门" initialValue="运维工程部">
        <Select options={DEPT_OPTIONS} />
      </Form.Item>
    </Form>
  </div>
);
