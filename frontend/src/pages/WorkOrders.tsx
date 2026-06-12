import React, { useState, useEffect, useMemo } from 'react';
import {
  Drawer, Form, Timeline, message,
  Steps, Alert, Descriptions, Card, Button, Tag, Badge, Space,
} from 'antd';
import {
  Plus, Mic, Square, Sparkles, FileText, Play, Send, CheckCircle2, XCircle,
  UserCheck, Clock, Wrench, Package, User, Ban,
} from 'lucide-react';
import { useStore, useWorkOrders, useDevices } from '../store/selectors';
import { useResponsive } from '../hooks/useResponsive';
import { useUIState } from '../hooks/useUIState';
import { useSearchParams } from 'react-router-dom';
import type { WorkOrder, WorkOrderType, WorkOrderPriority, WorkOrderStatus } from '../types';
import EmptyState from '../components/common/EmptyState';
import { ExportButton } from '../components/ExportButton';
import CollaborationPanel from '../components/CollaborationPanel';
import { WorkOrderStats } from './WorkOrders/components/WorkOrderStats';
import { WorkOrderFilters } from './WorkOrders/components/WorkOrderFilters';
import { WorkOrderTable, type WorkOrderTableActions } from './WorkOrders/components/WorkOrderTable';
import { CreateOrderModal } from './WorkOrders/components/CreateOrderModal';
import {
  AssignModal, SubmitVerifyModal, VerifyModal, RejectModal, CancelModal,
} from './WorkOrders/components/WorkOrderActionModals';
import { LinkageSection } from './WorkOrders/components/LinkageSection';

const TYPE_LABELS: Record<WorkOrderType, string> = {
  repair: '维修', maintenance: '保养', inspection: '巡检',
};
const PRIORITY_COLORS: Record<WorkOrderPriority, string> = { high: 'red', medium: 'orange', low: 'blue' };
const PRIORITY_LABELS: Record<WorkOrderPriority, string> = { high: '紧急', medium: '普通', low: '低' };
const STATUS_COLORS: Record<WorkOrderStatus, 'default' | 'processing' | 'success' | 'error'> = {
  pending: 'default',
  assigned: 'processing',
  in_progress: 'processing',
  verified: 'default',
  closed: 'success',
  cancelled: 'error',
};
const STATUS_LABELS: Record<WorkOrderStatus, string> = {
  pending: '待派工',
  assigned: '已派工',
  in_progress: '进行中',
  verified: '待验收',
  closed: '已关闭',
  cancelled: '已取消',
};
/** 生命周期阶段 - 用于顶部 Stepper 展示 */
const LIFECYCLE_STEPS: { status: WorkOrderStatus; title: string }[] = [
  { status: 'pending', title: '创建' },
  { status: 'assigned', title: '派工' },
  { status: 'in_progress', title: '执行' },
  { status: 'verified', title: '验收' },
  { status: 'closed', title: '关闭' },
];

const WorkOrders: React.FC = () => {
  const orders = useWorkOrders();
  const devices = useDevices();
  const { isMobile } = useResponsive();
  const {
    addWorkOrder, assignWorkOrder, startWorkOrder, submitVerifyWorkOrder,
    verifyWorkOrder, rejectVerifyWorkOrder, cancelWorkOrder,
    state, linkKbToWorkOrder, unlinkKbFromWorkOrder,
    reservePartForWorkOrder, unreservePartForWorkOrder,
  } = useStore();
  const alerts = state.alerts;
  const parts = state.parts;
  const documents = state.documents;
  const qa = state.qa;
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<WorkOrder | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<{ text: string; extracted: { cause: string; action: string; parts: string } } | null>(null);
  const [form] = Form.useForm();
  const [createForm] = Form.useForm();
  const [assignForm] = Form.useForm();
  const [verifyForm] = Form.useForm();
  const [rejectForm] = Form.useForm();
  const [cancelForm] = Form.useForm();
  const [submitForm] = Form.useForm();
  const [searchText, setSearchText] = useState('');
  const [filterStatus, setFilterStatus] = useState<WorkOrderStatus | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  // 步骤弹窗 (Step 2.3: 8 个 useState<boolean> 合并为 1 个 useUIState)
  const [stepModal, stepModalActions] = useUIState(['assign', 'submit', 'verify', 'reject', 'cancel', 'reservePicker']);
  const [partsUsed, setPartsUsed] = useState<{ partName: string; qty: number; unitPrice?: number }[]>([]);

  // 从 URL 参数预填（用于从 Dashboard 告警一键派工跳转）
  useEffect(() => {
    const device = searchParams.get('device');
    const msg = searchParams.get('msg');
    if (device) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 故意: URL 预填, 仅首次生效
      setIsCreateModalOpen(true);
      createForm.setFieldsValue({
        device,
        type: 'repair',
        priority: 'high',
        description: msg ? `【来自告警工单】${decodeURIComponent(msg)}` : '【来自告警工单】请检查该设备运行状态',
      });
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

  // 当前选中工单的生命周期索引
  const currentStepIndex = useMemo(() => {
    if (!selectedOrder) return -1;
    if (selectedOrder.status === 'cancelled') return -1;
    return LIFECYCLE_STEPS.findIndex(s => s.status === selectedOrder.status);
  }, [selectedOrder]);

  // === 操作处理 ===
  const openDrawer = (record: WorkOrder) => {
    setSelectedOrder(record);
    setIsDrawerOpen(true);
    setAiAnalysis(null);
    form.resetFields();
  };

  const closeDrawer = () => {
    setIsDrawerOpen(false);
    setAiAnalysis(null);
    form.resetFields();
    setPartsUsed([]);
  };

  const handleStart = (id: string) => {
    startWorkOrder(id, '当前用户');
    message.success('已开始执行工单');
  };

  const openAssign = (record: WorkOrder) => {
    setSelectedOrder(record);
    assignForm.resetFields();
    stepModalActions.open('assign');
  };
  const handleAssign = async () => {
    if (!selectedOrder) return;
    try {
      const values = await assignForm.validateFields();
      assignWorkOrder(selectedOrder.id, values.assignee, '当前用户');
      message.success(`已派工给 ${values.assignee}`);
      stepModalActions.close('assign');
      assignForm.resetFields();
    } catch { /* 校验失败 */ }
  };

  const openSubmit = (record: WorkOrder) => {
    setSelectedOrder(record);
    submitForm.resetFields();
    setPartsUsed([]);
    stepModalActions.open('submit');
  };
  const handleSubmitVerify = async () => {
    if (!selectedOrder) return;
    try {
      const values = await submitForm.validateFields();
      submitVerifyWorkOrder(selectedOrder.id, {
        resolution: values.resolution,
        partsUsed: partsUsed.length > 0 ? partsUsed : undefined,
        costActual: values.costActual,
        operator: selectedOrder.assignee,
      });
      message.success('已提交验收，等待审核');
      stepModalActions.close('submit');
      submitForm.resetFields();
      setPartsUsed([]);
    } catch { /* 校验失败 */ }
  };

  const openVerify = (record: WorkOrder) => {
    setSelectedOrder(record);
    verifyForm.resetFields();
    stepModalActions.open('verify');
  };
  const handleVerify = async () => {
    if (!selectedOrder) return;
    try {
      const values = await verifyForm.validateFields();
      verifyWorkOrder(selectedOrder.id, {
        verifier: values.verifier,
        note: values.note,
        operator: values.verifier,
      });
      message.success('验收通过，工单已关闭');
      stepModalActions.close('verify');
      verifyForm.resetFields();
    } catch { /* 校验失败 */ }
  };

  const openReject = (record: WorkOrder) => {
    setSelectedOrder(record);
    rejectForm.resetFields();
    stepModalActions.open('reject');
  };
  const handleReject = async () => {
    if (!selectedOrder) return;
    try {
      const values = await rejectForm.validateFields();
      rejectVerifyWorkOrder(selectedOrder.id, {
        verifier: values.verifier,
        note: values.note,
        operator: values.verifier,
      });
      message.warning('已退回返工');
      stepModalActions.close('reject');
      rejectForm.resetFields();
    } catch { /* 校验失败 */ }
  };

  const openCancel = (record: WorkOrder) => {
    setSelectedOrder(record);
    cancelForm.resetFields();
    stepModalActions.open('cancel');
  };
  const handleCancel = async () => {
    if (!selectedOrder) return;
    try {
      const values = await cancelForm.validateFields();
      cancelWorkOrder(selectedOrder.id, values.reason, '当前用户');
      message.info('工单已取消');
      stepModalActions.close('cancel');
      cancelForm.resetFields();
    } catch { /* 校验失败 */ }
  };

  const handleCreate = async () => {
    try {
      const values = await createForm.validateFields();
      const newOrder = addWorkOrder({
        ...values,
        status: 'pending',
        creator: '当前用户',
      });
      message.success(`工单 ${newOrder.id} 创建成功`);
      setIsCreateModalOpen(false);
      createForm.resetFields();
    } catch { /* 校验失败 */ }
  };

  // === 统计 ===
  const stats = useMemo(() => ({
    pending: orders.filter(o => o.status === 'pending').length,
    assigned: orders.filter(o => o.status === 'assigned').length,
    inProgress: orders.filter(o => o.status === 'in_progress').length,
    verified: orders.filter(o => o.status === 'verified').length,
    closed: orders.filter(o => o.status === 'closed').length,
    urgent: orders.filter(o => o.priority === 'high' && !['closed', 'cancelled'].includes(o.status)).length,
  }), [orders]);

  // 表格行 action 处理器 (提取到子组件, 这里只构造 actions 对象)
  const tableActions: WorkOrderTableActions = React.useMemo(() => ({
    openAssign:  openAssign,
    openCancel:   openCancel,
    handleStart:  handleStart,
    openSubmit:   openSubmit,
    openVerify:   openVerify,
    openReject:   openReject,
    openDrawer:   openDrawer,
  }), [openAssign, openCancel, handleStart, openSubmit, openVerify, openReject, openDrawer]);

  // === AI 语音输入 ===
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
      // 自动填充备件清单
      setPartsUsed([{ partName: 'SKF-6004 轴承', qty: 1, unitPrice: 280 }]);
    }, 2500);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center gap-3 flex-wrap">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">维保工单</h2>
          <p className="text-slate-500">设备维保任务 · 全生命周期管理 · AI 辅助报告</p>
        </div>
        <Space wrap>
          <ExportButton<WorkOrder>
            prefix="工单列表"
            sheetName="工单"
            data={orders}
            columns={[
              { title: '工单号', key: 'id' },
              { title: '设备编号', key: 'device' },
              { title: '类型', key: 'type' },
              { title: '优先级', key: 'priority' },
              { title: '状态', key: 'status' },
              { title: '创建时间', key: 'createdAt' },
              { title: '创建人', key: 'creator' },
              { title: '描述', key: 'description' },
            ]}
          />
          <Button type="primary" icon={<Plus size={18} aria-hidden="true" />} size="large" onClick={() => setIsCreateModalOpen(true)}>
            创建工单
          </Button>
        </Space>
      </div>

      {/* 顶部统计卡片 */}
      <WorkOrderStats orders={orders} />

      <WorkOrderFilters
        searchText={searchText}
        onSearchChange={setSearchText}
        filterStatus={filterStatus}
        onFilterStatusChange={setFilterStatus}
        stats={stats}
      />

      <div className="bg-surface rounded-lg shadow-sm border border-border overflow-hidden">
        {filteredOrders.length > 0 ? (
          <WorkOrderTable
            orders={filteredOrders}
            actions={tableActions}
          />
        ) : orders.length > 0 ? (
          <div className="p-8 text-center text-slate-400">没有匹配的工单</div>
        ) : (
          <EmptyState description="暂无工单" action={<Button type="primary" icon={<Plus size={16} />} onClick={() => setIsCreateModalOpen(true)}>创建第一条工单</Button>} />
        )}
      </div>

      {/* ===== 创建工单 ===== */}
      <CreateOrderModal
        open={isCreateModalOpen}
        onCancel={() => setIsCreateModalOpen(false)}
        onOk={handleCreate}
        devices={devices}
      />

      {/* ===== 派工弹窗 ===== */}
      <AssignModal
        open={stepModal.assign}
        order={selectedOrder}
        onCancel={() => stepModalActions.close('assign')}
        onOk={handleAssign}
        form={assignForm}
      />

      {/* ===== 提交验收弹窗 (执行完成) ===== */}
      <SubmitVerifyModal
        open={stepModal.submit}
        order={selectedOrder}
        onCancel={() => stepModalActions.close('submit')}
        onOk={handleSubmitVerify}
        form={submitForm}
        partsUsed={partsUsed}
        setPartsUsed={setPartsUsed}
      />

      {/* ===== 验收通过弹窗 ===== */}
      <VerifyModal
        open={stepModal.verify}
        onCancel={() => stepModalActions.close('verify')}
        onOk={handleVerify}
        form={verifyForm}
      />

      {/* ===== 验收退回弹窗 ===== */}
      <RejectModal
        open={stepModal.reject}
        onCancel={() => stepModalActions.close('reject')}
        onOk={handleReject}
        form={rejectForm}
      />

      {/* ===== 取消工单弹窗 ===== */}
      <CancelModal
        open={stepModal.cancel}
        onCancel={() => stepModalActions.close('cancel')}
        onOk={handleCancel}
        form={cancelForm}
      />

      {/* ===== 详情抽屉 ===== */}
      <Drawer
        title={selectedOrder ? `工单详情 · ${selectedOrder.id}` : '工单详情'}
        size="large"
        onClose={closeDrawer}
        open={isDrawerOpen}
        styles={{ wrapper: { width: isMobile ? '100%' : 1100 } }}
      >
        {selectedOrder && (
          <div className={isMobile ? 'flex flex-col gap-4 h-full overflow-y-auto' : 'flex gap-4 h-full'}>
            <div className="flex-1 min-w-0 space-y-6 overflow-y-auto pr-1">
            {/* 生命周期 Stepper */}
            <Card size="small" className="bg-slate-50">
              <div className="text-xs text-slate-500 mb-3 flex items-center gap-1">
                <Clock size={12} /> 生命周期进度
              </div>
              {selectedOrder.status === 'cancelled' ? (
                <Alert type="error" showIcon message="工单已取消" description={selectedOrder.cancelReason} />
              ) : (
                <Steps
                  size="small"
                  current={currentStepIndex}
                  status={selectedOrder.status === 'verified' ? 'process' : undefined}
                  items={LIFECYCLE_STEPS.map(s => ({ title: s.title }))}
                />
              )}
            </Card>

            {/* 基本信息 */}
            <Descriptions title="基本信息" size="small" column={2} bordered>
              <Descriptions.Item label="工单编号">{selectedOrder.id}</Descriptions.Item>
              <Descriptions.Item label="当前状态">
                <Badge status={STATUS_COLORS[selectedOrder.status]} text={STATUS_LABELS[selectedOrder.status]} />
              </Descriptions.Item>
              <Descriptions.Item label="关联设备">{selectedOrder.device}</Descriptions.Item>
              <Descriptions.Item label="工单类型">
                <Tag>{TYPE_LABELS[selectedOrder.type]}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="优先级">
                <Tag color={PRIORITY_COLORS[selectedOrder.priority]}>{PRIORITY_LABELS[selectedOrder.priority]}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="负责人">
                <span><User size={12} className="inline mr-1" />{selectedOrder.assignee || '未指派'}</span>
              </Descriptions.Item>
              <Descriptions.Item label="创建人">{selectedOrder.creator || '-'}</Descriptions.Item>
              <Descriptions.Item label="创建时间">{selectedOrder.createdTime}</Descriptions.Item>
              <Descriptions.Item label="SLA 截止" span={2}>
                {selectedOrder.slaDeadline ? <SlaTag deadline={selectedOrder.slaDeadline} showDeadline /> : '-'}
              </Descriptions.Item>
            </Descriptions>

            <div>
              <div className="text-xs text-slate-500 mb-1">故障描述</div>
              <div className="text-slate-800 p-3 bg-slate-50 rounded border border-slate-200">{selectedOrder.description}</div>
            </div>

            {/* ====== P2-3 全链路联动区 ====== */}
            <LinkageSection
              order={selectedOrder}
              device={devices.find(d => d.id === selectedOrder.device) || null}
              alerts={alerts}
              parts={parts}
              documents={documents}
              qa={qa}
              allWorkOrders={orders}
              onLinkKb={(kbKey) => {
                linkKbToWorkOrder(selectedOrder.id, kbKey);
                message.success('已关联到知识库');
              }}
              onUnlinkKb={(kbKey) => {
                unlinkKbFromWorkOrder(selectedOrder.id, kbKey);
                message.info('已取消关联');
              }}
              onReservePart={(partKey, qty) => {
                reservePartForWorkOrder(selectedOrder.id, partKey, qty);
                message.success(`已为工单预留备件 × ${qty}`);
              }}
              onUnreservePart={(partKey) => {
                unreservePartForWorkOrder(selectedOrder.id, partKey);
                message.info('已释放备件预留');
              }}
            />

            {selectedOrder.resolution && (
              <div>
                <div className="text-xs text-slate-500 mb-1 flex items-center gap-1">
                  <Wrench size={12} /> 维修详情
                </div>
                <div className="text-slate-800 p-3 bg-green-50 rounded border border-green-100">
                  {selectedOrder.resolution}
                </div>
                {selectedOrder.partsUsed && selectedOrder.partsUsed.length > 0 && (
                  <div className="mt-2 p-3 bg-blue-50 rounded border border-blue-100">
                    <div className="text-xs text-blue-500 font-medium mb-2">使用备件</div>
                    {selectedOrder.partsUsed.map((p, i) => (
                      <div key={i} className="flex items-center gap-3 text-sm py-1">
                        <Package size={12} className="text-blue-500" />
                        <span className="flex-1">{p.partName}</span>
                        <span className="text-slate-500">x {p.qty}</span>
                        {p.unitPrice !== undefined && <span className="text-slate-700">¥{p.unitPrice * p.qty}</span>}
                      </div>
                    ))}
                    {selectedOrder.costActual !== undefined && (
                      <div className="text-right text-sm font-bold text-blue-600 mt-2 pt-2 border-t border-blue-200">
                        总成本: ¥{selectedOrder.costActual}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {selectedOrder.verificationNote && (
              <div>
                <div className="text-xs text-slate-500 mb-1 flex items-center gap-1">
                  <CheckCircle2 size={12} /> 验收意见 {selectedOrder.verifier && `· ${selectedOrder.verifier}`}
                </div>
                <div className="text-slate-800 p-3 bg-amber-50 rounded border border-amber-100">
                  {selectedOrder.verificationNote}
                </div>
              </div>
            )}

            {/* AI 辅助汇报 + 维修详情表单 (进行中可填) */}
            {selectedOrder.status === 'in_progress' && (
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
                    <div className="text-slate-600 italic mb-3 text-sm bg-slate-50 p-3 rounded border border-slate-100">
                      "{aiAnalysis.text}"
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      <div className="bg-orange-50 border border-orange-100 p-2 rounded">
                        <div className="text-[10px] text-orange-400 font-bold uppercase">根本原因</div>
                        <div className="text-xs text-orange-800">{aiAnalysis.extracted.cause}</div>
                      </div>
                      <div className="bg-green-50 border border-green-100 p-2 rounded">
                        <div className="text-[10px] text-green-400 font-bold uppercase">采取措施</div>
                        <div className="text-xs text-green-800">{aiAnalysis.extracted.action}</div>
                      </div>
                      <div className="bg-blue-50 border border-blue-100 p-2 rounded">
                        <div className="text-[10px] text-blue-400 font-bold uppercase">使用备件</div>
                        <div className="text-xs text-blue-800">{aiAnalysis.extracted.parts}</div>
                      </div>
                    </div>
                  </div>
                )}
                <div className="flex gap-2">
                  <Button type="primary" icon={<Send size={14} />} onClick={() => openSubmit(selectedOrder)}>
                    提交验收
                  </Button>
                </div>
              </div>
            )}

            {/* 上下文操作按钮 */}
            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200">
              {selectedOrder.status === 'pending' && (
                <>
                  <Button type="primary" icon={<UserCheck size={14} />} onClick={() => openAssign(selectedOrder)}>派工</Button>
                  <Button danger icon={<Ban size={14} />} onClick={() => openCancel(selectedOrder)}>取消工单</Button>
                </>
              )}
              {selectedOrder.status === 'assigned' && (
                <>
                  <Button type="primary" icon={<Play size={14} />} onClick={() => handleStart(selectedOrder.id)}>开始执行</Button>
                  <Button icon={<UserCheck size={14} />} onClick={() => openAssign(selectedOrder)}>改派</Button>
                </>
              )}
              {selectedOrder.status === 'in_progress' && (
                <Button type="primary" icon={<Send size={14} />} onClick={() => openSubmit(selectedOrder)}>提交验收</Button>
              )}
              {selectedOrder.status === 'verified' && (
                <>
                  <Button type="primary" icon={<CheckCircle2 size={14} />} onClick={() => openVerify(selectedOrder)}>验收通过</Button>
                  <Button danger icon={<XCircle size={14} />} onClick={() => openReject(selectedOrder)}>退回返工</Button>
                </>
              )}
              {['closed', 'cancelled'].includes(selectedOrder.status) && (
                <Alert type="info" showIcon message="工单已结束" description="如需重启，请创建新工单。" />
              )}
            </div>

            {/* 执行历史 */}
            <div>
              <h3 className="font-bold text-slate-800 mb-3 flex items-center gap-1">
                <FileText size={14} /> 执行历史
              </h3>
              {(selectedOrder.history && selectedOrder.history.length > 0) ? (
                <Timeline
                  items={selectedOrder.history.map((h) => ({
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
            </div>

            {/* 右侧协作面板 (P4-2) */}
            <div className={isMobile ? 'w-full' : 'w-[380px] flex-shrink-0 h-full'}>
              <CollaborationPanel workOrder={selectedOrder} embedded />
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
};

export default WorkOrders;
