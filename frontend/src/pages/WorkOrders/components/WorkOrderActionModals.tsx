import React from 'react';
import { Modal, Form, Select, Input, InputNumber, Button, Alert } from 'antd';
import { XCircle, Package, Plus, Wrench, CheckCircle2 } from 'lucide-react';
import type { WorkOrder } from '../../../types';
import { STAFF_OPTIONS, VERIFIER_OPTIONS } from './options';

// ---------------------------------------------------------------------------
// 派工 / 改派
// ---------------------------------------------------------------------------
interface AssignModalProps {
  open: boolean;
  order: WorkOrder | null;
  onCancel: () => void;
  onOk: () => void;
  form: ReturnType<typeof Form.useForm>[0];
}
export const AssignModal: React.FC<AssignModalProps> = ({ open, order, onCancel, onOk, form }) => (
  <Modal
    title={order?.status === 'assigned' ? '改派工单' : '派工'}
    open={open}
    onCancel={onCancel}
    onOk={onOk}
    width={460}
    okText="确认派工"
  >
    {order && (
      <Form form={form} layout="vertical" className="mt-4">
        <div className="mb-3 p-3 bg-slate-50 rounded text-sm">
          <div><b>{order.id}</b> · {order.device}</div>
          <div className="text-slate-500 text-xs mt-1">{order.description}</div>
        </div>
        <Form.Item label="指派给" name="assignee" rules={[{ required: true, message: '请选择负责人' }]}>
          <Select placeholder="选择工程师" options={STAFF_OPTIONS} />
        </Form.Item>
      </Form>
    )}
  </Modal>
);

// ---------------------------------------------------------------------------
// 提交验收 (含备件清单编辑)
// ---------------------------------------------------------------------------
interface SubmitModalProps {
  open: boolean;
  order: WorkOrder | null;
  onCancel: () => void;
  onOk: () => void;
  form: ReturnType<typeof Form.useForm>[0];
  partsUsed: { partName: string; qty: number; unitPrice?: number }[];
  setPartsUsed: React.Dispatch<React.SetStateAction<{ partName: string; qty: number; unitPrice?: number }[]>>;
}
export const SubmitVerifyModal: React.FC<SubmitModalProps> = ({
  open, order, onCancel, onOk, form, partsUsed, setPartsUsed,
}) => (
  <Modal
    title="提交验收"
    open={open}
    onCancel={onCancel}
    onOk={onOk}
    width={640}
    okText="提交验收"
  >
    {order && (
      <div className="mt-4 space-y-4">
        <div className="p-3 bg-blue-50 border border-blue-100 rounded text-sm">
          <div className="text-blue-700 font-medium mb-1">
            <Wrench size={14} className="inline mr-1" /> 执行结果描述
          </div>
          <div className="text-slate-600 text-xs">说明维修过程、更换的备件、试运行结果等</div>
        </div>
        <Form form={form} layout="vertical">
          <Form.Item label="维修详情 / 解决方案" name="resolution" rules={[{ required: true, message: '请填写维修详情' }]}>
            <Input.TextArea rows={4} placeholder="请详细描述维修过程..." />
          </Form.Item>
          <Form.Item label="实际工时成本 (¥)" name="costActual">
            <InputNumber min={0} step={50} placeholder="人工+其他成本" className="w-full" />
          </Form.Item>
        </Form>
        <div>
          <div className="text-sm font-medium mb-2">使用备件清单</div>
          {partsUsed.length === 0 ? (
            <div className="text-slate-400 text-xs p-3 bg-slate-50 rounded text-center">尚未添加备件</div>
          ) : (
            <div className="space-y-2">
              {partsUsed.map((p, i) => (
                <div key={i} className="flex items-center gap-2 text-sm p-2 bg-slate-50 rounded">
                  <Package size={14} className="text-blue-500" />
                  <span className="flex-1">{p.partName}</span>
                  <span className="text-slate-500">x {p.qty}</span>
                  {p.unitPrice && <span className="text-slate-700 font-medium">¥{p.unitPrice * p.qty}</span>}
                  <Button type="text" size="small" danger icon={<XCircle size={12} />} onClick={() => setPartsUsed(partsUsed.filter((_, idx) => idx !== i))} />
                </div>
              ))}
              <div className="text-right text-sm font-bold text-blue-600">
                合计: ¥{partsUsed.reduce((s, p) => s + (p.unitPrice || 0) * p.qty, 0)}
              </div>
            </div>
          )}
          <Button size="small" type="dashed" className="mt-2" icon={<Plus size={12} />} onClick={() => {
            const name = prompt('备件名称');
            if (name) setPartsUsed([...partsUsed, { partName: name, qty: 1, unitPrice: 0 }]);
          }}>添加备件</Button>
        </div>
      </div>
    )}
  </Modal>
);

// ---------------------------------------------------------------------------
// 验收通过
// ---------------------------------------------------------------------------
interface VerifyModalProps {
  open: boolean;
  onCancel: () => void;
  onOk: () => void;
  form: ReturnType<typeof Form.useForm>[0];
}
export const VerifyModal: React.FC<VerifyModalProps> = ({ open, onCancel, onOk, form }) => (
  <Modal
    title="验收工单"
    open={open}
    onCancel={onCancel}
    onOk={onOk}
    width={500}
    okText="验收通过 · 关闭工单"
    okButtonProps={{ type: 'primary', icon: <CheckCircle2 size={14} /> }}
  >
    <Form form={form} layout="vertical" className="mt-4">
      <Alert
        type="success"
        showIcon
        message="确认本次维修已通过验收"
        description="验收通过后，工单将自动关闭并归档。"
        className="mb-4"
      />
      <Form.Item label="验收人" name="verifier" rules={[{ required: true, message: '请选择验收人' }]}>
        <Select placeholder="选择验收人" options={VERIFIER_OPTIONS} />
      </Form.Item>
      <Form.Item label="验收意见" name="note">
        <Input.TextArea rows={3} placeholder="如：试机运行正常 / 振动值已恢复正常 / 可投入生产..." />
      </Form.Item>
    </Form>
  </Modal>
);

// ---------------------------------------------------------------------------
// 验收退回
// ---------------------------------------------------------------------------
interface RejectModalProps {
  open: boolean;
  onCancel: () => void;
  onOk: () => void;
  form: ReturnType<typeof Form.useForm>[0];
}
export const RejectModal: React.FC<RejectModalProps> = ({ open, onCancel, onOk, form }) => (
  <Modal
    title="退回返工"
    open={open}
    onCancel={onCancel}
    onOk={onOk}
    width={500}
    okText="确认退回"
    okButtonProps={{ danger: true, icon: <XCircle size={14} /> }}
  >
    <Form form={form} layout="vertical" className="mt-4">
      <Alert
        type="warning"
        showIcon
        message="退回后工单将回到「进行中」状态"
        description="需填写具体的整改要求，工程师会收到通知。"
        className="mb-4"
      />
      <Form.Item label="验收人" name="verifier" rules={[{ required: true, message: '请选择验收人' }]}>
        <Select placeholder="选择验收人" options={VERIFIER_OPTIONS} />
      </Form.Item>
      <Form.Item label="整改要求 / 退回原因" name="note" rules={[{ required: true, message: '请填写退回原因' }]}>
        <Input.TextArea rows={3} placeholder="例如：试机时仍存在异响 / 振动值未达标准..." />
      </Form.Item>
    </Form>
  </Modal>
);

// ---------------------------------------------------------------------------
// 取消工单
// ---------------------------------------------------------------------------
interface CancelModalProps {
  open: boolean;
  onCancel: () => void;
  onOk: () => void;
  form: ReturnType<typeof Form.useForm>[0];
}
export const CancelModal: React.FC<CancelModalProps> = ({ open, onCancel, onOk, form }) => (
  <Modal
    title="取消工单"
    open={open}
    onCancel={onCancel}
    onOk={onOk}
    width={460}
    okText="确认取消"
    okButtonProps={{ danger: true }}
  >
    <Form form={form} layout="vertical" className="mt-4">
      <Form.Item label="取消原因" name="reason" rules={[{ required: true, message: '请填写取消原因' }]}>
        <Input.TextArea rows={3} placeholder="例如：误报 / 设备已恢复正常 / 重复工单..." />
      </Form.Item>
    </Form>
  </Modal>
);
