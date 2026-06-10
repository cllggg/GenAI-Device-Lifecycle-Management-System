import React, { useState } from 'react';
import { Tabs, Table, Button, Modal, Form, Input, Select, Tag, message, Popconfirm } from 'antd';
import { Plus, Edit3, Trash2, BookOpen, MessageCircle } from 'lucide-react';
import { useDocuments, useQA, useStore } from '../store';
import type { KbDocument, QAEntry, QAStatus } from '../types';
import EmptyState from '../components/common/EmptyState';

const STATUS_TAG: Record<QAStatus, { color: string; text: string }> = {
  pending: { color: 'default', text: '待审核' },
  verified: { color: 'success', text: '已采纳' },
  rejected: { color: 'error', text: '已驳回' },
};

const KnowledgeBase: React.FC = () => {
  const docs = useDocuments();
  const qa = useQA();
  const { addDocument, updateDocument, deleteDocument, addQA, updateQA, approveQA } = useStore();

  const [docModalOpen, setDocModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<KbDocument | null>(null);
  const [qaModalOpen, setQaModalOpen] = useState(false);
  const [qaDetailOpen, setQaDetailOpen] = useState(false);
  const [selectedQA, setSelectedQA] = useState<QAEntry | null>(null);
  const [docForm] = Form.useForm();
  const [qaForm] = Form.useForm();

  const docColumns = [
    { title: '标题', dataIndex: 'title', key: 'title', render: (t: string) => <span className="font-medium">{t}</span> },
    { title: '分类', dataIndex: 'category', key: 'category', render: (c: string) => <Tag color="blue">{c}</Tag> },
    { title: '作者', dataIndex: 'author', key: 'author' },
    { title: '更新时间', dataIndex: 'updatedAt', key: 'updatedAt' },
    {
      title: '操作', key: 'actions',
      render: (_: any, record: KbDocument) => (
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
    { title: '提问者', dataIndex: 'asker', key: 'asker', render: (a?: string) => a ?? '-' },
    { title: '更新时间', dataIndex: 'updatedAt', key: 'updatedAt', render: (t?: string) => t ?? '-' },
    {
      title: '操作', key: 'actions',
      render: (_: any, record: QAEntry) => record.status === 'pending' ? (
        <div className="flex gap-1">
          <Button type="link" size="small" onClick={() => { approveQA(record.key); message.success('已采纳'); }}>
            采纳
          </Button>
          <Button type="link" size="small" danger onClick={() => {
            updateQA(record.key, { status: 'rejected' as QAStatus });
            message.success('已驳回');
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
            <div className="flex gap-2">
              <Tag color="purple">{selectedQA.category}</Tag>
              <Tag color={STATUS_TAG[selectedQA.status].color}>{STATUS_TAG[selectedQA.status].text}</Tag>
              <span className="text-xs text-slate-400">置信度 {Math.round(selectedQA.confidence * 100)}%</span>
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

            <section>
              <h4 className="text-sm font-medium text-slate-500 mb-1">来源</h4>
              <div className="text-xs text-slate-500 font-mono">{selectedQA.source}</div>
            </section>

            <section className="text-xs text-slate-400 border-t pt-2">
              提问人: {selectedQA.asker ?? '-'}  ·  更新: {selectedQA.updatedAt ?? '-'}
            </section>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default KnowledgeBase;
