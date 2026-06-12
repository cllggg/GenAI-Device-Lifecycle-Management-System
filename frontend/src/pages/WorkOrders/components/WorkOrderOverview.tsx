import React, { useMemo } from 'react';
import { Card, Steps, Alert, Descriptions, Tag, Badge } from 'antd';
import { Clock, User } from 'lucide-react';
import type { WorkOrder } from '../../../types';
import { SlaTag } from './SlaTag';
import { LIFECYCLE_STEPS } from './lifecycleSteps';
import {
  TYPE_LABELS, PRIORITY_LABELS, PRIORITY_COLORS,
  STATUS_LABELS, STATUS_COLORS,
} from './labels';

interface OverviewProps {
  order: WorkOrder;
  /**
   * @deprecated P-rev 2.5: 改由组件内部根据 order.status 派生
   * 保留 prop 仅为兼容旧调用, 推荐不传
   */
  currentStepIndex?: number;
}

/**
 * 顶部概览: 生命周期 Stepper + 取消提示 / 基本信息 Descriptions / 故障描述
 * (原 WorkOrders.tsx 抽屉左侧 ~45 行)
 */
export const WorkOrderOverview: React.FC<OverviewProps> = ({ order, currentStepIndex }) => {
  // P-rev 2.5: 步骤索引下沉到组件内部, 父组件不再关心
  const derivedStepIndex = useMemo(() => {
    if (order.status === 'cancelled') return -1;
    return LIFECYCLE_STEPS.findIndex(s => s.status === order.status);
  }, [order.status]);
  const stepIndex = currentStepIndex ?? derivedStepIndex;
  return (
    <>
      <Card size="small" className="bg-slate-50">
        <div className="text-xs text-slate-500 mb-3 flex items-center gap-1">
          <Clock size={12} /> 生命周期进度
        </div>
        {order.status === 'cancelled' ? (
          <Alert type="error" showIcon message="工单已取消" description={order.cancelReason} />
        ) : (
          <Steps
            size="small"
            current={stepIndex}
            status={order.status === 'verified' ? 'process' : undefined}
            items={LIFECYCLE_STEPS.map(s => ({ title: s.title }))}
          />
        )}
      </Card>

      <Descriptions title="基本信息" size="small" column={2} bordered>
        <Descriptions.Item label="工单编号">{order.id}</Descriptions.Item>
        <Descriptions.Item label="当前状态">
          <Badge status={STATUS_COLORS[order.status]} text={STATUS_LABELS[order.status]} />
        </Descriptions.Item>
        <Descriptions.Item label="关联设备">{order.device}</Descriptions.Item>
        <Descriptions.Item label="工单类型">
          <Tag>{TYPE_LABELS[order.type]}</Tag>
        </Descriptions.Item>
        <Descriptions.Item label="优先级">
          <Tag color={PRIORITY_COLORS[order.priority]}>{PRIORITY_LABELS[order.priority]}</Tag>
        </Descriptions.Item>
        <Descriptions.Item label="负责人">
          <span><User size={12} className="inline mr-1" />{order.assignee || '未指派'}</span>
        </Descriptions.Item>
        <Descriptions.Item label="创建人">{order.creator || '-'}</Descriptions.Item>
        <Descriptions.Item label="创建时间">{order.createdTime}</Descriptions.Item>
        <Descriptions.Item label="SLA 截止" span={2}>
          {order.slaDeadline ? <SlaTag deadline={order.slaDeadline} showDeadline /> : '-'}
        </Descriptions.Item>
      </Descriptions>

      <div>
        <div className="text-xs text-slate-500 mb-1">故障描述</div>
        <div className="text-slate-800 p-3 bg-slate-50 rounded border border-slate-200">{order.description}</div>
      </div>
    </>
  );
};
