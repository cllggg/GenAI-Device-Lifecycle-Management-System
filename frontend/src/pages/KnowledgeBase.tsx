import React, { useState } from 'react';
import { 
  Upload, 
  Table, 
  Tag, 
  Button, 
  Input, 
  Tabs, 
  Card, 
  Badge, 
  Space, 
  Tooltip, 
  Progress,
  message,
  Modal,
  Typography
} from 'antd';
import { 
  Inbox, 
  FileText, 
  Search, 
  Database, 
  CheckCircle2, 
  AlertCircle, 
  Trash2, 
  Eye,
  MessageSquare,
  Sparkles,
  RefreshCw,
  Plus
} from 'lucide-react';
import type { ColumnsType } from 'antd/es/table';

const { Dragger } = Upload;
const { Title, Text } = Typography;

interface Document {
  key: string;
  name: string;
  type: string;
  size: string;
  uploadTime: string;
  status: 'processing' | 'completed' | 'error';
  progress: number;
  vectors: number;
}

interface QAEntry {
  key: string;
  question: string;
  answer: string;
  source: string;
  category: string;
  confidence: number;
  status: 'verified' | 'pending';
}

const KnowledgeBase: React.FC = () => {
  const [activeTab, setActiveTab] = useState('documents');
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);

  // 模拟文档数据
  const [documents] = useState<Document[]>([
    { 
      key: '1', 
      name: 'CNC-001 操作手册 (V2.1).pdf', 
      type: 'PDF', 
      size: '12.4 MB', 
      uploadTime: '2024-03-20 14:30', 
      status: 'completed', 
      progress: 100,
      vectors: 1250
    },
    { 
      key: '2', 
      name: 'Fanuc 伺服电机维修指南.pdf', 
      type: 'PDF', 
      size: '8.2 MB', 
      uploadTime: '2024-03-21 09:15', 
      status: 'processing', 
      progress: 65,
      vectors: 0
    },
    { 
      key: '3', 
      name: '2023Q4 维修日志汇总.xlsx', 
      type: 'Excel', 
      size: '2.1 MB', 
      uploadTime: '2024-03-18 16:45', 
      status: 'completed', 
      progress: 100,
      vectors: 450
    },
  ]);

  // 模拟 QA 数据
  const [qaEntries] = useState<QAEntry[]>([
    {
      key: '1',
      question: '报警号 501 伺服过载如何处理？',
      answer: '1. 检查负载是否过大；2. 检查电机电缆是否短路；3. 检查参数 1825。',
      source: '维修手册 P125',
      category: '电气故障',
      confidence: 0.98,
      status: 'verified'
    },
    {
      key: '2',
      question: '如何调整主轴润滑频率？',
      answer: '进入参数设定界面，寻找 NO.1201 参数，修改单位脉冲数值。',
      source: '用户反馈修正',
      category: '参数调整',
      confidence: 0.85,
      status: 'pending'
    }
  ]);

  const docColumns: ColumnsType<Document> = [
    {
      title: '文件名',
      dataIndex: 'name',
      key: 'name',
      render: (text) => (
        <div className="flex items-center gap-2">
          <FileText size={18} className="text-primary" />
          <span className="font-medium">{text}</span>
        </div>
      )
    },
    { title: '大小', dataIndex: 'size', key: 'size' },
    { title: '上传时间', dataIndex: 'uploadTime', key: 'uploadTime' },
    {
      title: '解析状态',
      dataIndex: 'status',
      key: 'status',
      render: (status, record) => {
        if (status === 'processing') {
          return (
            <div className="w-32">
              <Progress percent={record.progress} size="small" status="active" />
            </div>
          );
        }
        const config = {
          completed: { color: 'green', icon: <CheckCircle2 size={14} />, text: '已向量化' },
          error: { color: 'red', icon: <AlertCircle size={14} />, text: '解析失败' }
        };
        const item = config[status as keyof typeof config];
        return <Tag color={item.color} icon={item.icon}>{item.text}</Tag>;
      }
    },
    { 
      title: '向量数量', 
      dataIndex: 'vectors', 
      key: 'vectors',
      render: (val) => val > 0 ? <Badge count={val} overflowCount={9999} style={{ backgroundColor: '#6366f1' }} /> : '-'
    },
    {
      title: '操作',
      key: 'action',
      render: () => (
        <Space>
          <Tooltip title="查看原文"><Button type="text" icon={<Eye size={16} />} /></Tooltip>
          <Tooltip title="重新解析"><Button type="text" icon={<RefreshCw size={16} />} /></Tooltip>
          <Tooltip title="删除"><Button type="text" danger icon={<Trash2 size={16} />} /></Tooltip>
        </Space>
      )
    }
  ];

  const qaColumns: ColumnsType<QAEntry> = [
    { 
      title: '问题', 
      dataIndex: 'question', 
      key: 'question',
      width: '25%',
      render: (text) => <span className="font-medium text-slate-700">{text}</span>
    },
    { 
      title: '标准回答', 
      dataIndex: 'answer', 
      key: 'answer',
      width: '35%',
      ellipsis: true
    },
    { 
      title: '来源', 
      dataIndex: 'source', 
      key: 'source',
      render: (text) => <Tag color="blue">{text}</Tag>
    },
    {
      title: '可信度',
      dataIndex: 'confidence',
      key: 'confidence',
      render: (val) => (
        <Progress 
          percent={val * 100} 
          size="small" 
          strokeColor={val > 0.9 ? '#52c41a' : '#faad14'} 
          format={p => `${p}%`}
        />
      )
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status) => (
        <Tag color={status === 'verified' ? 'success' : 'warning'}>
          {status === 'verified' ? '已核准' : '待审核'}
        </Tag>
      )
    },
    {
      title: '操作',
      key: 'action',
      render: () => (
        <Space>
          <Button type="link" size="small">编辑</Button>
          <Button type="link" size="small" danger>驳回</Button>
        </Space>
      )
    }
  ];

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto">
      {/* 头部统计 */}
      <div className="flex justify-between items-start">
        <div>
          <Title level={2}>智脑知识库 (RAG Hub)</Title>
          <Text type="secondary">基于非结构化数据的检索增强生成中心，支持 PDF 手册、维修日志及专家经验闭环。</Text>
        </div>
        <Space size="middle">
          <Card size="small" className="shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-indigo-50 rounded-lg text-indigo-600">
                <Database size={20} />
              </div>
              <div>
                <div className="text-xs text-slate-400">总向量数</div>
                <div className="text-lg font-bold">18,542</div>
              </div>
            </div>
          </Card>
          <Card size="small" className="shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-50 rounded-lg text-emerald-600">
                <Sparkles size={20} />
              </div>
              <div>
                <div className="text-xs text-slate-400">问答准确率</div>
                <div className="text-lg font-bold">94.2%</div>
              </div>
            </div>
          </Card>
        </Space>
      </div>

      <Card className="shadow-sm border-slate-200">
        <Tabs 
          activeKey={activeTab} 
          onChange={setActiveTab}
          items={[
            {
              key: 'documents',
              label: (
                <span className="flex items-center gap-2">
                  <FileText size={16} /> 文档资产管理
                </span>
              ),
              children: (
                <div className="space-y-4 pt-4">
                  <div className="flex justify-between items-center">
                    <div className="flex gap-2">
                      <Input 
                        prefix={<Search size={16} className="text-slate-400" />} 
                        placeholder="搜索文档..." 
                        className="w-64"
                      />
                    </div>
                    <Button 
                      type="primary" 
                      icon={<Plus size={16} />}
                      onClick={() => setIsUploadModalOpen(true)}
                    >
                      上传技术文档
                    </Button>
                  </div>
                  <Table 
                    columns={docColumns} 
                    dataSource={documents} 
                    pagination={{ pageSize: 5 }}
                  />
                </div>
              )
            },
            {
              key: 'qa',
              label: (
                <span className="flex items-center gap-2">
                  <MessageSquare size={16} /> 专家经验 (QA)
                </span>
              ),
              children: (
                <div className="space-y-4 pt-4">
                  <div className="flex justify-between items-center">
                    <Input 
                      prefix={<Search size={16} className="text-slate-400" />} 
                      placeholder="搜索问答对..." 
                      className="w-64"
                    />
                    <Space>
                      <Badge count={5} size="small">
                        <Button ghost type="primary">待审核</Button>
                      </Badge>
                      <Button type="primary" icon={<Plus size={16} />}>新增 QA</Button>
                    </Space>
                  </div>
                  <Table 
                    columns={qaColumns} 
                    dataSource={qaEntries} 
                    pagination={{ pageSize: 5 }}
                  />
                </div>
              )
            },
            {
              key: 'test',
              label: (
                <span className="flex items-center gap-2">
                  <Search size={16} /> 检索测试
                </span>
              ),
              children: (
                <div className="py-8 max-w-2xl mx-auto space-y-6">
                  <div className="text-center space-y-2">
                    <Title level={4}>RAG 检索性能测试</Title>
                    <Text type="secondary">输入问题，测试系统在当前向量库中的检索深度与召回质量。</Text>
                  </div>
                  <Input.Search 
                    placeholder="输入技术问题，例如：如何处理主轴过热报警？" 
                    enterButton="开始检索" 
                    size="large"
                    loading={false}
                  />
                  <div className="bg-slate-50 rounded-xl p-8 border border-dashed border-slate-300 text-center text-slate-400">
                    检索结果将在此处展示，包含 Top-K 匹配片段及关联文档
                  </div>
                </div>
              )
            }
          ]}
        />
      </Card>

      {/* 上传弹窗 */}
      <Modal
        title="上传技术文档"
        open={isUploadModalOpen}
        onCancel={() => setIsUploadModalOpen(false)}
        footer={null}
      >
        <div className="space-y-4 mt-4">
          <Dragger
            name="file"
            multiple={true}
            action="/api/upload"
            onChange={(info) => {
              const { status } = info.file;
              if (status === 'done') {
                message.success(`${info.file.name} 上传成功，正在进行向量化解析...`);
              } else if (status === 'error') {
                message.error(`${info.file.name} 上传失败`);
              }
            }}
          >
            <p className="ant-upload-drag-icon flex justify-center text-primary">
              <Inbox size={48} />
            </p>
            <p className="ant-upload-text">点击或拖拽 PDF 手册、Excel 日志至此区域</p>
            <p className="ant-upload-hint">
              支持多文件上传。系统将自动调用 BGE-M3 模型生成向量并存入 Milvus。
            </p>
          </Dragger>
          <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
            <div className="flex gap-2 text-blue-700 text-xs">
              <AlertCircle size={14} className="shrink-0" />
              <div>
                建议上传 OCR 处理后的 PDF 或结构化 Excel，以获得最佳的 RAG 检索效果。
              </div>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default KnowledgeBase;
