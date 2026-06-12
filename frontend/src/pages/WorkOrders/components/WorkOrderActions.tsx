import React from 'react';
import { Button, Alert } from 'antd';
import {
  UserCheck, Ban, Play, Send, CheckCircle2, XCircle,
} from 'lucide-react';
import type { WorkOrder } from '../../../types';
import type { WorkOrderDrawerActions } from './WorkOrderTable';

interface Props {
  order: WorkOrder;
  /** P-rev 2.6: 改用 DrawerActions, 不再需要 openDrawer */
  actions: WorkOrderDrawerActions;
}

/**
 * 上下文操作按钮组 - 根据 status 渲染不同按钮
 *  pending:      [派工, 取消]
 *  assigned:     [开始执行, 改派]
 *  in_progress:  [提交验收]
 *  verified:     [验收通过, 退回返工]
 *  closed/cancelled: Alert 提示
 */
export const WorkOrderActions: React.FC<Props> = ({ order, actions }) => {
  const {
    openAssign, openCancel, handleStart, openSubmit, openVerify, openReject,
  } = actions;

  switch (order.status) {
    case 'pending':
      return (
        <>
          <Button type="primary" icon={<UserCheck size={14} />} onClick={() => openAssign(order)}>派工</Button>
          <Button danger icon={<Ban size={14} />} onClick={() => openCancel(order)}>取消工单</Button>
        </>
      );
    case 'assigned':
      return (
        <>
          <Button type="primary" icon={<Play size={14} />} onClick={() => handleStart(order.id)}>开始执行</Button>
          <Button icon={<UserCheck size={14} />} onClick={() => openAssign(order)}>改派</Button>
        </>
      );
    case 'in_progress':
      return (
        <Button type="primary" icon={<Send size={14} />} onClick={() => openSubmit(order)}>提交验收</Button>
      );
    case 'verified':
      return (
        <>
          <Button type="primary" icon={<CheckCircle2 size={14} />} onClick={() => openVerify(order)}>验收通过</Button>
          <Button danger icon={<XCircle size={14} />} onClick={() => openReject(order)}>退回返工</Button>
        </>
      );
    case 'closed':
    case 'cancelled':
    return (
      <Alert type="info" showIcon message="工单已结束" description="如需重启，请创建新工单。" />
    );
    default:
      return null;
  }
};
