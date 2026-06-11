import React from 'react';
import { Table, Tag, Badge, Button, Space } from 'antd';
import {
  UserCheck, Ban, Play, Send, CheckCircle2, XCircle,
} from 'lucide-react';
import type { WorkOrder, WorkOrderType, WorkOrderPriority, WorkOrderStatus } from '../../../types';
import { SlaTag } from './SlaTag';

const TYPE_LABELS: Record<WorkOrderType, string> = {
  repair: '维修', maintenance: '保养', inspection: '巡检',
};
const PRIORITY_COLORS: Record<WorkOrderPriority, string> = {
  high: 'red', medium: 'orange', low: 'blue',
};
const PRIORITY_LABELS: Record<WorkOrderPriority, string> = {
  high: '紧急', medium: '普通', low: '低',
};
const STATUS_COLORS: Record<WorkOrderStatus, 'default' | 'processing' | 'success' | 'error'> = {
  pending: 'default', assigned: 'processing', in_progress: 'processing',
  verified: 'success', closed: 'success', cancelled: 'error',
};
const STATUS_LABELS2: Record<WorkOrderStatus, string> = {
  pending: '待派工', assigned: '已派工', in_progress: '进行中',
  verified: '待验收', closed: '已关闭', cancelled: '已取消',
};

export interface WorkOrderTableActions {
  openAssign:   (record: WorkOrder) => void;
  openCancel:    (record: WorkOrder) => void;
  handleStart:   (id: string) => void;
  openSubmit:    (record: WorkOrder) => void;
  openVerify:    (record: WorkOrder) => void;
  openReject:    (record: WorkOrder) => void;
  openDrawer:    (record: WorkOrder) => void;
}

interface WorkOrderTableProps {
  orders: WorkOrder[];
  actions: WorkOrderTableActions;
}

export const WorkOrderTable: React.FC<WorkOrderTableProps> = ({ orders, actions }) => {
  const renderActions = (record: WorkOrder) => {
    const buttons: React.ReactNode[] = [];

    if (record.status === 'pending') {
      buttons.push(
        <Button key="assign" type="link" size="small" icon={<UserCheck size={12} />} onClick={() => actions.openAssign(record)}>派工</Button>,
        <Button key="cancel" type="link" size="small" danger icon={<Ban size={12} />} onClick={() => actions.openCancel(record)}>取消</Button>,
      );
    }
    if (record.status === 'assigned') {
      buttons.push(
        <Button key="start" type="link" size="small" icon={<Play size={12} />} onClick={() => actions.handleStart(record.id)}>开始执行</Button>,
        <Button key="reassign" type="link" size="small" icon={<UserCheck size={12} />} onClick={() => actions.openAssign(record)}>改派</Button>,
      );
    }
    if (record.status === 'in_progress') {
      buttons.push(
        <Button key="submit" type="link" size="small" icon={<Send size={12} />} onClick={() => actions.openSubmit(record)}>提交验收</Button>,
      );
    }
    if (record.status === 'verified') {
      buttons.push(
        <Button key="verify" type="link" size="small" style={{ color: '#22c55e' }} icon={<CheckCircle2 size={12} />} onClick={() => actions.openVerify(record)}>验收</Button>,
        <Button key="reject" type="link" size="small" danger icon={<XCircle size={12} />} onClick={() => actions.openReject(record)}>退回</Button>,
      );
    }
    buttons.push(
      <Button key="view" type="link" size="small" onClick={() => actions.openDrawer(record)}>详情</Button>,
    );
    return <Space size={0}>{buttons}</Space>;
  };

  const columns = [
    {
      title: '工单编号', dataIndex: 'id', key: 'id', width: 150,
      render: (text: string, r: WorkOrder) => (
        <div>
          <div className="font-mono font-medium text-blue-600">{text}</div>
          {r.slaDeadline && ['pending', 'assigned', 'in_progress'].includes(r.status) && (
            <SlaTag deadline={r.slaDeadline} />
          )}
        </div>
      ),
    },
    { title: '设备',     dataIndex: 'device',        key: 'device' },
    { title: '类型',    dataIndex: 'type',           key: 'type',    width: 70, render: (t: WorkOrderType)    => <Tag>{TYPE_LABELS[t]}</Tag> },
    { title: '优先级',  dataIndex: 'priority',       key: 'priority',width: 75, render: (p: WorkOrderPriority)=> <Tag color={PRIORITY_COLORS[p]}>{PRIORITY_LABELS[p]}</Tag> },
    { title: '状态',    dataIndex: 'status',         key: 'status',  width: 95, render: (s: WorkOrderStatus)  => <Badge status={STATUS_COLORS[s]} text={STATUS_LABELS2[s]} /> },
    { title: '负责人',  dataIndex: 'assignee',       key: 'assignee',width: 80 },
    { title: '创建时间',dataIndex: 'createdTime',   key: 'createdTime', width: 140 },
    { title: '操作',   key: 'actions',              width: 220, fixed: 'right' as const, render: (_: unknown, record: WorkOrder) => renderActions(record) },
  ];

  return (
    <Table
      columns={columns}
      dataSource={orders}
      rowKey="id"
      scroll={{ x: 1100 }}
      pagination={{ pageSize: 10 }}
    />
  );
};
