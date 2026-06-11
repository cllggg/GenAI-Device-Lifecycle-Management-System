import React from 'react';
import { Row, Col, Card, Statistic } from 'antd';
import type { WorkOrder } from '../../../types';

interface WorkOrderStatsProps {
  orders: WorkOrder[];
}

export const WorkOrderStats: React.FC<WorkOrderStatsProps> = ({ orders }) => {
  const stats = React.useMemo(() => ({
    pending:   orders.filter(o => o.status === 'pending').length,
    assigned:  orders.filter(o => o.status === 'assigned').length,
    inProgress:orders.filter(o => o.status === 'in_progress').length,
    verified:  orders.filter(o => o.status === 'verified').length,
    closed:    orders.filter(o => o.status === 'closed').length,
    urgent:    orders.filter(o => o.priority === 'high' && !['closed','cancelled'].includes(o.status)).length,
  }), [orders]);

  return (
    <Row gutter={12} role="region" aria-label="工单状态统计">
      {[
        { label: '待派工',   value: stats.pending,    color: '#94a3b8' },
        { label: '已派工',   value: stats.assigned,    color: '#06b6d4' },
        { label: '进行中',   value: stats.inProgress,  color: '#3b82f6' },
        { label: '待验收',   value: stats.verified,    color: '#f59e0b' },
        { label: '已关闭',   value: stats.closed,      color: '#22c55e' },
        { label: '紧急未完结',value: stats.urgent,      color: '#ef4444' },
      ].map(({ label, value, color }) => (
        <Col key={label} xs={12} sm={8} md={4}>
          <Card size="small" className="text-center" aria-label={`${label} ${value} 单`}>
            <Statistic title={label} value={value} valueStyle={{ color, fontSize: 22 }} />
          </Card>
        </Col>
      ))}
    </Row>
  );
};
