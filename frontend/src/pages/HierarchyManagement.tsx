import React, { useState } from 'react';
import { Tree, Button, Modal, Form, Input, Select, message, Space, Popconfirm } from 'antd';
import { Plus, Edit3, Trash2, FolderTree } from 'lucide-react';
import type { DataNode } from 'antd/es/tree';
import { useHierarchy, useStore } from '../store';
import type { AssetNode, NodeType } from '../types';
import EmptyState from '../components/common/EmptyState';

const TYPE_LABELS: Record<NodeType, string> = {
  workshop: '车间', line: '产线', category: '设备类', device: '设备',
};

function flatten(nodes: AssetNode[] | undefined): AssetNode[] {
  if (!nodes) return [];
  return nodes.flatMap(n => [n, ...flatten(n.children)]);
}

function toTreeData(nodes: AssetNode[] | undefined): DataNode[] {
  if (!nodes) return [];
  return nodes.map(n => ({
    key: n.key,
    title: n.title,
    children: toTreeData(n.children),
    meta: n,
  }));
}

const HierarchyManagement: React.FC = () => {
  const hierarchy = useHierarchy();
  const { addNode, updateNode, deleteNode } = useStore();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingNode, setEditingNode] = useState<AssetNode | null>(null);
  const [form] = Form.useForm();

  const allNodes = flatten(hierarchy);
  const treeData = toTreeData(hierarchy);

  const openCreate = (parentKey: string | null) => {
    setEditingNode(null);
    form.resetFields();
    form.setFieldsValue({ parentKey: parentKey ?? undefined });
    setIsModalOpen(true);
  };

  const openEdit = (node: AssetNode) => {
    setEditingNode(node);
    form.setFieldsValue({
      key: node.key,
      title: node.title,
      type: node.type,
      ...node.meta,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      if (editingNode) {
        updateNode(editingNode.key, {
          title: values.title,
          type: values.type,
          meta: {
            model: values.model,
            location: values.location,
            healthModelWebhook: values.healthModelWebhook,
          },
        });
        message.success('已更新');
      } else {
        const newNode: AssetNode = {
          key: `node-${Date.now()}`,
          title: values.title,
          type: values.type,
          parentKey: values.parentKey,
          meta: {
            model: values.model,
            location: values.location,
            healthModelWebhook: values.healthModelWebhook,
          },
          children: [],
        };
        addNode(values.parentKey || null, newNode);
        message.success('已新增');
      }
      setIsModalOpen(false);
      form.resetFields();
      setEditingNode(null);
    } catch {
      // 校验失败
    }
  };

  const handleDelete = (key: string) => {
    deleteNode(key);
    message.success('已删除');
  };

  const renderTitle = (node: any) => {
    const data = node.meta as AssetNode;
    return (
      <div className="flex items-center gap-2 py-1">
        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
          data.type === 'workshop' ? 'bg-blue-50 text-blue-600' :
          data.type === 'line' ? 'bg-indigo-50 text-indigo-600' :
          data.type === 'category' ? 'bg-orange-50 text-orange-600' : 'bg-green-50 text-green-600'
        }`}>
          {TYPE_LABELS[data.type]}
        </span>
        <span className="font-medium text-slate-700">{data.title}</span>
        {data.meta?.model && <span className="text-xs text-slate-400">({data.meta.model})</span>}
        <span className="ml-auto flex items-center gap-1">
          <Button size="small" type="text" icon={<Plus size={14} />} onClick={(e) => { e.stopPropagation(); openCreate(data.key); }} />
          <Button size="small" type="text" icon={<Edit3 size={14} />} onClick={(e) => { e.stopPropagation(); openEdit(data); }} />
          <Popconfirm
            title="确定删除此节点？"
            description="子节点也会被一并删除"
            onConfirm={(e) => { e?.stopPropagation(); handleDelete(data.key); }}
            onCancel={(e) => e?.stopPropagation()}
            okType="danger"
          >
            <Button size="small" type="text" danger icon={<Trash2 size={14} />} onClick={(e) => e.stopPropagation()} />
          </Popconfirm>
        </span>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">资产层级管理</h1>
          <p className="text-slate-500">维护车间-产线-设备类-设备的树形结构</p>
        </div>
        <Space>
          <Button icon={<FolderTree size={16} />} onClick={() => openCreate(null)}>添加根节点</Button>
        </Space>
      </div>

      <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
        {allNodes.length > 0 ? (
          <Tree
            treeData={treeData}
            showLine
            defaultExpandAll
            blockNode
            titleRender={renderTitle}
            selectable={false}
            draggable
          />
        ) : (
          <EmptyState
            description="暂无资产层级"
            action={<Button type="primary" icon={<Plus size={16} />} onClick={() => openCreate(null)}>创建根节点</Button>}
          />
        )}
      </div>

      <Modal
        title={editingNode ? '编辑节点' : '新增节点'}
        open={isModalOpen}
        onCancel={() => { setIsModalOpen(false); form.resetFields(); setEditingNode(null); }}
        onOk={handleSubmit}
        okText="保存"
        cancelText="取消"
        width={520}
      >
        <Form layout="vertical" form={form} className="mt-4">
          {!editingNode && (
            <Form.Item label="父节点" name="parentKey">
              <Select placeholder="不选则为根节点" allowClear>
                {allNodes.map(n => (
                  <Select.Option key={n.key} value={n.key}>
                    {TYPE_LABELS[n.type]} / {n.title}
                  </Select.Option>
                ))}
              </Select>
            </Form.Item>
          )}
          <div className="grid grid-cols-2 gap-4">
            <Form.Item label="节点类型" name="type" rules={[{ required: true, message: '请选择类型' }]}>
              <Select placeholder="选择类型">
                <Select.Option value="workshop">车间</Select.Option>
                <Select.Option value="line">产线</Select.Option>
                <Select.Option value="category">设备类</Select.Option>
                <Select.Option value="device">设备</Select.Option>
              </Select>
            </Form.Item>
            <Form.Item label="名称" name="title" rules={[{ required: true, message: '请输入名称' }]}>
              <Input placeholder="如：A车间 / 1号柔性产线" />
            </Form.Item>
          </div>
          <Form.Item label="型号 (可选)" name="model">
            <Input placeholder="如：Siemens 840D" />
          </Form.Item>
          <Form.Item label="位置 (可选)" name="location">
            <Input placeholder="如：A车间 - 1号线 - 01工位" />
          </Form.Item>
          <Form.Item label="健康模型 Webhook (可选)" name="healthModelWebhook">
            <Input placeholder="https://ai.example.com/webhook/..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default HierarchyManagement;
