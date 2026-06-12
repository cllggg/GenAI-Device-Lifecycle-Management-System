import React, { useState } from 'react';
import { Tabs, Table, Button, Modal, Form, Input, Select, Tag, message, Popconfirm, Tooltip, Alert, Popover } from 'antd';
import { Plus, Edit3, Trash2, BookOpen, MessageCircle, CheckCircle2, XCircle, AlertTriangle, ShieldCheck, Wrench, Link2 } from 'lucide-react';
import { useDocuments, useQA, useStore } from '../store/selectors';
import { useCurrentUser } from '../hooks/useAuth';
import type { KbDocument, QAEntry, QAStatus } from '../types';
import EmptyState from '../components/common/EmptyState';
import { workOrdersUsingKb } from '../utils/linkage';

const STATUS_TAG: Record<QAStatus, { color: string; text: string }> = {
  pending: { color: 'default', text: '待审核' },
  verified: { color: 'success', text: '已采纳' },
  rejected: { color: 'error', text: '已驳回' },
};

/** AI 置信度阈值；低于此值建议人工复核 */
const CONFIDENCE_THRESHOLD = 0.7;

const KnowledgeBase: React.FC = () => {
  const docs = useDocuments();
  const qa = useQA();
  const auth = useCurrentUser();
  const { addDocument, updateDocument, deleteDocument, addQA, updateQA, state } = useStore();
  const workOrders = state.workOrders;

  const [docModalOpen, setDocModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<KbDocument | null>(null);
  const [qaModalOpen, setQaModalOpen] = useState(false);
  const [qaDetailOpen, setQaDetailOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [selectedQA, setSelectedQA] = useState<QAEntry | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [docForm] = Form.useForm();
  const [qaForm] = Form.useForm();

  // 审核统计
  const pendingCount = qa.filter(q => q.status === 'pending').length;
  const verifiedCount = qa.filter(q => q.status === 'verified').length;
  const rejectedCount = qa.filter(q => q.status === 'rejected').length;
  const lowConfidencePending = qa.filter(q => q.status === 'pending' && q.confidence < CONFIDENCE_THRESHOLD).length;

  const docColumns = [
    { title: '标题', dataIndex: 'title', key: 'title', render: (t: string) => <span className="font-medium">{t}</span> },
    { title: '分类', dataIndex: 'category', key: 'category', render: (c: string) => <Tag color="blue">{c}</Tag> },
    { title: '作者', dataIndex: 'author', key: 'author' },
    { title: '更新时间', dataIndex: 'updatedAt', key: 'updatedAt' },
    {
      title: '引用', key: 'linked',
      width: 110,
      render: (_: unknown, record: KbDocument) => {
        const orders = workOrdersUsingKb(record.key, workOrders);
        if (orders.length === 0) return <span className="text-slate-300 text-xs">-</span>;
        const content = (
          <div className="text-xs space-y-1 max-w-xs">
            <div className="font-medium text-slate-700 mb-1">被以下工单引用：</div>
            {orders.map(o => (
              <div key={o.id} className="flex items-center gap-2 text-slate-600">
                <Wrench size={10} className="text-blue-500" />
                <span className="font-mono">{o.id}</span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-500">{o.device}</span>
                <Tag className="text-[10px] mr-0 ml-auto" color={
                  o.status === 'pending' ? 'default' :
                  o.status === 'assigned' ? 'cyan' :
                  o.status === 'in_progress' ? 'processing' :
                  o.status === 'verified' ? 'gold' : 'default'
                }>{o.status}</Tag>
              </div>
            ))}
          </div>
        );
        return (
          <Popover content={content} title={null} trigger="hover">
            <Tag color="blue" className="cursor-pointer" icon={<Link2 size={10} />}>
              {orders.length} 张工单
            </Tag>
          </Popover>
        );
      },
    },
    {
      title: '操作', key: 'actions',
      render: (_: unknown, record: KbDocument) => (
        <div className="flex gap-1">
          <Button size="small" type="text" icon={<Edit3 size={14} />} onClick={() => {
            setEditingDoc(record);
            docForm.setFieldsValue(record);
            setDocModalOpen(true);
          }} />
          <Popconfirm title="确定删除？" onConfirm={() => { deleteDocument(record.key); message.success('已删除'); }}>
            <Button size="small" type="text" danger icon={<Trash2 size={14} />} />
          </Popconfirm>
        </div>
      ),
    },
  ];

  const qaColumns = [
    {
      title: '问题', dataIndex: 'question', key: 'question',
      render: (text: string, record: QAEntry) => (
        <a
          className="text-slate-800 hover:text-primary"
          onClick={() => { setSelectedQA(record); setQaDetailOpen(true); }}
        >
          {text}
        </a>
      ),
    },
    { title: '分类', dataIndex: 'category', key: 'category', render: (c: string) => <Tag color="purple">{c}</Tag> },
    {
      title: '状态', dataIndex: 'status', key: 'status',
      render: (s: QAStatus) => <Tag color={STATUS_TAG[s].color}>{STATUS_TAG[s].text}</Tag>,
    },
    {
      title: '置信度', dataIndex: 'confidence', key: 'confidence',
      render: (c: number) => {
        const pct = Math.round(c * 100);
        const color = c >= CONFIDENCE_THRESHOLD ? 'text-green-600' : 'text-amber-600';
        return (
          <Tooltip title={c < CONFIDENCE_THRESHOLD ? '置信度偏低，建议人工复核' : ''}>
            <span className={`font-mono text-xs ${color}`}>
              {pct}%{c < CONFIDENCE_THRESHOLD && <AlertTriangle size={10} className="inline ml-0.5 -mt-0.5" />}
            </span>
          </Tooltip>
        );
      },
    },
    { title: '提问者', dataIndex: 'asker', key: 'asker', render: (a?: string) => a ?? '-' },
    { title: '更新时间', dataIndex: 'updatedAt', key: 'updatedAt', render: (t?: string) => t ?? '-' },
    {
      title: '引用', key: 'linked',
      width: 110,
      render: (_: unknown, record: QAEntry) => {
        const orders = workOrdersUsingKb(record.key, workOrders);
        if (orders.length === 0) return <span className="text-slate-300 text-xs">-</span>;
        const content = (
          <div className="text-xs space-y-1 max-w-xs">
            <div className="font-medium text-slate-700 mb-1">被以下工单引用：</div>
            {orders.map(o => (
              <div key={o.id} className="flex items-center gap-2 text-slate-600">
                <Wrench size={10} className="text-blue-500" />
                <span className="font-mono">{o.id}</span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-500">{o.device}</span>
                <Tag className="text-[10px] mr-0 ml-auto" color={
                  o.status === 'pending' ? 'default' :
                  o.status === 'assigned' ? 'cyan' :
                  o.status === 'in_progress' ? 'processing' :
                  o.status === 'verified' ? 'gold' : 'default'
                }>{o.status}</Tag>
              </div>
            ))}
          </div>
        );
        return (
          <Popover content={content} title={null} trigger="hover">
            <Tag color="purple" className="cursor-pointer" icon={<Link2 size={10} />}>
              {orders.length} 张工单
            </Tag>
          </Popover>
        );
      },
    },
    {
      title: '操作', key: 'actions',
      render: (_: unknown, record: QAEntry) => record.status === 'pending' ? (
        <div className="flex gap-1">
          <Button type="text" size="small" style={{ color: '#16a34a' }} icon={<CheckCircle2 size={14} />} onClick={() => {
            updateQA(record.key, {
              status: 'verified' as QAStatus,
              reviewer: auth?.name || '当前用户',
              reviewedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
            });
            message.success('已采纳');
          }}>
            采纳
          </Button>
          <Button type="text" size="small" danger icon={<XCircle size={14} />} onClick={() => {
            setSelectedQA(record);
            setRejectReason('');
            setRejectModalOpen(true);
          }}>
            驳回
          </Button>
        </div>
      ) : (
        <Button type="link" size="small" onClick={() => { setSelectedQA(record); setQaDetailOpen(true); }}>
          详情
        </Button>
      ),
    },
  ];

  const handleDocSubmit = async () => {
    try {
      const values = await docForm.validateFields();
      if (editingDoc) {
        updateDocument(editingDoc.key, { ...values, updatedAt: new Date().toISOString().slice(0, 10) });
        message.success('已更新');
      } else {
        addDocument({
          ...values,
          key: `doc-${Date.now()}`,
          updatedAt: new Date().toISOString().slice(0, 10),
        });
        message.success('已新增');
      }
      setDocModalOpen(false);
      docForm.resetFields();
      setEditingDoc(null);
    } catch { /* 校验失败 */ }
  };

  const handleQaSubmit = async () => {
    try {
      const values = await qaForm.validateFields();
      addQA({
        ...values,
        asker: '当前用户',
        updatedAt: new Date().toISOString().slice(0, 10),
        status: 'pending',
      });
      message.success('已提交，等待审核');
      setQaModalOpen(false);
      qaForm.resetFields();
    } catch { /* 校验失败 */ }
  };

  const handleRejectSubmit = () => {
    if (!selectedQA) return;
    if (!rejectReason.trim()) {
      message.warning('请填写驳回原因');
      return;
    }
    updateQA(selectedQA.key, {
      status: 'rejected' as QAStatus,
      reviewer: auth?.name || '当前用户',
      reviewedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      rejectionReason: rejectReason.trim(),
    });
    message.success('已驳回');
    setRejectModalOpen(false);
    setSelectedQA(null);
    setRejectReason('');
  };

  const items = [
    {
      key: 'docs',
      label: <span><BookOpen size={14} className="inline mr-1" /> 知识文档 ({docs.length})</span>,
      children: (
        <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
          <div className="flex justify-end mb-4">
            <Button type="primary" icon={<Plus size={16} />} onClick={() => {
              setEditingDoc(null);
              docForm.resetFields();
              setDocModalOpen(true);
            }}>新建文档</Button>
          </div>
          {docs.length > 0 ? <Table columns={docColumns} dataSource={docs} rowKey="key" /> : <EmptyState description="暂无文档" />}
        </div>
      ),
    },
    {
      key: 'qa',
      label: <span><MessageCircle size={14} className="inline mr-1" /> 问答库 ({qa.length})</span>,
      children: (
        <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
          <div className="flex justify-end mb-4">
            <Button type="primary" icon={<Plus size={16} />} onClick={() => setQaModalOpen(true)}>提交问题</Button>
          </div>
          {qa.length > 0 ? <Table columns={qaColumns} dataSource={qa} rowKey="key" /> : <EmptyState description="暂无问答" />}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">知识库管理</h1>
        <p className="text-slate-500">维护设备手册、SOP 文档与专家问答</p>
      </div>

      {/* 审核统计概览 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center">
            <AlertTriangle size={18} className="text-amber-500" />
          </div>
          <div>
            <div className="text-xs text-slate-500">待审核</div>
            <div className="text-xl font-semibold text-slate-800">{pendingCount}</div>
            {lowConfidencePending > 0 && (
              <div className="text-[11px] text-amber-600">低置信 {lowConfidencePending}</div>
            )}
          </div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-green-50 flex items-center justify-center">
            <CheckCircle2 size={18} className="text-green-500" />
          </div>
          <div>
            <div className="text-xs text-slate-500">已采纳</div>
            <div className="text-xl font-semibold text-slate-800">{verifiedCount}</div>
          </div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center">
            <XCircle size={18} className="text-red-500" />
          </div>
          <div>
            <div className="text-xs text-slate-500">已驳回</div>
            <div className="text-xl font-semibold text-slate-800">{rejectedCount}</div>
          </div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center">
            <ShieldCheck size={18} className="text-blue-500" />
          </div>
          <div>
            <div className="text-xs text-slate-500">知识库总量</div>
            <div className="text-xl font-semibold text-slate-800">{qa.length + docs.length}</div>
            <div className="text-[11px] text-slate-400">问答 {qa.length} · 文档 {docs.length}</div>
          </div>
        </div>
      </div>

      {lowConfidencePending > 0 && (
        <Alert
          type="warning"
          showIcon
          message={`有 ${lowConfidencePending} 条问答置信度低于 ${Math.round(CONFIDENCE_THRESHOLD * 100)}%`}
          description="系统建议人工优先复核这些问答，以避免错误信息进入知识库。"
        />
      )}

      <Tabs items={items} />

      <Modal
        title={editingDoc ? '编辑文档' : '新建文档'}
        open={docModalOpen}
        onCancel={() => { setDocModalOpen(false); docForm.resetFields(); setEditingDoc(null); }}
        onOk={handleDocSubmit}
        width={600}
        okText="保存"
      >
        <Form form={docForm} layout="vertical" className="mt-4">
          <Form.Item label="标题" name="title" rules={[{ required: true }]}>
            <Input placeholder="请输入标题" />
          </Form.Item>
          <Form.Item label="分类" name="category" rules={[{ required: true }]}>
            <Select placeholder="选择分类">
              <Select.Option value="操作手册">操作手册</Select.Option>
              <Select.Option value="维保指南">维保指南</Select.Option>
              <Select.Option value="故障处理">故障处理</Select.Option>
              <Select.Option value="安全规范">安全规范</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item label="作者" name="author" rules={[{ required: true }]}>
            <Input placeholder="作者姓名" />
          </Form.Item>
          <Form.Item label="摘要" name="summary">
            <Input.TextArea rows={3} placeholder="简述本文核心内容" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="提交新问题"
        open={qaModalOpen}
        onCancel={() => { setQaModalOpen(false); qaForm.resetFields(); }}
        onOk={handleQaSubmit}
        okText="提交"
      >
        <Form form={qaForm} layout="vertical" className="mt-4">
          <Form.Item label="问题" name="question" rules={[{ required: true }]}>
            <Input placeholder="请描述您的问题" />
          </Form.Item>
          <Form.Item label="分类" name="category" rules={[{ required: true }]}>
            <Select placeholder="选择分类">
              <Select.Option value="故障排查">故障排查</Select.Option>
              <Select.Option value="操作规范">操作规范</Select.Option>
              <Select.Option value="维护建议">维护建议</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item label="详细描述" name="description">
            <Input.TextArea rows={3} placeholder="补充背景信息..." />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={qaDetailOpen}
        onCancel={() => setQaDetailOpen(false)}
        footer={null}
        width={680}
        title={selectedQA?.question}
      >
        {selectedQA && (
          <div className="space-y-4">
            <div className="flex gap-2 items-center flex-wrap">
              <Tag color="purple">{selectedQA.category}</Tag>
              <Tag color={STATUS_TAG[selectedQA.status].color}>{STATUS_TAG[selectedQA.status].text}</Tag>
              <span className="text-xs text-slate-400">置信度 {Math.round(selectedQA.confidence * 100)}%</span>
              {selectedQA.confidence < CONFIDENCE_THRESHOLD && (
                <Tag color="warning" icon={<AlertTriangle size={12} />}>低置信度</Tag>
              )}
            </div>

            <section>
              <h4 className="text-sm font-medium text-slate-500 mb-1">回答</h4>
              <div className="bg-slate-50 p-3 rounded text-slate-700 text-sm whitespace-pre-wrap">
                {selectedQA.answer}
              </div>
            </section>

            {selectedQA.description && (
              <section>
                <h4 className="text-sm font-medium text-slate-500 mb-1">补充描述</h4>
                <div className="bg-slate-50 p-3 rounded text-slate-700 text-sm whitespace-pre-wrap">
                  {selectedQA.description}
                </div>
              </section>
            )}

            {selectedQA.rejectionReason && (
              <section>
                <h4 className="text-sm font-medium text-red-500 mb-1 flex items-center gap-1">
                  <XCircle size={14} /> 驳回原因
                </h4>
                <div className="bg-red-50 border border-red-200 p-3 rounded text-red-700 text-sm whitespace-pre-wrap">
                  {selectedQA.rejectionReason}
                </div>
              </section>
            )}

            <section>
              <h4 className="text-sm font-medium text-slate-500 mb-1">来源</h4>
              <div className="text-xs text-slate-500 font-mono">{selectedQA.source}</div>
            </section>

            <section className="text-xs text-slate-400 border-t pt-2 space-y-1">
              <div>提问人: {selectedQA.asker ?? '-'}  ·  更新: {selectedQA.updatedAt ?? '-'}</div>
              {selectedQA.reviewer && (
                <div className="flex items-center gap-1 text-slate-500">
                  <ShieldCheck size={12} />
                  审核人: {selectedQA.reviewer}  ·  审核时间: {selectedQA.reviewedAt ?? '-'}
                </div>
              )}
            </section>
          </div>
        )}
      </Modal>

      <Modal
        title={
          <div className="flex items-center gap-2">
            <XCircle size={18} className="text-red-500" />
            <span>驳回问答</span>
          </div>
        }
        open={rejectModalOpen}
        onCancel={() => {
          setRejectModalOpen(false);
          setSelectedQA(null);
          setRejectReason('');
        }}
        onOk={handleRejectSubmit}
        okText="确认驳回"
        cancelText="取消"
        okButtonProps={{ danger: true }}
        width={520}
      >
        {selectedQA && (
          <div className="space-y-3 mt-2">
            <Alert
              type="info"
              showIcon
              message="驳回将记录原因并通知提问者"
              description="请务必填写清晰的驳回原因，以便提问者理解并改进。"
            />
            <div className="bg-slate-50 p-3 rounded text-sm">
              <div className="text-xs text-slate-500 mb-1">待驳回问题</div>
              <div className="text-slate-700">{selectedQA.question}</div>
            </div>
            <div>
              <div className="text-sm font-medium text-slate-700 mb-1">
                驳回原因 <span className="text-red-500">*</span>
              </div>
              <Input.TextArea
                rows={4}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="例如：答案与设备实际参数不符，建议重新查询维修手册确认"
                maxLength={200}
                showCount
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {['答案不准确', '来源不可靠', '重复问题', '问题描述不清'].map((reason) => (
                <Button
                  key={reason}
                  size="small"
                  onClick={() => setRejectReason(reason)}
                >
                  {reason}
                </Button>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default KnowledgeBase;
