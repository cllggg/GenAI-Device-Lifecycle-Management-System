import React, { useState } from 'react';
import { 
  Table, 
  Button, 
  Tag, 
  Space, 
  Drawer, 
  Form, 
  Input, 
  Select, 
  Timeline,
  Modal,
  Badge,
  message
} from 'antd';
import { 
  Plus, 
  Filter, 
  Mic, 
  Square, 
  Sparkles
} from 'lucide-react';
import type { ColumnsType } from 'antd/es/table';

interface WorkOrder {
  key: string;
  id: string;
  device: string;
  type: 'repair' | 'maintenance' | 'inspection';
  priority: 'high' | 'medium' | 'low';
  status: 'pending' | 'in_progress' | 'completed';
  assignee: string;
  createdTime: string;
  description: string;
}

const WorkOrders: React.FC = () => {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<WorkOrder | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<any>(null);
  const [form] = Form.useForm();

  const orders: WorkOrder[] = [
    {
      key: '1',
      id: 'WO-20231025-01',
      device: 'CNC-001 立式加工中心',
      type: 'repair',
      priority: 'high',
      status: 'in_progress',
      assignee: '张工',
      createdTime: '2023-10-25 09:30',
      description: 'PHM 系统检测到主轴振动预警。'
    },
    {
      key: '2',
      id: 'WO-20231024-05',
      device: 'ROBOT-03 协作机器人',
      type: 'maintenance',
      priority: 'medium',
      status: 'pending',
      assignee: '待指派',
      createdTime: '2023-10-24 14:00',
      description: '月度例行润滑保养。'
    }
  ];

  const columns: ColumnsType<WorkOrder> = [
    { title: '工单编号', dataIndex: 'id', key: 'id', render: text => <span className="font-mono font-medium">{text}</span> },
    { title: '设备名称', dataIndex: 'device', key: 'device' },
    { 
      title: '类型', 
      dataIndex: 'type', 
      key: 'type',
      render: (type) => {
        const labels = { repair: '维修', maintenance: '保养', inspection: '巡检' };
        return <Tag>{labels[type as keyof typeof labels] || type}</Tag>;
      }
    },
    { 
      title: '优先级', 
      dataIndex: 'priority', 
      key: 'priority',
      render: (p) => {
        const colors = { high: 'red', medium: 'orange', low: 'blue' };
        const labels = { high: '紧急', medium: '普通', low: '低' };
        return <Tag color={colors[p as keyof typeof colors]}>{labels[p as keyof typeof labels]}</Tag>;
      }
    },
    { 
      title: '状态', 
      dataIndex: 'status', 
      key: 'status',
      render: (s) => {
        const colors = { pending: 'default', in_progress: 'processing', completed: 'success' };
        const labels = { pending: '待处理', in_progress: '进行中', completed: '已完成' };
        return <Badge status={colors[s as keyof typeof colors] as any} text={labels[s as keyof typeof labels]} />;
      }
    },
    { title: '负责人', dataIndex: 'assignee', key: 'assignee' },
    {
      title: '操作',
      key: 'actions',
      render: (_, record) => (
        <Button type="link" onClick={() => { setSelectedOrder(record); setIsDrawerOpen(true); }}>查看 / 编辑</Button>
      )
    }
  ];

  const handleVoiceInput = () => {
    setIsRecording(!isRecording);
    if (!isRecording) {
      // Start recording simulation
      message.loading({ content: '正在聆听... 请说话', key: 'voice' });
      setTimeout(() => {
        message.success({ content: '语音处理完成', key: 'voice' });
        setIsRecording(false);
        // Simulate AI Processing
        const mockText = "发现主轴轴承磨损严重。已更换新的 SKF-6004 轴承。同时加注了润滑油并进行了试机，目前一切正常。";
        setAiAnalysis({
          text: mockText,
          extracted: {
            cause: "轴承磨损",
            action: "更换部件",
            parts: "主轴轴承 (SKF-6004) x1"
          }
        });
        form.setFieldsValue({
          resolution: mockText,
        });
      }, 3000);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
           <h1 className="text-2xl font-bold text-slate-800">维保工单</h1>
           <p className="text-slate-500">设备维保任务管理与 AI 辅助报告</p>
        </div>
        <Button 
          type="primary" 
          icon={<Plus size={18} />} 
          size="large"
          onClick={() => setIsCreateModalOpen(true)}
        >
          创建工单
        </Button>
      </div>

      <div className="bg-surface rounded-lg p-4 shadow-sm border border-border flex gap-4">
        <Input prefix={<Filter size={16} />} placeholder="搜索工单..." className="max-w-xs" />
        <div className="flex-1" />
        <Space>
          <Tag color="processing">进行中: 5</Tag>
          <Tag color="error">紧急: 2</Tag>
        </Space>
      </div>

      <Table columns={columns} dataSource={orders} className="bg-surface rounded-lg shadow-sm border border-border" />

      {/* 创建工单弹窗 */}
      <Modal
        title="创建新工单"
        open={isCreateModalOpen}
        onCancel={() => setIsCreateModalOpen(false)}
        onOk={() => {
          message.success('工单创建成功');
          setIsCreateModalOpen(false);
        }}
        width={600}
      >
        <Form layout="vertical" className="mt-4">
          <Form.Item label="关联设备" name="device" rules={[{ required: true }]}>
            <Select placeholder="请选择设备">
              <Select.Option value="CNC-001">CNC-001 立式加工中心</Select.Option>
              <Select.Option value="ROBOT-03">ROBOT-03 协作机器人</Select.Option>
            </Select>
          </Form.Item>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item label="工单类型" name="type" rules={[{ required: true }]}>
              <Select placeholder="请选择类型">
                <Select.Option value="repair">维修</Select.Option>
                <Select.Option value="maintenance">保养</Select.Option>
                <Select.Option value="inspection">巡检</Select.Option>
              </Select>
            </Form.Item>
            <Form.Item label="优先级" name="priority" rules={[{ required: true }]}>
              <Select placeholder="请选择优先级">
                <Select.Option value="high">紧急</Select.Option>
                <Select.Option value="medium">普通</Select.Option>
                <Select.Option value="low">低</Select.Option>
              </Select>
            </Form.Item>
          </div>
          <Form.Item label="故障描述 / 任务说明" name="description" rules={[{ required: true }]}>
            <Input.TextArea rows={3} placeholder="请输入详细描述..." />
          </Form.Item>
          <Form.Item label="指派负责人" name="assignee">
            <Select placeholder="请选择负责人">
              <Select.Option value="张工">张工 (高级工程师)</Select.Option>
              <Select.Option value="李工">李工 (中级工程师)</Select.Option>
              <Select.Option value="王工">王工 (初级工程师)</Select.Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>

      <Drawer
        title="工单详情"
        size="large"
        onClose={() => setIsDrawerOpen(false)}
        open={isDrawerOpen}
        extra={<Button type="primary">完成工单</Button>}
      >
        {selectedOrder && (
          <div className="space-y-8">
            {/* Header Info */}
            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg">
              <div>
                <span className="text-slate-500 text-sm">关联设备</span>
                <div className="font-bold text-lg">{selectedOrder.device}</div>
              </div>
              <div>
                <span className="text-slate-500 text-sm">当前状态</span>
                <div>
                  <Tag color="blue">
                    {{ pending: '待处理', in_progress: '进行中', completed: '已完成' }[selectedOrder.status] || selectedOrder.status}
                  </Tag>
                </div>
              </div>
              <div className="col-span-2">
                <span className="text-slate-500 text-sm">故障描述</span>
                <div className="text-slate-800">{selectedOrder.description}</div>
              </div>
            </div>

            {/* AI Reporting Section */}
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
                  className={isRecording ? "animate-pulse" : ""}
                />
              </div>
              
              <p className="text-sm text-indigo-600 mb-4">
                点击麦克风，直接描述维修经过（例如：“更换了轴承并更新了固件”）。AI 将自动识别并填充表单。
              </p>

              {aiAnalysis && (
                <div className="bg-white rounded-lg p-4 border border-indigo-100 shadow-sm mb-4 animate-in fade-in slide-in-from-bottom-4">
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

            {/* Timeline */}
            <div>
              <h3 className="font-bold text-slate-800 mb-4">执行历史</h3>
              <Timeline
                items={[
                  { color: 'green', children: '系统创建 (PHM 报警) - 2023-10-25 09:30' },
                  { color: 'blue', children: '已指派给 张工 - 2023-10-25 09:45' },
                  { color: 'gray', children: '开始处理 - 2023-10-25 10:00' },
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
