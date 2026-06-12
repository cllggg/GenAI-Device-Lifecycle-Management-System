import React from 'react';
import { Empty, Button, Alert, Tag } from 'antd';
import { Cpu, PackageOpen } from 'lucide-react';
import type { Device } from '../../types';

interface DeviceLibraryProps {
  devices: Device[];
  onDragStart: (e: React.DragEvent, d: Device) => void;
  onDragEnd: () => void;
  onCreatePlaceHolder: () => void;
}

/**
 * 设备库 - 展示尚未归位到资产层级的设备, 支持拖拽到左侧树完成归位
 */
export const DeviceLibrary: React.FC<DeviceLibraryProps> = ({
  devices, onDragStart, onDragEnd, onCreatePlaceHolder,
}) => {
  if (devices.length === 0) {
    return (
      <Empty
        image={<PackageOpen size={56} className="text-emerald-300 mx-auto" />}
        description={
          <div>
            <div className="text-slate-500">设备库为空：所有设备均已归位</div>
            <Button size="small" type="link" onClick={onCreatePlaceHolder}>返回树形视图</Button>
          </div>
        }
      />
    );
  }
  return (
    <div>
      <Alert
        type="success"
        showIcon
        className="mb-3"
        message={
          <span>
            <b>设备库</b> 展示了尚未归位到资产层级的设备。将卡片 <b>拖到左侧树</b> 中车间/产线/设备类节点即可完成归位。
          </span>
        }
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {devices.map(d => (
          <div
            key={d.id}
            draggable
            onDragStart={(e) => onDragStart(e, d)}
            onDragEnd={onDragEnd}
            className="border border-slate-200 rounded-lg p-3 bg-gradient-to-br from-white to-slate-50 hover:border-emerald-300 hover:shadow-sm transition-all cursor-grab active:cursor-grabbing"
            title="按住拖拽到左侧树节点完成归位"
          >
            <div className="flex items-center justify-between mb-1">
              <div className="font-semibold text-slate-800 flex items-center gap-1">
                <Cpu size={14} className="text-emerald-600" /> {d.id}
              </div>
              <Tag color={d.status === 'running' ? 'green' : d.status === 'warning' ? 'orange' : 'red'}>
                {d.status === 'running' ? '运行' : d.status === 'warning' ? '预警' : '停机'}
              </Tag>
            </div>
            <div className="text-xs text-slate-500">{d.name}</div>
            <div className="text-[11px] text-slate-400 mt-1">型号：{d.model}</div>
            <div className="text-[11px] text-slate-400">归属：{d.workshop} / {d.line} / {d.category}</div>
            <div className="mt-2 flex items-center gap-2 text-[10px] text-slate-400">
              <span>健康度</span>
              <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className={`h-full ${d.healthScore >= 80 ? 'bg-green-500' : d.healthScore >= 60 ? 'bg-yellow-500' : 'bg-red-500'}`}
                  style={{ width: `${d.healthScore}%` }}
                />
              </div>
              <span className="font-medium text-slate-600">{d.healthScore}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
