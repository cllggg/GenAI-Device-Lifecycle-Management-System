import React from 'react';
import { Modal, Form, Select, Input } from 'antd';
import type { Device } from '../../../types';

interface CreateOrderModalProps {
  open: boolean;
  onCancel: () => void;
  onOk: () => void;
  devices: Device[];
}

const STAFF_OPTIONS = [
  { value: '李工程师', label: '李工程师 (电气)' },
  { value: '王工程师', label: '王工程师 (机械)' },
  { value: '张工程师', label: '张工程师 (液压)' },
  { value: '赵工程师', label: '赵工程师 (智能装备)' },
];

export const CreateOrderModal: React.FC<CreateOrderModalProps> = ({ open, onCancel, onOk, devices }) => (
  <Modal
    title="创建新工单"
    open={open}
    onCancel={onCancel}
    onOk={onOk}
    width={640}
    okText="创建并进入待派工"
  >
    <Form layout="vertical" className="mt-4">
      <Form.Item label="关联设备" name="device" rules={[{ required: true, message: '请选择设备' }]}>
        <Select
          showSearch
          placeholder="选择设备"
          optionFilterProp="label"
          options={devices.map(d => ({ value: d.id, label: `${d.id} - ${d.name}` }))}
        />
      </Form.Item>
      <div className="grid grid-cols-2 gap-4">
        <Form.Item label="工单类型" name="type" rules={[{ required: true, message: '请选择类型' }]}>
          <Select placeholder="请选择类型" options={[
            { value: 'repair', label: '维修' },
            { value: 'maintenance', label: '保养' },
            { value: 'inspection', label: '巡检' },
          ]} />
        </Form.Item>
        <Form.Item label="优先级" name="priority" rules={[{ required: true, message: '请选择优先级' }]}>
          <Select placeholder="请选择优先级" options={[
            { value: 'high', label: '紧急 (SLA 4h)' },
            { value: 'medium', label: '普通 (SLA 24h)' },
            { value: 'low', label: '低 (SLA 72h)' },
          ]} />
        </Form.Item>
      </div>
      <Form.Item label="故障描述 / 任务说明" name="description" rules={[{ required: true, message: '请输入描述' }]}>
        <Input.TextArea rows={3} placeholder="请输入详细描述..." />
      </Form.Item>
      <Form.Item label="指派负责人" name="assignee" tooltip="可在创建时直接指派，也可创建后由调度员派工">
        <Select placeholder="请选择负责人 (可空)" allowClear options={STAFF_OPTIONS} />
      </Form.Item>
    </Form>
  </Modal>
);
