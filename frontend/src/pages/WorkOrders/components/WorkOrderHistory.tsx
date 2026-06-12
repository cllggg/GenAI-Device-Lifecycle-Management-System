import React from 'react';
import { Timeline } from 'antd';
import { FileText } from 'lucide-react';
import type { WorkOrder } from '../../../types';

interface Props {
  order: WorkOrder;
}

/**
 * 执行历史 - 抽屉底部
 */
export const WorkOrderHistory: React.FC<Props> = ({ order }) => (
  <div>
    <h3 className="font-bold text-slate-800 mb-3 flex items-center gap-1">
      <FileText size={14} /> 执行历史
    </h3>
    {order.history && order.history.length > 0 ? (
      <Timeline
        items={order.history.map((h) => ({
          color: h.color || 'blue',
          children: (
            <div>
              <div className="text-slate-800">{h.event}</div>
              <div className="text-xs text-slate-400 mt-0.5">
                {h.time}
                {h.operator && <span className="ml-2 text-slate-500">操作人: {h.operator}</span>}
              </div>
            </div>
          ),
        }))}
      />
    ) : (
      <div className="text-slate-400 text-sm p-3">暂无历史记录</div>
    )}
  </div>
);
