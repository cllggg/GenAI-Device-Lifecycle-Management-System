import React, { useState, useEffect } from 'react';
import { Table, Button, Tag, Space, Drawer, Form, Input, Select, Timeline, Modal, Badge, message } from 'antd';
import { Plus, Filter, Mic, Square, Sparkles, FileText, Play } from 'lucide-react';
import { useStore, useWorkOrders, useDevices } from '../store';
import { useSearchParams } from 'react-router-dom';
import type { WorkOrder, WorkOrderType, WorkOrderPriority, WorkOrderStatus } from '../types';
import EmptyState from '../components/common/EmptyState';

const TYPE_LABELS: Record<WorkOrderType, string> = {
  repair: '维修', maintenance: '保养', inspection: '巡检',
};
const PRIORITY_COLORS: Record<WorkOrderPriority, string> = { high: 'red', medium: 'orange', low: 'blue' };
const PRIORITY_LABELS: Record<WorkOrderPriority, string> = { high: '紧急', medium: '普通', low: '低' };
const STATUS_COLORS: Record<WorkOrderStatus, string> = { pending: 'default', in_progress: 'processing', completed: 'success' };
const STATUS_LABELS: Record<WorkOrderStatus, string> = { pending: '待处理', in_progress: '进行中', completed: '已完成' };

const WorkOrders: React.FC = () => {
  const orders = useWorkOrders();
  const devices = useDevices();
  const { addWorkOrder, updateWorkOrder } = useStore();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<WorkOrder | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<any>(null);
  const [form] = Form.useForm();
  const [createForm] = Form.useForm();
  const [searchText, setSearchText] = useState('');
  const [filterStatus, setFilterStatus] = useState<WorkOrderStatus | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  // 从 URL 参数预填（用于从 Dashboard 告警一键派工跳转）
  useEffect(() => {
    const device = searchParams.get('device');
    const msg = searchParams.get('msg');
    if (device) {
      setIsCreateModalOpen(true);
      createForm.setFieldsValue({
        device,
        type: 'repair',
        priority: 'high',
        description: msg ? `【来自告警工单】${decodeURIComponent(msg)}` : '【来自告警工单】请检查该设备运行状态',
      });
      // 清理 URL 参数，避免刷新重复触发
      setSearchParams({}, { replace: true });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredOrders = orders.filter(o => {
    const matchSearch = !searchText ||
      o.id.toLowerCase().includes(searchText.toLowerCase()) ||
      o.device.toLowerCase().includes(searchText.toLowerCase()) ||
      o.description.toLowerCase().includes(searchText.toLowerCase()) ||
      o.assignee.toLowerCase().includes(searchText.toLowerCase());
    const matchStatus = !filterStatus || o.status === filterStatus;
    return matchSearch && matchStatus;
  });

  const handleStartProgress = (id: string) => {
    updateWorkOrder(id, {
      status: 'in_progress',
      history: [
        ...(orders.find(o => o.id === id)?.history || []),
        { time: new Date().toISOString().replace('T', ' ').slice(0, 16), event: '开始处理', color: 'blue' },
      ],
    });
    message.success('已开始处理');
  };

  const columns = [
    { title: '工单编号', dataIndex: 'id', key: 'id', render: (text: string) => <span className="font-mono font-medium">{text}</span> },
    { title: '设备名称', dataIndex: 'device', key: 'device' },
    {
      title: '类型', dataIndex: 'type', key: 'type',
      render: (t: WorkOrderType) => <Tag>{TYPE_LABELS[t]}</Tag>,
    },
    {
      title: '优先级', dataIndex: 'priority', key: 'priority',
      render: (p: WorkOrderPriority) => <Tag color={PRIORITY_COLORS[p]}>{PRIORITY_LABELS[p]}</Tag>,
    },
    {
      title: '状态', dataIndex: 'status', key: 'status',
      render: (s: WorkOrderStatus) => <Badge status={STATUS_COLORS[s] as any} text={STATUS_LABELS[s]} />,
    },
    { title: '负责人', dataIndex: 'assignee', key: 'assignee' },
    { title: '创建时间', dataIndex: 'createdTime', key: 'createdTime' },
    {
      title: '操作', key: 'actions',
      render: (_: any, record: WorkOrder) => (
        <Space size="small">
          {record.status === 'pending' && (
            <Button
              type="link"
              size="small"
              icon={<Play size={12} />}
              onClick={() => handleStartProgress(record.id)}
            >
              开始处理
            </Button>
          )}
          <Button type="link" size="small" onClick={() => { setSelectedOrder(record); setIsDrawerOpen(true); }}>
            查看 / 编辑
          </Button>
        </Space>
      ),
    },
  ];

  const handleVoiceInput = () => {
    setIsRecording(!isRecording);
    if (isRecording) return;
    message.loading({ content: '正在聆听... 请说话', key: 'voice' });
    setTimeout(() => {
      message.success({ content: '语音处理完成', key: 'voice' });
      setIsRecording(false);
      const mockText = '发现主轴轴承磨损严重。已更换新的 SKF-6004 轴承。同时加注了润滑油并进行了试机，目前一切正常。';
      setAiAnalysis({
        text: mockText,
        extracted: {
          cause: '轴承磨损',
          action: '更换部件',
          parts: '主轴轴承 (SKF-6004) x1',
        },
      });
      form.setFieldsValue({ resolution: mockText });
    }, 2500);
  };

  const handleCompleteOrder = () => {
    if (!selectedOrder) return;
    const resolution = form.getFieldValue('resolution') || aiAnalysis?.text || '';
    updateWorkOrder(selectedOrder.id, {
      status: 'completed',
      resolution,
      history: [
        ...(selectedOrder.history || []),
        { time: new Date().toISOString().replace('T', ' ').slice(0, 16), event: '工单已完成', color: 'green' },
      ],
    });
    message.success('工单已完成');
    setIsDrawerOpen(false);
    setSelectedOrder(null);
    setAiAnalysis(null);
    form.resetFields();
  };

  const handleCreate = async () => {
    try {
      const values = await createForm.validateFields();
      const newOrder = addWorkOrder({
        ...values,
        status: 'pending',
      });
      message.success(`工单 ${newOrder.id} 创建成功`);
      setIsCreateModalOpen(false);
      createForm.resetFields();
    } catch {
      // 校验失败
    }
  };

  const inProgress = orders.filter(o => o.status === 'in_progress').length;
  const urgent = orders.filter(o => o.priority === 'high' && o.status !== 'completed').length;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">维保工单</h1>
          <p className="text-slate-500">设备维保任务管理与 AI 辅助报告</p>
        </div>
        <Button type="primary" icon={<Plus size={18} />} size="large" onClick={() => setIsCreateModalOpen(true)}>
          创建工单
        </Button>
      </div>

      <div className="bg-surface rounded-lg p-4 shadow-sm border border-border flex flex-wrap gap-4 items-center">
        <Input
          prefix={<Filter size={16} />}
          placeholder="搜索工单编号 / 设备 / 描述..."
          className="max-w-xs"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          allowClear
        />
        <Select
          placeholder="筛选状态"
          allowClear
          style={{ width: 140 }}
          value={filterStatus}
          onChange={(v) => setFilterStatus(v ?? null)}
          options={[
            { value: 'pending', label: '待处理' },
            { value: 'in_progress', label: '进行中' },
            { value: 'completed', label: '已完成' },
          ]}
        />
        <div className="flex-1" />
        <Space>
          <Tag color="processing">进行中: {inProgress}</Tag>
          <Tag color="error">紧急: {urgent}</Tag>
        </Space>
      </div>

      <div className="bg-surface rounded-lg shadow-sm border border-border overflow-hidden">
        {filteredOrders.length > 0 ? (
          <Table columns={columns} dataSource={filteredOrders} rowKey="id" />
        ) : orders.length > 0 ? (
          <div className="p-8 text-center text-slate-400">没有匹配的工单</div>
        ) : (
          <EmptyState description="暂无工单" action={<Button type="primary" icon={<Plus size={16} />} onClick={() => setIsCreateModalOpen(true)}>创建第一条工单</Button>} />
        )}
      </div>

      {/* 创建工单弹窗 */}
      <Modal
        title="创建新工单"
        open={isCreateModalOpen}
        onCancel={() => setIsCreateModalOpen(false)}
        onOk={handleCreate}
        width={600}
      >
        <Form form={createForm} layout="vertical" className="mt-4">
          <Form.Item label="关联设备" name="device" rules={[{ required: true, message: '请选择设备' }]}>
            <Select
              showSearch
              placeholder="选择设备"
              optionFilterProp="label"
              options={devices.map(d => ({
                value: d.id,
                label: `${d.id} - ${d.name}`,
              }))}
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
                { value: 'high', label: '紧急' },
                { value: 'medium', label: '普通' },
                { value: 'low', label: '低' },
              ]} />
            </Form.Item>
          </div>
          <Form.Item label="故障描述 / 任务说明" name="description" rules={[{ required: true, message: '请输入描述' }]}>
            <Input.TextArea rows={3} placeholder="请输入详细描述..." />
          </Form.Item>
          <Form.Item label="指派负责人" name="assignee">
            <Select placeholder="请选择负责人" allowClear options={[
              { value: '张工', label: '张工 (高级工程师)' },
              { value: '李工', label: '李工 (中级工程师)' },
              { value: '王工', label: '王工 (初级工程师)' },
            ]} />
          </Form.Item>
        </Form>
      </Modal>

      {/* 详情抽屉 */}
      <Drawer
        title="工单详情"
        size="large"
        onClose={() => { setIsDrawerOpen(false); setAiAnalysis(null); form.resetFields(); }}
        open={isDrawerOpen}
        extra={
          <Button type="primary" icon={<FileText size={14} />} onClick={handleCompleteOrder}>
            完成工单
          </Button>
        }
      >
        {selectedOrder && (
          <div className="space-y-8">
            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg">
              <div>
                <span className="text-slate-500 text-sm">关联设备</span>
                <div className="font-bold text-lg">{selectedOrder.device}</div>
              </div>
              <div>
                <span className="text-slate-500 text-sm">当前状态</span>
                <div>
                  <Tag color={STATUS_COLORS[selectedOrder.status] as any}>
                    {STATUS_LABELS[selectedOrder.status]}
                  </Tag>
                </div>
              </div>
              <div className="col-span-2">
                <span className="text-slate-500 text-sm">故障描述</span>
                <div className="text-slate-800">{selectedOrder.description}</div>
              </div>
            </div>

            <div className="border border-indigo-100 bg-indigo-50/50 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-indigo-900 flex items-center gap-2">
                  <Mic size={20} /> AI 辅助汇报
                </h3>
                <Button
                  type={isRecording ? 'primary' : 'default'}
                  danger={isRecording}
                  shape="circle"
                  icon={isRecording ? <Square size={20} fill="currentColor" /> : <Mic size={20} />}
                  size="large"
                  onClick={handleVoiceInput}
                  className={isRecording ? 'animate-pulse' : ''}
                />
              </div>

              <p className="text-sm text-indigo-600 mb-4">
                点击麦克风，直接描述维修经过。AI 将自动识别并填充表单。
              </p>

              {aiAnalysis && (
                <div className="bg-white rounded-lg p-4 border border-indigo-100 shadow-sm mb-4">
                  <div className="text-xs font-bold text-indigo-500 uppercase tracking-wider mb-2 flex items-center gap-2">
                    <Sparkles size={12} /> AI 智能识别
                  </div>
                  <div className="text-slate-600 italic mb-4 text-sm bg-slate-50 p-3 rounded border border-slate-100">
                    "{aiAnalysis.text}"
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="bg-orange-50 border border-orange-100 p-2 rounded">
                      <div className="text-xs text-orange-400 font-bold uppercase">根本原因</div>
                      <div className="text-sm text-orange-800">{aiAnalysis.extracted.cause}</div>
                    </div>
                    <div className="bg-green-50 border border-green-100 p-2 rounded">
                      <div className="text-xs text-green-400 font-bold uppercase">采取措施</div>
                      <div className="text-sm text-green-800">{aiAnalysis.extracted.action}</div>
                    </div>
                    <div className="bg-blue-50 border border-blue-100 p-2 rounded">
                      <div className="text-xs text-blue-400 font-bold uppercase">使用备件</div>
                      <div className="text-sm text-blue-800">{aiAnalysis.extracted.parts}</div>
                    </div>
                  </div>
                </div>
              )}

              <Form layout="vertical" form={form}>
                <Form.Item label="维修详情" name="resolution">
                  <Input.TextArea rows={4} placeholder="请描述执行的维修工作..." />
                </Form.Item>
              </Form>
            </div>

            <div>
              <h3 className="font-bold text-slate-800 mb-4">执行历史</h3>
              <Timeline
                items={[
                  ...((selectedOrder.history || []) as any[]),
                ]}
              />
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
};

export default WorkOrders;
