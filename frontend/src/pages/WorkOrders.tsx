import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Drawer, Form, Button, Space, message } from 'antd';
import { Plus } from 'lucide-react';
import { useStore, useWorkOrders, useDevices } from '../store/selectors';
import { useResponsive } from '../hooks/useResponsive';
import { useUIState } from '../hooks/useUIState';
import { useFormAction } from '../hooks/useFormAction';
import { useSearchParams } from 'react-router-dom';
import type { WorkOrder, WorkOrderStatus } from '../types';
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
import { WorkOrderOverview } from './WorkOrders/components/WorkOrderOverview';
import { WorkOrderResolution } from './WorkOrders/components/WorkOrderResolution';
import { WorkOrderAIReport } from './WorkOrders/components/WorkOrderAIReport';
import { WorkOrderActions } from './WorkOrders/components/WorkOrderActions';
import { WorkOrderHistory } from './WorkOrders/components/WorkOrderHistory';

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
  // P-rev 2.3: handleCreate 需要把 createWorkOrder 的返回值带回 success/onSettled,
  // useFormAction 的 action 不返回值, 故用 ref 中转
  const createdOrderRef = useRef<WorkOrder | null>(null);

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

  // === 操作处理 ===
  const openDrawer = useCallback((record: WorkOrder) => {
    setSelectedOrder(record);
    setIsDrawerOpen(true);
    setAiAnalysis(null);
  }, []);

  const closeDrawer = useCallback(() => {
    setIsDrawerOpen(false);
    setAiAnalysis(null);
    setPartsUsed([]);
  }, []);

  const handleStart = useCallback((id: string) => {
    startWorkOrder(id, '当前用户');
    message.success('已开始执行工单');
  }, [startWorkOrder]);

  const openAssign = useCallback((record: WorkOrder) => {
    setSelectedOrder(record);
    assignForm.resetFields();
    stepModalActions.open('assign');
  }, [assignForm, stepModalActions]);
  const handleAssign = useFormAction({
    form: assignForm,
    action: (values) => {
      if (!selectedOrder) return;
      assignWorkOrder(selectedOrder.id, (values as { assignee: string }).assignee, '当前用户');
    },
    success: (values) => `已派工给 ${(values as { assignee: string }).assignee}`,
    onSettled: () => {
      stepModalActions.close('assign');
      assignForm.resetFields();
    },
  });

  const openSubmit = useCallback((record: WorkOrder) => {
    setSelectedOrder(record);
    submitForm.resetFields();
    setPartsUsed([]);
    stepModalActions.open('submit');
  }, [submitForm, stepModalActions]);
  const handleSubmitVerify = useFormAction({
    form: submitForm,
    action: (values) => {
      if (!selectedOrder) return;
      submitVerifyWorkOrder(selectedOrder.id, {
        resolution: (values as { resolution: string }).resolution,
        partsUsed: partsUsed.length > 0 ? partsUsed : undefined,
        costActual: (values as { costActual?: number }).costActual,
        operator: selectedOrder.assignee,
      });
    },
    success: '已提交验收，等待审核',
    onSettled: () => {
      stepModalActions.close('submit');
      submitForm.resetFields();
      setPartsUsed([]);
    },
  });

  const openVerify = useCallback((record: WorkOrder) => {
    setSelectedOrder(record);
    verifyForm.resetFields();
    stepModalActions.open('verify');
  }, [verifyForm, stepModalActions]);
  const handleVerify = useFormAction({
    form: verifyForm,
    action: (values) => {
      if (!selectedOrder) return;
      const v = values as { verifier: string; note: string };
      verifyWorkOrder(selectedOrder.id, {
        verifier: v.verifier,
        note: v.note,
        operator: v.verifier,
      });
    },
    success: '验收通过，工单已关闭',
    onSettled: () => {
      stepModalActions.close('verify');
      verifyForm.resetFields();
    },
  });

  const openReject = useCallback((record: WorkOrder) => {
    setSelectedOrder(record);
    rejectForm.resetFields();
    stepModalActions.open('reject');
  }, [rejectForm, stepModalActions]);
  const handleReject = useFormAction({
    form: rejectForm,
    action: (values) => {
      if (!selectedOrder) return;
      const v = values as { verifier: string; note: string };
      rejectVerifyWorkOrder(selectedOrder.id, {
        verifier: v.verifier,
        note: v.note,
        operator: v.verifier,
      });
    },
    success: { kind: 'warning', text: '已退回返工' },
    onSettled: () => {
      stepModalActions.close('reject');
      rejectForm.resetFields();
    },
  });

  const openCancel = useCallback((record: WorkOrder) => {
    setSelectedOrder(record);
    cancelForm.resetFields();
    stepModalActions.open('cancel');
  }, [cancelForm, stepModalActions]);
  const handleCancel = useFormAction({
    form: cancelForm,
    action: (values) => {
      if (!selectedOrder) return;
      cancelWorkOrder(selectedOrder.id, (values as { reason: string }).reason, '当前用户');
    },
    success: { kind: 'info', text: '工单已取消' },
    onSettled: () => {
      stepModalActions.close('cancel');
      cancelForm.resetFields();
    },
  });

  const handleCreate = useFormAction({
    form: createForm,
    action: (values) => {
      const newOrder = addWorkOrder({
        ...(values as Omit<WorkOrder, 'id' | 'createdTime'>),
        status: 'pending',
        creator: '当前用户',
      });
      // success callback 中需要 newOrder.id, 但 action 不返回值; 用 ref 中转
      createdOrderRef.current = newOrder;
    },
    success: () => `工单 ${createdOrderRef.current?.id} 创建成功`,
    onSettled: () => {
      // 只在成功路径 (action 已执行, ref 非空) 才 reset
      if (createdOrderRef.current) {
        setIsCreateModalOpen(false);
        createForm.resetFields();
        createdOrderRef.current = null;
      }
    },
  });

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
  const tableActions: WorkOrderTableActions = useMemo(() => ({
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
      // P-rev: 之前写入孤儿 form, 现改为预填 submitForm 让用户可在提交验收时看到 AI 识别的内容
      submitForm.setFieldsValue({ resolution: mockText });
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
              <WorkOrderOverview order={selectedOrder} />

              {/* P2-3 全链路联动区 */}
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

              <WorkOrderResolution order={selectedOrder} />

              {selectedOrder.status === 'in_progress' && (
                <WorkOrderAIReport
                  isRecording={isRecording}
                  aiAnalysis={aiAnalysis}
                  onToggleVoice={handleVoiceInput}
                  onSubmit={() => openSubmit(selectedOrder)}
                />
              )}

              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200">
                <WorkOrderActions order={selectedOrder} actions={tableActions} />
              </div>

              <WorkOrderHistory order={selectedOrder} />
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
