import React from 'react';
import { Button, Tag } from 'antd';
import { ArrowLeft, Box, FileText } from 'lucide-react';
import type { Device } from '../../types';
import { STATUS_TAG } from './utils';

interface DeviceHeaderProps {
  device: Device | undefined;
  deviceIdFallback: string;
  onBack: () => void;
  onOpen3D: () => void;
  onViewWorkOrders: () => void;
  /** 3D 按钮是否处于激活态 (用于高亮当前 Tab) */
  highlight3D?: boolean;
}

/**
 * 设备详情页头部 - 返回 / 名称 / 状态 / 3D 入口 / 维保日志
 */
export const DeviceHeader: React.FC<DeviceHeaderProps> = ({
  device, deviceIdFallback, onBack, onOpen3D, onViewWorkOrders, highlight3D,
}) => {
  return (
    <div className="flex items-center gap-4">
      <Button
        icon={<ArrowLeft size={18} />}
        type="text"
        onClick={onBack}
        className="hover:bg-slate-100"
      />
      <div>
        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-3">
          {device?.name ?? `设备 ${deviceIdFallback}`}
          {device && (
            <Tag color={STATUS_TAG[device.status].color}>
              {STATUS_TAG[device.status].text}
            </Tag>
          )}
        </h1>
        <p className="text-slate-500">
          编号: <span className="font-mono">{deviceIdFallback}</span>
          {device?.model && <> | 型号: {device.model}</>}
          {device?.workshop && (
            <> | 位置: {device.workshop} - {device.line}</>
          )}
        </p>
      </div>
      <div className="ml-auto flex gap-3">
        <Button
          icon={<Box size={16} />}
          onClick={onOpen3D}
          className={highlight3D ? 'bg-primary text-white' : ''}
        >
          查看 3D 孪生
        </Button>
        <Button icon={<FileText size={16} />} onClick={onViewWorkOrders}>维保日志</Button>
      </div>
    </div>
  );
};
