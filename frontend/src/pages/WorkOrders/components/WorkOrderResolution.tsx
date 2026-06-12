import React from 'react';
import { Wrench, Package, CheckCircle2 } from 'lucide-react';
import type { WorkOrder } from '../../../types';

interface Props {
  order: WorkOrder;
}

/**
 * 维修详情 + 验收意见 - 抽屉中部
 *  维修详情: resolution 文本 + partsUsed 列表 + 实际总成本
 *  验收意见: verificationNote (带验收人姓名)
 */
export const WorkOrderResolution: React.FC<Props> = ({ order }) => (
  <>
    {order.resolution && (
      <div>
        <div className="text-xs text-slate-500 mb-1 flex items-center gap-1">
          <Wrench size={12} /> 维修详情
        </div>
        <div className="text-slate-800 p-3 bg-green-50 rounded border border-green-100">
          {order.resolution}
        </div>
        {order.partsUsed && order.partsUsed.length > 0 && (
          <div className="mt-2 p-3 bg-blue-50 rounded border border-blue-100">
            <div className="text-xs text-blue-500 font-medium mb-2">使用备件</div>
            {order.partsUsed.map((p, i) => (
              <div key={i} className="flex items-center gap-3 text-sm py-1">
                <Package size={12} className="text-blue-500" />
                <span className="flex-1">{p.partName}</span>
                <span className="text-slate-500">x {p.qty}</span>
                {p.unitPrice !== undefined && <span className="text-slate-700">¥{p.unitPrice * p.qty}</span>}
              </div>
            ))}
            {order.costActual !== undefined && (
              <div className="text-right text-sm font-bold text-blue-600 mt-2 pt-2 border-t border-blue-200">
                总成本: ¥{order.costActual}
              </div>
            )}
          </div>
        )}
      </div>
    )}

    {order.verificationNote && (
      <div>
        <div className="text-xs text-slate-500 mb-1 flex items-center gap-1">
          <CheckCircle2 size={12} /> 验收意见 {order.verifier && `· ${order.verifier}`}
        </div>
        <div className="text-slate-800 p-3 bg-amber-50 rounded border border-amber-100">
          {order.verificationNote}
        </div>
      </div>
    )}
  </>
);
