import React from 'react';
import { Form, Select, Switch, Table, Tag, Divider, Typography } from 'antd';
import { NOTIFY_DEFAULT_ROWS, NOTIFY_LEVEL_COLORS, HOUR_OPTIONS } from './data';

const { Title } = Typography;

/**
 * 通知路由 Tab
 *  - 3 级告警 (紧急/警告/提示) × 3 渠道 (站内/邮件/短信)
 *  - 静默时段 (0-23 时多选)
 */
export const NotificationsTab: React.FC = () => (
  <div className="pl-8 max-w-3xl space-y-6">
    <Title level={5}>预警推送设置</Title>
    <Table
      pagination={false}
      dataSource={NOTIFY_DEFAULT_ROWS}
      columns={[
        {
          title: '告警级别', dataIndex: 'level', key: 'level',
          render: (text, record) => (
            <Tag color={NOTIFY_LEVEL_COLORS[record.key] ?? 'default'}>{text}</Tag>
          ),
        },
        {
          title: '站内推送', dataIndex: 'app', key: 'app',
          render: (val) => <Switch defaultChecked={val} size="small" />,
        },
        {
          title: '邮件通知', dataIndex: 'email', key: 'email',
          render: (val) => <Switch defaultChecked={val} size="small" />,
        },
        {
          title: '短信/飞书', dataIndex: 'sms', key: 'sms',
          render: (val) => <Switch defaultChecked={val} size="small" />,
        },
      ]}
    />
    <Divider />
    <Form layout="vertical">
      <Form.Item label="静默时段" extra="在此时段内，仅推送“紧急”级别的报警。">
        <Select
          mode="multiple"
          placeholder="选择静默时间"
          defaultValue={['0', '1', '2', '3', '4', '5']}
          options={HOUR_OPTIONS}
        />
      </Form.Item>
    </Form>
  </div>
);
