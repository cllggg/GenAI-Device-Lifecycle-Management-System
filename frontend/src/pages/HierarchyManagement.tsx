import React, { useState } from 'react';
import { 
  Tree, 
  Card, 
  Row, 
  Col, 
  Typography, 
  Button, 
  Space, 
  Tag, 
  Modal, 
  Form, 
  Input, 
  Select, 
  message,
  Divider,
  Tabs,
  Upload,
  Badge,
  Table,
  Switch,
  InputNumber,
  Progress
} from 'antd';
import { 
  Plus, 
  Edit, 
  Trash2, 
  Factory, 
  Zap, 
  Cpu, 
  Layers,
  Search,
  Info,
  Box,
  FileText,
  Upload as UploadIcon,
  Network,
  Settings,
  Link as LinkIcon
} from 'lucide-react';
import type { DataNode, TreeProps } from 'antd/es/tree';

const { Title, Text } = Typography;

interface HierarchyNode extends Omit<DataNode, 'children'> {
  type: 'workshop' | 'line' | 'category' | 'device';
  status?: string;
  health?: number;
  children?: HierarchyNode[];
}

const HierarchyManagement: React.FC = () => {
  const [form] = Form.useForm();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState<'workshop' | 'line' | 'category' | 'device'>('workshop');
  const [selectedNode, setSelectedNode] = useState<HierarchyNode | null>(null);
  const [editingNode, setEditingNode] = useState<HierarchyNode | null>(null);
  const [parentContext, setParentContext] = useState<{ key: string, title: string } | null>(null);
  const [uploadProgress, setUploadProgress] = useState<{ [key: string]: number }>({});
  
  // 模拟测点数据
  const [telemetryPoints] = useState([
    { key: '1', name: '主轴转速', protocol: 'OPC-UA', address: 'ns=2;s=SpindleSpeed', interval: '500ms', active: true },
    { key: '2', name: '电机温度', protocol: 'Modbus-TCP', address: '40001', interval: '1000ms', active: true },
    { key: '3', name: 'X轴振动', protocol: 'MQTT', address: 'device/cnc01/vibration/x', interval: '100ms', active: true },
  ]);

  const handleUpload = (info: any) => {
    const fileId = info.file.uid;
    if (info.file.status === 'uploading') {
       if (!uploadProgress[fileId]) {
         let progress = 0;
         const interval = setInterval(() => {
           progress += 10;
           setUploadProgress(prev => ({ ...prev, [fileId]: progress }));
           if (progress >= 100) clearInterval(interval);
         }, 200);
       }
    }
  };

  // 模拟初始层级数据
  const initialTreeData: HierarchyNode[] = [
    {
      title: 'A车间 (机加工中心)',
      key: 'ws-1',
      type: 'workshop',
      icon: <Factory size={16} className="text-blue-500" />,
      children: [
        {
          title: '1号柔性自动化产线',
          key: 'line-1',
          type: 'line',
          icon: <Zap size={16} className="text-amber-500" />,
          children: [
            {
              title: 'CNC 加工单元',
              key: 'cat-1',
              type: 'category',
              icon: <Layers size={16} className="text-indigo-500" />,
              children: [
                { title: 'CNC-001 立式加工中心', key: 'dev-1', type: 'device', icon: <Cpu size={14} /> },
                { title: 'CNC-002 立式加工中心', key: 'dev-2', type: 'device', icon: <Cpu size={14} /> },
              ]
            },
            {
              title: '工业机器人单元',
              key: 'cat-2',
              type: 'category',
              icon: <Layers size={16} className="text-indigo-500" />,
              children: [
                { title: 'ROBOT-01 焊接机器人', key: 'dev-3', type: 'device', icon: <Cpu size={14} /> },
              ]
            }
          ]
        },
        {
          title: '2号装配产线',
          key: 'line-2',
          type: 'line',
          icon: <Zap size={16} className="text-amber-500" />,
          children: [
            {
              title: '传送带系统',
              key: 'cat-3',
              type: 'category',
              icon: <Layers size={16} className="text-indigo-500" />,
              children: [
                { title: 'CONV-101 主传送带', key: 'dev-4', type: 'device', icon: <Cpu size={14} /> },
              ]
            }
          ]
        }
      ]
    },
    {
      title: 'B车间 (注塑中心)',
      key: 'ws-2',
      type: 'workshop',
      icon: <Factory size={16} className="text-blue-500" />,
      children: []
    }
  ];

  const [treeData, setTreeData] = useState<HierarchyNode[]>(initialTreeData);

  const onSelect: TreeProps['onSelect'] = (_, info) => {
    setSelectedNode(info.node as unknown as HierarchyNode);
  };

  const handleAdd = (type: 'workshop' | 'line' | 'category' | 'device', parentNode?: HierarchyNode) => {
    setModalType(type);
    setEditingNode(null);
    form.resetFields();
    
    if (parentNode) {
      setParentContext({ 
        key: parentNode.key.toString(), 
        title: typeof parentNode.title === 'string' ? parentNode.title : '当前节点'
      });
      form.setFieldsValue({ parentId: parentNode.key.toString() });
    } else {
      setParentContext(null);
    }
    
    setIsModalOpen(true);
  };

  const handleDelete = () => {
    if (!selectedNode) return;
    
    Modal.confirm({
      title: '确认删除',
      content: `确定要删除节点 "${selectedNode.title}" 及其所有子节点吗？此操作不可逆。`,
      okText: '确认删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: () => {
        const newData = [...treeData];
        const deleteRecursive = (nodes: HierarchyNode[]): HierarchyNode[] => {
          return nodes.filter(node => {
            if (node.key === selectedNode.key) return false;
            if (node.children) {
              node.children = deleteRecursive(node.children);
            }
            return true;
          });
        };
        
        setTreeData(deleteRecursive(newData));
        setSelectedNode(null);
        message.success('节点已成功删除');
      }
    });
  };

  const handleModalOk = () => {
    form.validateFields().then(values => {
      const { name, parentId } = values;
      
      if (editingNode) {
        // 编辑模式 (Modal)
        handleInlineUpdate({ name });
      } else {
        // 新增模式
        const newNode: HierarchyNode = {
          title: name,
          key: `${modalType}-${Date.now()}`,
          type: modalType,
          icon: modalType === 'workshop' ? <Factory size={16} className="text-blue-500" /> :
                modalType === 'line' ? <Zap size={16} className="text-amber-500" /> :
                modalType === 'category' ? <Layers size={16} className="text-indigo-500" /> :
                <Cpu size={14} />,
          children: []
        };

        if (modalType === 'workshop') {
          setTreeData([...treeData, newNode]);
        } else {
          const addRecursive = (nodes: HierarchyNode[]): HierarchyNode[] => {
            return nodes.map(node => {
              if (node.key === parentId) {
                return { ...node, children: [...(node.children || []), newNode] };
              }
              if (node.children) {
                return { ...node, children: addRecursive(node.children) };
              }
              return node;
            });
          };
          setTreeData(addRecursive([...treeData]));
        }
        message.success('新增成功');
      }
      
      setIsModalOpen(false);
    });
  };

  const handleInlineUpdate = (values: any) => {
    const { name } = values;
    if (!selectedNode) return;
    
    const updateRecursive = (nodes: HierarchyNode[]): HierarchyNode[] => {
      return nodes.map(node => {
        if (node.key === selectedNode.key) {
          return { ...node, title: name };
        }
        if (node.children) {
          return { ...node, children: updateRecursive(node.children) };
        }
        return node;
      });
    };
    
    setTreeData(updateRecursive([...treeData]));
    setSelectedNode(prev => prev ? { ...prev, title: name } : null);
    message.success('更新成功');
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-end">
        <div>
          <Title level={2}>资产行政中心</Title>
          <Text type="secondary">在此管理工厂的层级结构（车间、产线）以及设备台账的基础配置、BOM、维保手册文档。</Text>
        </div>
        <Space>
          <Button type="primary" icon={<Plus size={16} />} onClick={() => handleAdd('workshop')}>新增车间</Button>
        </Space>
      </div>

      <Row gutter={24}>
        {/* 左侧：资产树 */}
        <Col span={8}>
          <Card 
            title={
              <div className="flex items-center gap-2">
                <Search size={16} className="text-slate-400" />
                <Input placeholder="搜索产线或设备..." variant="borderless" className="p-0" />
              </div>
            }
            className="h-[calc(100vh-220px)] overflow-auto shadow-sm border-slate-200"
          >
            <Tree
              showIcon
              defaultExpandAll
              draggable
              onSelect={onSelect}
              treeData={treeData}
              className="hierarchy-tree"
            />
          </Card>
        </Col>

        {/* 右侧：节点详情与配置 */}
        <Col span={16}>
          <Card 
            className="h-[calc(100vh-220px)] shadow-sm border-slate-200 overflow-hidden"
            styles={{ body: { height: '100%', display: 'flex', flexDirection: 'column', padding: '24px' } }}
          >
            {selectedNode ? (
              <>
                <div className="flex justify-between items-start mb-6 flex-shrink-0">
                  <div className="flex items-center gap-3">
                    <div className="p-3 bg-primary/10 rounded-xl text-primary">
                      {typeof selectedNode.icon === 'function' ? selectedNode.icon(selectedNode as any) : selectedNode.icon}
                    </div>
                    <div>
                      <Title level={4} className="m-0">
                        {typeof selectedNode.title === 'function' ? selectedNode.title(selectedNode as any) : selectedNode.title}
                      </Title>
                      <Space split={<Divider type="vertical" />}>
                        <Tag color="blue">{selectedNode.type.toUpperCase()}</Tag>
                        <Text type="secondary">ID: {selectedNode.key}</Text>
                      </Space>
                    </div>
                  </div>
                  <Space>
                    <Button danger icon={<Trash2 size={16} />} onClick={handleDelete}>删除</Button>
                  </Space>
                </div>

                <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
                  <Divider className="mt-0 mb-6" />

                  {selectedNode.type === 'workshop' && (
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <Title level={5} className="m-0">车间概览</Title>
                        <Button type="dashed" icon={<Plus size={14} />} onClick={() => handleAdd('line', selectedNode)}>
                          在该车间下新增产线
                        </Button>
                      </div>
                      <Row gutter={16}>
                        <Col span={8}>
                          <Card size="small" className="bg-slate-50 border-none">
                            <Text type="secondary" className="text-xs">下属产线</Text>
                            <div className="text-xl font-bold mt-1">2 条</div>
                          </Card>
                        </Col>
                        <Col span={8}>
                          <Card size="small" className="bg-slate-50 border-none">
                            <Text type="secondary" className="text-xs">设备总数</Text>
                            <div className="text-xl font-bold mt-1">15 台</div>
                          </Card>
                        </Col>
                        <Col span={8}>
                          <Card size="small" className="bg-slate-50 border-none">
                            <Text type="secondary" className="text-xs">平均健康度</Text>
                            <div className="text-xl font-bold mt-1 text-green-500">92%</div>
                          </Card>
                        </Col>
                      </Row>
                      
                      <Divider />
                      
                      <Title level={5}>基础配置</Title>
                      <Form 
                        key={selectedNode.key}
                        layout="vertical" 
                        onFinish={handleInlineUpdate} 
                        initialValues={{ name: typeof selectedNode.title === 'string' ? selectedNode.title : '' }}
                      >
                        <Form.Item label="车间名称" name="name">
                          <Input />
                        </Form.Item>
                        <Form.Item label="车间负责人">
                          <Input defaultValue="张工" />
                        </Form.Item>
                        <Form.Item>
                          <Button type="primary" htmlType="submit">保存修改</Button>
                        </Form.Item>
                      </Form>
                    </div>
                  )}

                  {selectedNode.type === 'line' && (
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <Title level={5} className="m-0">产线配置</Title>
                        <Button type="dashed" icon={<Plus size={14} />} onClick={() => handleAdd('device', selectedNode)}>
                          在该产线下新增设备
                        </Button>
                      </div>
                      <Form 
                        key={selectedNode.key}
                        layout="vertical" 
                        onFinish={handleInlineUpdate} 
                        initialValues={{ name: typeof selectedNode.title === 'function' ? '' : selectedNode.title }}
                      >
                        <Form.Item label="产线名称" name="name">
                          <Input />
                        </Form.Item>
                        <Form.Item label="产线关键度" extra="AI 将根据关键度分配监控资源优先级。">
                          <Select defaultValue="high">
                            <Select.Option value="high">核心 (High)</Select.Option>
                            <Select.Option value="medium">一般 (Medium)</Select.Option>
                            <Select.Option value="low">辅助 (Low)</Select.Option>
                          </Select>
                        </Form.Item>
                        <Form.Item label="OEE 目标值 (%)">
                          <Input defaultValue="85" suffix="%" />
                        </Form.Item>
                        <Form.Item>
                          <Button type="primary" htmlType="submit">保存配置</Button>
                        </Form.Item>
                      </Form>
                    </div>
                  )}

                  {selectedNode.type === 'device' && (
                    <Tabs 
                      defaultActiveKey="info" 
                      className="device-detail-tabs"
                      items={[
                        {
                          key: 'info',
                          label: '基础配置',
                          children: (
                            <Form 
                              key={selectedNode.key}
                              layout="vertical" 
                              onFinish={handleInlineUpdate} 
                              className="pt-2" 
                              initialValues={{ name: typeof selectedNode.title === 'function' ? '' : selectedNode.title }}
                            >
                              <Form.Item label="设备名称" name="name" required>
                                <Input />
                              </Form.Item>
                              <div className="grid grid-cols-2 gap-4">
                                <Form.Item label="型号规格">
                                  <Input defaultValue="Siemens 840D" />
                                </Form.Item>
                                <Form.Item label="设备编号">
                                  <Input defaultValue={selectedNode.key.toString()} disabled />
                                </Form.Item>
                              </div>
                              <Form.Item label="安装位置">
                                <Input defaultValue="A车间 - 1号线 - 01工位" />
                              </Form.Item>
                              <Form.Item className="mb-0">
                                <Button type="primary" htmlType="submit">保存修改</Button>
                              </Form.Item>
                            </Form>
                          )
                        },
                        {
                          key: 'bom',
                          label: 'BOM 与备件',
                          children: (
                            <div className="space-y-4 pt-2">
                              <div className="text-center py-6 border-2 border-dashed border-slate-200 rounded-lg bg-slate-50">
                                <Box size={32} className="mx-auto text-slate-300 mb-2" />
                                <p className="text-xs text-slate-500 mb-2">更新 Excel BOM 文件</p>
                                <Upload showUploadList={false}>
                                  <Button size="small" icon={<UploadIcon size={14} />}>选择文件</Button>
                                </Upload>
                              </div>
                              <div className="space-y-2">
                                <div className="p-3 bg-white border border-border rounded-lg flex justify-between items-center">
                                  <div>
                                    <div className="text-sm font-medium text-slate-700">主轴轴承 SKF-6004</div>
                                    <div className="text-xs text-slate-400">规格: 20mm x 42mm x 12mm</div>
                                  </div>
                                  <Tag>库存: 5</Tag>
                                </div>
                                <div className="p-3 bg-white border border-border rounded-lg flex justify-between items-center">
                                  <div>
                                    <div className="text-sm font-medium text-slate-700">伺服电机编码器</div>
                                    <div className="text-xs text-slate-400">型号: HEIDENHAIN ECN 1313</div>
                                  </div>
                                  <Tag color="orange">库存: 1</Tag>
                                </div>
                              </div>
                            </div>
                          )
                        },
                        {
                          key: 'telemetry',
                          label: '测点与采集',
                          children: (
                            <div className="space-y-4 pt-2 pb-4">
                              <div className="flex justify-between items-center">
                                <div>
                                  <Text strong>数据采集配置</Text>
                                  <div className="text-xs text-slate-400">配置 OPC-UA, MQTT 或 HTTP 协议进行实时数据同步</div>
                                </div>
                                <Button type="primary" size="small" icon={<Plus size={14} />}>新增测点</Button>
                              </div>
                              
                              <Table 
                                size="small"
                                pagination={false}
                                dataSource={telemetryPoints}
                                columns={[
                                  { title: '指标名称', dataIndex: 'name', key: 'name' },
                                  { 
                                    title: '通讯协议', 
                                    dataIndex: 'protocol', 
                                    key: 'protocol',
                                    render: (p) => <Tag color="blue">{p}</Tag>
                                  },
                                  { title: '地址/Topic', dataIndex: 'address', key: 'address', className: 'font-mono text-xs' },
                                  { title: '采集频率', dataIndex: 'interval', key: 'interval' },
                                  { 
                                    title: '状态', 
                                    dataIndex: 'active', 
                                    key: 'active',
                                    render: (active) => <Switch size="small" checked={active} />
                                  },
                                  {
                                    title: '操作',
                                    key: 'action',
                                    render: () => (
                                      <Space>
                                        <Button type="text" size="small" icon={<Edit size={14} />} />
                                        <Button type="text" danger size="small" icon={<Trash2 size={14} />} />
                                      </Space>
                                    )
                                  }
                                ]}
                              />

                              <Divider className="my-2" />
                              
                              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                                <div className="flex items-center gap-2 mb-2 text-sm font-medium">
                                  <Network size={16} className="text-blue-500" />
                                  全局连接诊断
                                </div>
                                <div className="flex justify-between items-center text-xs">
                                  <span className="text-slate-500">协议栈状态: <Tag color="success" className="ml-1">已连接</Tag></span>
                                  <span className="text-slate-500">延迟: <span className="text-green-600 font-mono">12ms</span></span>
                                  <Button size="small" type="dashed">测试连接</Button>
                                </div>
                              </div>
                            </div>
                          )
                        },
                        {
                          key: 'health_model',
                          label: '健康模型',
                          children: (
                            <Form layout="vertical" className="pt-2 pb-6">
                              <div className="mb-4">
                                <Text strong>评分逻辑配置</Text>
                                <div className="text-xs text-slate-400">定义设备健康分数的计算来源与规则模型</div>
                              </div>

                              <Form.Item label="数据源类型">
                                <Select defaultValue="api">
                                  <Select.Option value="api">远程 API 接口 (RAG/AI 服务)</Select.Option>
                                  <Select.Option value="rule">基于规则的加权评分</Select.Option>
                                  <Select.Option value="manual">人工巡检打分</Select.Option>
                                </Select>
                              </Form.Item>

                              <Form.Item label="评分接口地址 (Webhook/REST)">
                                <Input 
                                  prefix={<LinkIcon size={14} className="text-slate-400" />} 
                                  defaultValue="https://api.factory-ai.com/v1/health/evaluate" 
                                />
                                <div className="text-[10px] text-slate-400 mt-1">系统将定期向此接口 POST 实时测点数据，并获取 0-100 的健康评分</div>
                              </Form.Item>

                              <div className="grid grid-cols-2 gap-4">
                                <Form.Item label="计算周期">
                                  <Select defaultValue="5m">
                                    <Select.Option value="1m">每分钟</Select.Option>
                                    <Select.Option value="5m">每 5 分钟</Select.Option>
                                    <Select.Option value="1h">每小时</Select.Option>
                                  </Select>
                                </Form.Item>
                                <Form.Item label="置信度阈值">
                                  <InputNumber defaultValue={80} min={0} max={100} suffix="%" className="w-full" />
                                </Form.Item>
                              </div>

                              <div className="p-4 bg-amber-50 rounded-lg border border-amber-200">
                                <div className="flex items-center gap-2 mb-2 text-amber-800 font-medium text-sm">
                                  <Settings size={16} />
                                  加权规则预览 (Rule-based)
                                </div>
                                <div className="space-y-2">
                                  <div className="flex justify-between text-xs">
                                    <span>主轴温度 (45% 权重)</span>
                                    <span className="text-amber-700">阈值: &gt;85°C 扣 20分</span>
                                  </div>
                                  <Progress percent={45} size="small" strokeColor="#f59e0b" />
                                  <div className="flex justify-between text-xs">
                                    <span>振动峰值 (55% 权重)</span>
                                    <span className="text-amber-700">阈值: &gt;4.5mm/s 扣 30分</span>
                                  </div>
                                  <Progress percent={55} size="small" strokeColor="#f59e0b" />
                                </div>
                              </div>
                              
                              <Button type="primary" className="mt-6">保存模型配置</Button>
                            </Form>
                          )
                        },
                        {
                          key: 'docs',
                          label: '知识库文档',
                          children: (
                            <div className="space-y-4 pt-2">
                               <div className="text-center py-6 border-2 border-dashed border-slate-200 rounded-lg bg-slate-50">
                                  <FileText size={32} className="mx-auto text-slate-300 mb-2" />
                                  <p className="text-xs text-slate-500 mb-2">上传 PDF 维保手册</p>
                                  <Upload showUploadList={false} onChange={handleUpload}>
                                    <Button size="small" type="dashed">添加文档</Button>
                                  </Upload>
                               </div>
                               <div className="space-y-2">
                                  <div className="flex items-center justify-between p-2 bg-white border border-border rounded-lg">
                                     <div className="flex items-center gap-2">
                                        <FileText size={14} className="text-red-500" />
                                        <span className="text-xs font-medium text-slate-700">维保手册_v2.pdf</span>
                                     </div>
                                     <Badge status="success" text="RAG就绪" />
                                  </div>
                               </div>
                            </div>
                          )
                        }
                      ]} />
                  )}

                  {selectedNode.type === 'category' && (
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <Title level={5} className="m-0">单元/分类配置</Title>
                        <Button type="dashed" icon={<Plus size={14} />} onClick={() => handleAdd('device', selectedNode)}>
                          在该单元下新增设备
                        </Button>
                      </div>
                      <Form layout="vertical" initialValues={{ name: typeof selectedNode.title === 'function' ? '' : selectedNode.title }}>
                        <Form.Item label="分类名称" name="name">
                          <Input />
                        </Form.Item>
                        <Form.Item label="描述">
                          <Input.TextArea rows={2} placeholder="输入该单元或分类的简要说明..." />
                        </Form.Item>
                        <Form.Item>
                          <Button type="primary">保存配置</Button>
                        </Form.Item>
                      </Form>
                    </div>
                  )}

                  {!['workshop', 'line', 'category', 'device'].includes(selectedNode.type) && (
                    <div className="flex flex-col items-center justify-center h-64 text-slate-400">
                      <Layers size={48} className="mb-4 opacity-20" />
                      <Text type="secondary">该节点类型暂无详细配置面板</Text>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-slate-400">
                <Info size={48} className="mb-4 opacity-20" />
                <Text type="secondary">请在左侧选择一个资产节点查看或编辑</Text>
              </div>
            )}
          </Card>
        </Col>
      </Row>

      <Modal
        title={
          editingNode ? `编辑${modalType === 'workshop' ? '车间' : modalType === 'line' ? '产线' : modalType === 'category' ? '分类' : '设备'}` :
          parentContext ? `新增${modalType === 'line' ? '产线' : '设备'}到 [${parentContext.title}]` :
          `新增${modalType === 'workshop' ? '车间' : modalType === 'line' ? '产线' : modalType === 'category' ? '分类' : '设备'}`
        }
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        width={modalType === 'device' ? 600 : 400}
        onOk={handleModalOk}
      >
        <Form form={form} layout="vertical" className="mt-4">
          {parentContext && !editingNode && (
            <div className="mb-4 p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center gap-2">
              <Info size={16} className="text-blue-500" />
              <span className="text-xs text-slate-500">
                正在为 <Text strong className="text-xs">{parentContext.title}</Text> 添加{modalType === 'line' ? '产线' : '子设备/单元'}
              </span>
              <Form.Item name="parentId" hidden><Input /></Form.Item>
            </div>
          )}

          <Form.Item 
            label="名称" 
            name="name"
            rules={[{ required: true, message: '请输入名称' }]}
          >
            <Input placeholder={`请输入${modalType === 'workshop' ? '车间' : modalType === 'line' ? '产线' : modalType === 'category' ? '分类' : '设备'}名称`} />
          </Form.Item>
          
          {!editingNode && modalType !== 'workshop' && !parentContext && (
            <Form.Item 
              label={`所属${modalType === 'line' ? '车间' : '上级'}`}
              name="parentId"
              rules={[{ required: true, message: '请选择所属上级' }]}
            >
              <Select placeholder="请选择所属上级">
                {modalType === 'line' && treeData.map(ws => (
                  <Select.Option key={ws.key} value={ws.key}>{ws.title as React.ReactNode}</Select.Option>
                ))}
                {(modalType === 'category' || modalType === 'device') && treeData.flatMap(ws => [
                  ...(ws.children || []).map(line => ({ key: line.key, title: `${ws.title as string} / ${line.title as string}` })),
                  ...((ws.children || []).flatMap(line => (line.children || [])
                    .filter(cat => cat.type === 'category')
                    .map(cat => ({ key: cat.key, title: `${ws.title as string} / ${line.title as string} / ${cat.title as string}` }))))
                ]).map(parent => (
                  <Select.Option key={parent.key} value={parent.key}>{parent.title as React.ReactNode}</Select.Option>
                ))}
              </Select>
            </Form.Item>
          )}

          {modalType === 'device' && (
            <>
              <Form.Item label="设备型号" required>
                <Input placeholder="请输入设备型号" />
              </Form.Item>
              <Form.Item label="设备照片">
                <Upload listType="picture-card">
                  <div>
                    <Plus />
                    <div style={{ marginTop: 8 }}>上传</div>
                  </div>
                </Upload>
              </Form.Item>
            </>
          )}
          
          <Form.Item label="备注">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default HierarchyManagement;