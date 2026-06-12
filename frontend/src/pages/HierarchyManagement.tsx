/**
 * 资产层级管理
 * --------------------------------------------------------------
 * 核心能力：
 *  1) 树形 CRUD：车间 / 产线 / 设备类 / 设备 四级节点的增删改
 *  2) 树内拖拽：使用 AntD Tree 的 onDrop 完成节点 re-parent
 *  3) 设备库拖拽归位：未归位设备拖到目标父节点，扩展孤儿设备归位入口
 *  4) 校验：循环引用、类型不兼容的拖拽将被拒绝并给出原因
 *  5) 检索：节点标题 / 型号 / 位置模糊搜索
 *  6) 路径面包屑 + 统计卡片
 */
import React, { useMemo, useState } from 'react';
import {
  Tree, Button, Modal, Form, Input, Select, message, Space, Popconfirm, Tooltip,
  Input as AntInput, Segmented, Empty, Card, Statistic, Row, Col, Alert,
} from 'antd';
import {
  Plus, Edit3, Trash2, FolderTree, Search, Maximize2, Minimize2,
  Move, Building2, GitBranch, Boxes, Cpu, Layers, PackageOpen,
} from 'lucide-react';
import { useHierarchy, useDevices, useStore } from '../store/selectors';
import type { AssetNode, Device, NodeType } from '../types';
import EmptyState from '../components/common/EmptyState';
import {
  TYPE_LABELS, TYPE_COLORS, TYPE_ICONS,
} from './HierarchyManagement/constants';
import {
  flatten, findPath, collectDeviceKeys, toTreeData, type TreeNode,
} from './HierarchyManagement/utils';
import { DeviceLibrary } from './HierarchyManagement/DeviceLibrary';
import { NodeDetailCard } from './HierarchyManagement/NodeDetailCard';

interface DragPayload {
  /** 'tree' = 树内拖拽；'library' = 从设备库拖入 */
  source: 'tree' | 'library';
  /** 树内拖拽的源节点 key */
  sourceKey?: string;
  /** 设备库拖入的设备 */
  device?: Device;
}

const HierarchyManagement: React.FC = () => {
  const hierarchy = useHierarchy();
  const devices = useDevices();
  const { addNode, updateNode, deleteNode, moveNode } = useStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingNode, setEditingNode] = useState<AssetNode | null>(null);
  const [form] = Form.useForm();

  const [searchKeyword, setSearchKeyword] = useState('');
  const [expandedKeys, setExpandedKeys] = useState<string[]>(() => flatten(hierarchy).map(n => n.key));
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'tree' | 'library'>('tree');

  /** 拖拽过程状态 */
  const [draggingPayload, setDraggingPayload] = useState<DragPayload | null>(null);
  const [hoverKey, setHoverKey] = useState<string | null>(null);

  const allNodes = useMemo(() => flatten(hierarchy), [hierarchy]);
  const treeData = useMemo(() => toTreeData(hierarchy, expandedKeys), [hierarchy, expandedKeys]);

  // 计算未归位设备：在 devices 中存在但不在 hierarchy.type=device 的节点中
  const placedDeviceKeys = useMemo(() => collectDeviceKeys(hierarchy), [hierarchy]);
  const orphanDevices = useMemo(
    () => devices.filter(d => !placedDeviceKeys.has(d.id)),
    [devices, placedDeviceKeys],
  );

  // 搜索过滤
  const filteredTreeData = useMemo<TreeNode[]>(() => {
    const kw = searchKeyword.trim().toLowerCase();
    if (!kw) return treeData as TreeNode[];
    const match = (n: AssetNode): boolean => {
      if (n.title.toLowerCase().includes(kw)) return true;
      if (n.meta?.model?.toLowerCase().includes(kw)) return true;
      if (n.meta?.location?.toLowerCase().includes(kw)) return true;
      return (n.children || []).some(match);
    };
    const filter = (nodes: TreeNode[]): TreeNode[] =>
      nodes
        .map(n => ({ ...n, children: n.children ? filter(n.children as TreeNode[]) : [] }))
        .filter(n => match(n.meta));
    return filter(treeData as TreeNode[]);
  }, [treeData, searchKeyword]);

  // 统计
  const stats = useMemo(() => {
    const flat = allNodes;
    return {
      workshop: flat.filter(n => n.type === 'workshop').length,
      line: flat.filter(n => n.type === 'line').length,
      category: flat.filter(n => n.type === 'category').length,
      device: flat.filter(n => n.type === 'device').length,
      orphan: orphanDevices.length,
    };
  }, [allNodes, orphanDevices]);

  // 面包屑
  const breadcrumb = useMemo(() => {
    if (!selectedKey) return [];
    return findPath(hierarchy, selectedKey) || [];
  }, [hierarchy, selectedKey]);

  // ---------- CRUD ----------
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
      model: node.meta?.model,
      location: node.meta?.location,
      healthModelWebhook: node.meta?.healthModelWebhook,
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
        message.success('已更新节点');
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
        message.success(`已新增${TYPE_LABELS[values.type as NodeType]}`);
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
    if (selectedKey === key) setSelectedKey(null);
    message.success('已删除节点及其子节点');
  };

  // ---------- 树内拖拽（AntD Tree onDrop） ----------
  const onAntTreeDrop: React.ComponentProps<typeof Tree>['onDrop'] = (info) => {
    const dropKey = info.node.key as string;
    const dragKey = info.dragNode.key as string;
    // 计算目标父 key
    let targetKey: string | null = dropKey;
    if (info.dropToGap === true || info.dropPosition === -1) {
      // 放置在该节点之前/之后，作为兄弟节点
      const dropNode = allNodes.find(n => n.key === dropKey);
      targetKey = dropNode?.parentKey || null;
    }
    if (targetKey === dragKey) {
      message.warning('不能将节点拖到自身');
      return;
    }
    const ok = moveNode(dragKey, targetKey);
    if (ok) {
      const dragTitle = (allNodes.find(n => n.key === dragKey)?.title) ?? info.dragNode.key;
      const targetTitle = (allNodes.find(n => n.key === targetKey)?.title) ?? '根';
      message.success(`已将「${dragTitle}」移动到「${targetTitle}」`);
    } else {
      message.error('移动失败：可能存在循环引用或类型不兼容');
    }
  };

  // ---------- 设备库 HTML5 拖拽归位 ----------
  const onLibraryDragStart = (e: React.DragEvent, device: Device) => {
    e.dataTransfer.setData('application/x-genai-device', device.id);
    e.dataTransfer.effectAllowed = 'move';
    setDraggingPayload({ source: 'library', device });
  };

  const onLibraryDragEnd = () => {
    setDraggingPayload(null);
    setHoverKey(null);
  };

  const onHtmlDragOver = (e: React.DragEvent) => {
    if (draggingPayload?.source === 'library') {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
    }
  };

  const onHtmlDrop = (e: React.DragEvent, targetKey: string) => {
    e.preventDefault();
    const deviceId = e.dataTransfer.getData('application/x-genai-device');
    if (!deviceId) return;
    const target = allNodes.find(n => n.key === targetKey);
    if (!target) return;
    if (target.type !== 'category' && target.type !== 'line' && target.type !== 'workshop') {
      message.error(`「${TYPE_LABELS[target.type]}」下无法直接添加设备，请拖到车间/产线/设备类下`);
      return;
    }
    const dev = devices.find(d => d.id === deviceId);
    if (!dev) return;
    const newNode: AssetNode = {
      key: dev.id,
      title: `${dev.id} ${dev.name}`,
      type: 'device',
      parentKey: targetKey,
      meta: {
        model: dev.model,
        location: dev.location,
      },
      children: [],
    };
    addNode(targetKey, newNode);
    message.success(`已将设备「${dev.name}」归位到「${target.title}」`);
    setDraggingPayload(null);
    setHoverKey(null);
  };

  const onRowDragOver = (e: React.DragEvent, key: string) => {
    onHtmlDragOver(e);
    setHoverKey(key);
  };

  const onRowDragLeave = () => setHoverKey(null);

  // ---------- 渲染辅助 ----------
  const renderTitle = (node: TreeNode) => {
    const data = node.meta as AssetNode;
    const isHover = hoverKey === data.key && draggingPayload?.source === 'library';
    const isSelected = selectedKey === data.key;
    return (
      <div
        className={`flex items-center gap-2 py-1.5 px-2 rounded-md transition-colors ${
          isSelected ? 'bg-blue-50 ring-1 ring-blue-300' :
          isHover ? 'bg-emerald-50 ring-1 ring-emerald-300' : 'hover:bg-slate-50'
        }`}
        onClick={(e) => { e.stopPropagation(); setSelectedKey(data.key); }}
        onDragOver={(e) => onRowDragOver(e, data.key)}
        onDragLeave={onRowDragLeave}
        onDrop={(e) => onHtmlDrop(e, data.key)}
      >
        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border flex items-center gap-1 ${TYPE_COLORS[data.type]}`}>
          {TYPE_ICONS[data.type]}
          {TYPE_LABELS[data.type]}
        </span>
        <span className="font-medium text-slate-700">{data.title}</span>
        {data.meta?.model && <span className="text-xs text-slate-400">({data.meta.model})</span>}
        {data.type === 'device' && (
          <span className="text-[10px] text-slate-400">[{data.key}]</span>
        )}
        <span className="ml-auto flex items-center gap-1">
          {(data.type === 'workshop' || data.type === 'line' || data.type === 'category') && (
            <Tooltip title={`新增${TYPE_LABELS[data.type === 'workshop' ? 'line' : data.type === 'line' ? 'category' : 'device']}子节点`}>
              <Button
                size="small" type="text"
                icon={<Plus size={14} />}
                onClick={(e) => { e.stopPropagation(); openCreate(data.key); }}
              />
            </Tooltip>
          )}
          <Tooltip title="编辑">
            <Button size="small" type="text" icon={<Edit3 size={14} />} onClick={(e) => { e.stopPropagation(); openEdit(data); }} />
          </Tooltip>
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

  const expandAll = () => setExpandedKeys(flatten(hierarchy).map(n => n.key));
  const collapseAll = () => setExpandedKeys([]);

  return (
    <div className="space-y-4">
      {/* 顶部标题栏 */}
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <FolderTree className="text-blue-600" /> 资产层级管理
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            维护 <b>车间 → 产线 → 设备类 → 设备</b> 的树形结构；支持树内拖拽与设备库拖拽归位
          </p>
        </div>
        <Space wrap>
          <Segmented
            options={[
              { label: '树形视图', value: 'tree' },
              { label: `设备库 (${orphanDevices.length})`, value: 'library' },
            ]}
            value={viewMode}
            onChange={(v) => setViewMode(v as 'tree' | 'library')}
          />
          <Button icon={<Maximize2 size={14} />} onClick={expandAll}>展开全部</Button>
          <Button icon={<Minimize2 size={14} />} onClick={collapseAll}>折叠全部</Button>
          <Button type="primary" icon={<Plus size={16} />} onClick={() => openCreate(null)}>添加根节点</Button>
        </Space>
      </div>

      {/* 统计卡片 */}
      <Row gutter={12}>
        <Col xs={12} sm={8} md={4}>
          <Card size="small" className="border-blue-200">
            <Statistic
              title={<span className="text-xs">车间</span>}
              value={stats.workshop}
              prefix={<Building2 size={16} className="text-blue-500" />}
              valueStyle={{ fontSize: 20, color: '#2563eb' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card size="small" className="border-indigo-200">
            <Statistic
              title={<span className="text-xs">产线</span>}
              value={stats.line}
              prefix={<GitBranch size={16} className="text-indigo-500" />}
              valueStyle={{ fontSize: 20, color: '#4f46e5' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card size="small" className="border-orange-200">
            <Statistic
              title={<span className="text-xs">设备类</span>}
              value={stats.category}
              prefix={<Boxes size={16} className="text-orange-500" />}
              valueStyle={{ fontSize: 20, color: '#ea580c' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card size="small" className="border-green-200">
            <Statistic
              title={<span className="text-xs">已归位设备</span>}
              value={stats.device}
              prefix={<Cpu size={16} className="text-green-500" />}
              valueStyle={{ fontSize: 20, color: '#16a34a' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card size="small" className={stats.orphan > 0 ? 'border-red-300 bg-red-50/40' : 'border-slate-200'}>
            <Statistic
              title={<span className="text-xs">未归位设备</span>}
              value={stats.orphan}
              prefix={<PackageOpen size={16} className={stats.orphan > 0 ? 'text-red-500' : 'text-slate-400'} />}
              valueStyle={{ fontSize: 20, color: stats.orphan > 0 ? '#dc2626' : '#94a3b8' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={16} md={4}>
          <Card size="small" className="border-slate-200">
            <div className="text-xs text-slate-500">节点总数</div>
            <div className="text-xl font-bold text-slate-700">
              {allNodes.length}
            </div>
            <div className="text-[10px] text-slate-400">含车间/产线/设备类/设备</div>
          </Card>
        </Col>
      </Row>

      {/* 主内容：双栏布局 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 左侧：树 / 设备库 */}
        <div className="lg:col-span-2">
          <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
            {viewMode === 'tree' ? (
              <>
                <div className="flex items-center gap-2 mb-3">
                  <AntInput
                    allowClear
                    placeholder="搜索节点：名称 / 型号 / 位置"
                    prefix={<Search size={14} />}
                    value={searchKeyword}
                    onChange={(e) => setSearchKeyword(e.target.value)}
                  />
                </div>

                {allNodes.length > 0 ? (
                  <>
                    <Alert
                      className="mb-3"
                      type="info"
                      showIcon
                      message="拖拽提示：可拖动树内节点改变层级，也可从右侧「设备库」拖入未归位设备到车间/产线/设备类节点"
                    />
                    <Tree
                      treeData={filteredTreeData}
                      showLine
                      blockNode
                      titleRender={renderTitle}
                      selectable={false}
                      draggable
                      onDrop={onAntTreeDrop}
                      expandedKeys={expandedKeys}
                      onExpand={(keys) => setExpandedKeys(keys as string[])}
                    />
                  </>
                ) : (
                  <EmptyState
                    description="暂无资产层级"
                    action={<Button type="primary" icon={<Plus size={16} />} onClick={() => openCreate(null)}>创建根节点</Button>}
                  />
                )}
              </>
            ) : (
              <DeviceLibrary
                devices={orphanDevices}
                onDragStart={onLibraryDragStart}
                onDragEnd={onLibraryDragEnd}
                onCreatePlaceHolder={() => {
                  // 跳到树视图：把焦点给根
                  setViewMode('tree');
                  setSearchKeyword('');
                }}
              />
            )}
          </div>
        </div>

        {/* 右侧：详情 / 路径 */}
        <div className="space-y-4">
          {selectedKey ? (
            <NodeDetailCard
              node={allNodes.find(n => n.key === selectedKey)!}
              breadcrumb={breadcrumb}
              onEdit={() => openEdit(allNodes.find(n => n.key === selectedKey)!)}
              onDelete={() => handleDelete(selectedKey)}
              onAddChild={() => {
                const n = allNodes.find(x => x.key === selectedKey)!;
                openCreate(n.key);
              }}
            />
          ) : (
            <Card size="small" className="border-slate-200">
              <Empty
                image={<Layers size={48} className="text-slate-200 mx-auto" />}
                description={<span className="text-slate-400 text-sm">在左侧选择节点查看详情</span>}
              />
            </Card>
          )}

          <Card size="small" title={<span className="text-sm font-semibold flex items-center gap-2"><Move size={14}/> 拖拽规则</span>}>
            <ul className="text-xs text-slate-600 space-y-1.5 leading-relaxed">
              <li>• <b>树内拖拽</b>：节点 A 拖到节点 B 的标题上 = 把 A 移到 B 下成为子节点</li>
              <li>• <b>跨行拖拽</b>：节点 A 拖到节点 B 的<b>行间空隙</b> = 把 A 移到 B 的兄弟位置</li>
              <li>• <b>设备库拖入</b>：从右侧设备库拖拽到车间/产线/设备类节点上 = 设备归位</li>
              <li>• <b>类型兼容</b>：车间 ⊃ {`{产线, 设备类, 设备}`}，产线 ⊃ {`{设备类, 设备}`}，设备类 ⊃ {`{设备}`}</li>
              <li>• <b>循环检测</b>：节点不能拖到自身或自身的后代下（自动拒绝）</li>
            </ul>
          </Card>
        </div>
      </div>

      {/* 节点编辑/新增弹窗 */}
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
