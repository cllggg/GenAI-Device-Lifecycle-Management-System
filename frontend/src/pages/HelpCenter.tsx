import React, { useState } from 'react';
import {
  Typography,
  Card,
  Row,
  Col,
  Collapse,
  Tabs,
  Steps,
  Button,
  Divider,
  Timeline,
  Tag,
  Table,
  Modal,
  Form,
  Input,
  Alert,
  message,
} from 'antd';
import {
  BookOpen,
  Sparkles,
  Zap,
  Activity,
  ShieldCheck,
  HelpCircle,
  Cpu,
  MessageSquare,
  ChevronRight,
  ExternalLink,
  LifeBuoy,
  FileText,
  Video,
  HeartPulse,
  Database,
  BrainCircuit,
  Keyboard,
  AlertCircle,
  Send,
  Lightbulb,
  Wrench,
} from 'lucide-react';

const { Title, Paragraph, Text } = Typography;
const { Panel } = Collapse;

/** 快捷键列表 */
const SHORTCUTS: { keys: string[]; desc: string; scope: string }[] = [
  { keys: ['Ctrl', 'K'], desc: '全局搜索（设备/工单/文档）', scope: '全局' },
  { keys: ['G', 'D'], desc: '跳转到驾驶舱 Dashboard', scope: '导航' },
  { keys: ['G', 'W'], desc: '跳转到工单列表', scope: '导航' },
  { keys: ['G', 'K'], desc: '跳转到知识库', scope: '导航' },
  { keys: ['G', 'A'], desc: '跳转到资产监控', scope: '导航' },
  { keys: ['G', 'H'], desc: '跳转到健康度总览', scope: '导航' },
  { keys: ['N'], desc: '新建工单（仅在工单页）', scope: '工单' },
  { keys: ['Shift', '/'], desc: '显示/隐藏当前页快捷键', scope: '辅助' },
  { keys: ['Esc'], desc: '关闭弹窗/抽屉', scope: '辅助' },
  { keys: ['?'], desc: '打开帮助中心', scope: '全局' },
];

/** 错误码速查表 */
const ERROR_CODES: { code: string; level: 'critical' | 'warning' | 'info'; message: string; cause: string; solution: string }[] = [
  { code: 'E001', level: 'critical', message: '设备通讯中断', cause: 'PLC/网关掉线或网线松动', solution: '检查物理连接与 PLC 电源状态，10s 内未恢复请通知运维' },
  { code: 'E002', level: 'critical', message: 'AI 推理服务不可用', cause: '大模型 API 凭证失效或服务端超时', solution: '联系系统管理员检查 API Key 与限流状态' },
  { code: 'E010', level: 'warning', message: '数据采集延迟超阈', cause: '数据库写入或网络延迟', solution: '查看「运维 → 数据库状态」面板，必要时切换只读模式' },
  { code: 'E011', level: 'warning', message: '知识库检索命中率偏低', cause: '文档未分块或缺少元数据', solution: '重新上传 PDF 并启用「自动分块」选项' },
  { code: 'E020', level: 'info', message: 'RAG 检索无相关结果', cause: '当前查询超出知识库覆盖范围', solution: '换用其他关键词或将问题提交至问答库' },
  { code: 'E021', level: 'info', message: '用户反馈已记录', cause: '用户对 AI 回答点击了负面反馈', solution: '由知识库管理员复核并更新文档' },
  { code: 'E030', level: 'warning', message: '时序预测置信度不足', cause: '训练数据样本不足或设备工作点漂移', solution: '重新校准模型或导入新批次历史数据' },
  { code: 'E100', level: 'critical', message: '紧急停机保护触发', cause: '设备关键参数越界（振动/温度）', solution: '立即断电并派发 P0 级别工单' },
];

const HelpCenter: React.FC = () => {
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackForm] = Form.useForm();

  const submitFeedback = async () => {
    try {
      const values = await feedbackForm.validateFields();
      message.success('感谢您的反馈！已提交至产品团队');
      setFeedbackOpen(false);
      feedbackForm.resetFields();
      console.log('[Feedback]', values);
    } catch { /* 校验失败 */ }
  };

  return (
    <div className="p-6 space-y-8 max-w-[1200px] mx-auto">
      {/* 头部欢迎区域 */}
      <div className="text-center space-y-4 mb-12">
        <div className="inline-flex items-center justify-center p-3 bg-primary/10 rounded-2xl text-primary mb-2">
          <LifeBuoy size={40} />
        </div>
        <Title level={1}>帮助与文档中心</Title>
        <Paragraph className="text-lg text-slate-500 max-w-2xl mx-auto">
          欢迎使用 GenAI-ELM 设备全生命周期管理系统。本中心将指导您如何利用生成式 AI 技术实现智慧运维。
        </Paragraph>
        <div className="flex justify-center gap-2">
          <Button type="primary" icon={<Lightbulb size={16} />} onClick={() => setFeedbackOpen(true)}>
            提交产品建议
          </Button>
          <Button icon={<Keyboard size={16} />} href="#shortcuts">查看快捷键</Button>
        </div>
      </div>

      <Tabs 
        defaultActiveKey="guide" 
        size="large"
        items={[
          {
            key: 'guide',
            label: <span className="flex items-center gap-2"><BookOpen size={18} /> 快速上手指南</span>,
            children: (
              <div className="py-6 space-y-8">
                <section>
                  <Title level={3}>核心业务流程</Title>
                  <Steps
                    orientation="vertical"
                    current={-1}
                    items={[
                      {
                        title: '设备台账与 3D 导入',
                        description: '在“设备台账”模块上传 BOM 并挂载 3D 模型，建立数字化底座。',
                        icon: <div className="p-1 bg-blue-50 text-blue-600 rounded"><Zap size={16} /></div>
                      },
                      {
                        title: '健康 360 实时监测',
                        description: '系统自动聚合振动、电流、温度等多维数据，通过 AI 计算健康分。',
                        icon: <div className="p-1 bg-green-50 text-green-600 rounded"><Activity size={16} /></div>
                      },
                      {
                        title: '故障触发与 AI 诊断',
                        description: '当设备发生异常，点击“GenAI 助手”或报警详情，获取毫秒级维修建议。',
                        icon: <div className="p-1 bg-purple-50 text-purple-600 rounded"><Sparkles size={16} /></div>
                      },
                      {
                        title: '工单闭环与知识沉淀',
                        description: '通过语音填报维修报告，AI 自动提取关键信息并更新至知识库。',
                        icon: <div className="p-1 bg-orange-50 text-orange-600 rounded"><ShieldCheck size={16} /></div>
                      }
                    ]}
                  />
                </section>

                <Divider />

                <section>
                  <Title level={3}>模块功能概览</Title>
                  <Row gutter={[16, 16]}>
                    <Col span={12}>
                      <Card hoverable className="h-full">
                        <Title level={5} className="flex items-center gap-2">
                          <Cpu size={18} className="text-blue-500" /> 设备智能运维 (AI-Ops)
                        </Title>
                        <Paragraph className="text-xs text-slate-500">
                          提供 Copilot 故障诊断助手，支持 RAG 知识库检索、多模态解析（视觉/语音）及自动工单生成。
                        </Paragraph>
                      </Card>
                    </Col>
                    <Col span={12}>
                      <Card hoverable className="h-full">
                        <Title level={5} className="flex items-center gap-2">
                          <HeartPulse size={18} className="text-red-500" /> 健康度评估 (Health 360)
                        </Title>
                        <Paragraph className="text-xs text-slate-500">
                          基于 LSTM 模型预测剩余寿命 (RUL)，提供劣化雷达图分析及深度体检报告。
                        </Paragraph>
                      </Card>
                    </Col>
                    <Col span={12}>
                      <Card hoverable className="h-full">
                        <Title level={5} className="flex items-center gap-2">
                          <Zap size={18} className="text-amber-500" /> 过程智能 (PI)
                        </Title>
                        <Paragraph className="text-xs text-slate-500">
                          实时加工节拍监测，AI 归因分析异常耗时原因，优化 OEE 效率。
                        </Paragraph>
                      </Card>
                    </Col>
                    <Col span={12}>
                      <Card hoverable className="h-full">
                        <Title level={5} className="flex items-center gap-2">
                          <Database size={18} className="text-indigo-500" /> 智脑知识库 (RAG Hub)
                        </Title>
                        <Paragraph className="text-xs text-slate-500">
                          统一管理 PDF 手册、维修案例及专家经验，支持向量化检索增强。
                        </Paragraph>
                      </Card>
                    </Col>
                  </Row>
                </section>
              </div>
            )
          },
          {
            key: 'ai',
            label: <span className="flex items-center gap-2"><Sparkles size={18} /> AI 能力说明</span>,
            children: (
              <div className="py-6 space-y-6">
                <Card className="bg-gradient-to-br from-indigo-50 to-white border-indigo-100">
                  <Title level={4} className="flex items-center gap-2">
                    <BrainCircuit className="text-indigo-600" /> 我们的混合 AI 架构
                  </Title>
                  <Paragraph>
                    系统结合了 **判别式 AI**（负责时序预测与异常检测）与 **生成式 AI**（负责自然语言交互与报告生成），实现“感而可知，知而可行”。
                  </Paragraph>
                  <Timeline
                    items={[
                      {
                        color: 'blue',
                        children: (
                          <>
                            <Text strong>时序分析层：</Text>
                            <Text type="secondary"> 监测每秒 100 次的数据采样，精准定位异常微振动。</Text>
                          </>
                        ),
                      },
                      {
                        color: 'purple',
                        children: (
                          <>
                            <Text strong>语义理解层：</Text>
                            <Text type="secondary"> 采用 Qwen-72B/Llama-3 大模型，理解非结构化维修手册内容。</Text>
                          </>
                        ),
                      },
                      {
                        color: 'green',
                        children: (
                          <>
                            <Text strong>反馈优化层 (HITL)：</Text>
                            <Text type="secondary"> 每一条人工反馈都会用于微调 RAG 检索优先级，使 AI 越用越聪明。</Text>
                          </>
                        ),
                      },
                    ]}
                  />
                </Card>

                <div className="grid grid-cols-3 gap-4">
                  <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                    <div className="text-primary mb-2"><MessageSquare size={24} /></div>
                    <div className="font-bold mb-1">多轮对话诊断</div>
                    <div className="text-xs text-slate-500">支持像专家一样追问故障细节，层层剥离原因。</div>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                    <div className="text-primary mb-2"><FileText size={24} /></div>
                    <div className="font-bold mb-1">RAG 知识溯源</div>
                    <div className="text-xs text-slate-500">AI 的每一句回答都附带手册引用，拒绝幻觉。</div>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                    <div className="text-primary mb-2"><Video size={24} /></div>
                    <div className="font-bold mb-1">视觉引导维修</div>
                    <div className="text-xs text-slate-500">结合 AR/3D 模型，指引备件更换的具体位置。</div>
                  </div>
                </div>
              </div>
            )
          },
          {
            key: 'faq',
            label: <span className="flex items-center gap-2"><HelpCircle size={18} /> 常见问题 (FAQ)</span>,
            children: (
              <div className="py-6">
                <Collapse ghost expandIconPosition="end">
                  <Panel header={<Text strong>AI 诊断建议不准确怎么办？</Text>} key="1">
                    <Paragraph>
                      由于工厂环境复杂，AI 可能存在误判。您可以通过点击回答下方的“无用”按钮，输入正确信息。该信息会存入“专家知识库”并由管理员审核，核准后将永久修正后续诊断结果。
                    </Paragraph>
                  </Panel>
                  <Panel header={<Text strong>如何确保我的工厂数据安全？</Text>} key="2">
                    <Paragraph>
                      系统支持私有化部署。核心 LLM 模型与时序数据库均运行在厂区内网服务器，数据传输采用 TLS 1.3 加密，且 AI 训练过程会自动脱敏机密参数。
                    </Paragraph>
                  </Panel>
                  <Panel header={<Text strong>系统支持哪些类型的传感器接入？</Text>} key="3">
                    <Paragraph>
                      目前支持 OPC UA、MQTT、Modbus 等主流协议，可接入振动、温度、压力、电流、转速等各种 4-20mA 或数字量信号。
                    </Paragraph>
                  </Panel>
                  <Panel header={<Text strong>为什么我的设备无法加载 3D 数字孪生？</Text>} key="4">
                    <Paragraph>
                      请检查“设备台账”中是否已挂载对应的 .gltf 或 .obj 格式文件。若文件过大，请使用压缩后的 Draco 格式以提升加载速度。
                    </Paragraph>
                  </Panel>
                </Collapse>
              </div>
            )
          },
          {
            key: 'shortcuts',
            label: <span className="flex items-center gap-2"><Keyboard size={18} /> 快捷键速查</span>,
            children: (
              <div id="shortcuts" className="py-6 space-y-4">
                <Alert
                  type="info"
                  showIcon
                  message="提高效率的小帮手"
                  description="在任何页面都可以使用快捷键快速跳转和操作，按 Shift + / 可临时查看当前页的快捷键。"
                />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {SHORTCUTS.map((s, i) => (
                    <div key={i} className="flex items-center justify-between p-3 bg-white rounded-lg border border-slate-200 hover:border-primary transition-colors">
                      <div className="flex-1">
                        <div className="text-sm text-slate-800">{s.desc}</div>
                        <div className="text-xs text-slate-400 mt-0.5">{s.scope}</div>
                      </div>
                      <div className="flex gap-1">
                        {s.keys.map((k, ki) => (
                          <React.Fragment key={ki}>
                            <Tag className="font-mono text-xs" color="default">{k}</Tag>
                            {ki < s.keys.length - 1 && <span className="text-slate-400 self-center text-xs">+</span>}
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          },
          {
            key: 'errors',
            label: <span className="flex items-center gap-2"><AlertCircle size={18} /> 错误码速查</span>,
            children: (
              <div className="py-6 space-y-4">
                <Alert
                  type="warning"
                  showIcon
                  message="运维必备"
                  description="当告警或日志中出现以下错误码时，可按对应处理建议快速响应。"
                />
                <Table
                  rowKey="code"
                  size="small"
                  pagination={false}
                  dataSource={ERROR_CODES}
                  columns={[
                    {
                      title: '错误码', dataIndex: 'code', key: 'code', width: 100,
                      render: (c: string) => <span className="font-mono font-bold text-slate-800">{c}</span>,
                    },
                    {
                      title: '级别', dataIndex: 'level', key: 'level', width: 90,
                      render: (l: 'critical' | 'warning' | 'info') => {
                        const cfg = { critical: { c: 'red', t: '严重' }, warning: { c: 'orange', t: '警告' }, info: { c: 'blue', t: '提示' } }[l];
                        return <Tag color={cfg.c}>{cfg.t}</Tag>;
                      },
                    },
                    { title: '错误信息', dataIndex: 'message', key: 'message' },
                    { title: '可能原因', dataIndex: 'cause', key: 'cause' },
                    { title: '处理建议', dataIndex: 'solution', key: 'solution', render: (s: string) => <span className="text-slate-600">{s}</span> },
                  ]}
                />
              </div>
            )
          },
          {
            key: 'videos',
            label: <span className="flex items-center gap-2"><Video size={18} /> 视频教程</span>,
            children: (
              <div className="py-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {(() => {
                    const ICON_MAP: Record<string, React.ComponentType<{ size?: number; className?: string }>> = { Wrench, Cpu, Sparkles, BookOpen, Database, BrainCircuit };
                    const list = [
                      { title: '工单全流程操作', duration: '5:32', cover: 'Wrench', desc: '从告警接收、工单派发、语音填报到验收关闭的完整演示' },
                      { title: '3D 数字孪生交互', duration: '3:18', cover: 'Cpu', desc: '如何查看设备的 3D 模型、定位故障部件、关联备件' },
                      { title: 'AI 诊断高效使用', duration: '7:45', cover: 'Sparkles', desc: '如何提问以获得最准确的 AI 回答，以及反馈机制的使用' },
                      { title: '知识库审核流程', duration: '4:10', cover: 'BookOpen', desc: 'AI 自动沉淀知识后，管理员的审核与发布流程' },
                      { title: '层级管理 / 设备归位', duration: '3:55', cover: 'Database', desc: '通过拖拽快速完成资产层级调整与未归位设备分配' },
                      { title: 'RAG 检索调优技巧', duration: '6:20', cover: 'BrainCircuit', desc: '如何编写高质量文档以提升 RAG 检索命中率' },
                    ];
                    return list.map((v, i) => {
                      const CoverIcon = ICON_MAP[v.cover] || Video;
                      return (
                        <Card
                          key={i}
                          hoverable
                          className="overflow-hidden"
                          cover={
                            <div className="aspect-video bg-gradient-to-br from-primary/10 to-primary/5 flex flex-col items-center justify-center relative">
                              <CoverIcon size={48} className="text-primary" />
                              <div className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-1.5 py-0.5 rounded">
                                {v.duration}
                              </div>
                              <div className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 bg-black/30 transition-opacity cursor-pointer">
                                <div className="w-14 h-14 rounded-full bg-white/90 flex items-center justify-center">
                                  <div className="w-0 h-0 border-y-8 border-y-transparent border-l-12 border-l-primary ml-1" style={{ borderLeftWidth: '12px' }} />
                                </div>
                              </div>
                            </div>
                          }
                        >
                          <Card.Meta
                            title={v.title}
                            description={<span className="text-xs text-slate-500">{v.desc}</span>}
                          />
                        </Card>
                      );
                    });
                  })()}
                </div>
                <Alert
                  type="info"
                  message="视频持续更新中"
                  description="更多企业内训视频可在「企业学习平台」观看"
                />
              </div>
            )
          }
        ]}
      />

      {/* 产品反馈弹窗 */}
      <Modal
        title={<span><Lightbulb size={18} className="inline mr-2 text-amber-500" />提交产品建议</span>}
        open={feedbackOpen}
        onCancel={() => setFeedbackOpen(false)}
        onOk={submitFeedback}
        okText="提交"
        cancelText="取消"
        okButtonProps={{ icon: <Send size={14} /> }}
      >
        <Form form={feedbackForm} layout="vertical" className="mt-4">
          <Form.Item
            name="category"
            label="反馈类型"
            rules={[{ required: true, message: '请选择反馈类型' }]}
          >
            <Input.Group compact>
              <Button onClick={() => feedbackForm.setFieldsValue({ category: '功能建议' })}>功能建议</Button>
              <Button onClick={() => feedbackForm.setFieldsValue({ category: '体验问题' })}>体验问题</Button>
              <Button onClick={() => feedbackForm.setFieldsValue({ category: '故障报错' })}>故障报错</Button>
            </Input.Group>
          </Form.Item>
          <Form.Item
            name="content"
            label="详细描述"
            rules={[{ required: true, message: '请填写详细描述' }, { min: 10, message: '至少 10 个字符' }]}
          >
            <Input.TextArea
              rows={4}
              maxLength={500}
              showCount
              placeholder="请具体说明您的建议或问题，方便我们快速定位与改进"
            />
          </Form.Item>
          <Form.Item name="contact" label="联系方式（选填）">
            <Input placeholder="邮箱或工号，便于我们回复" />
          </Form.Item>
        </Form>
      </Modal>

      {/* 底部资源链接 */}
      <div className="pt-12 border-t border-slate-200">
        <Row gutter={32}>
          <Col span={12}>
            <div className="flex gap-4 p-6 bg-slate-900 rounded-2xl text-white">
              <div className="flex-1">
                <Title level={4} style={{ color: 'white' }}>联系技术支持</Title>
                <Paragraph style={{ color: '#94a3b8' }}>
                  如果您在生产过程中遇到系统故障，请联系我们的驻厂工程师或拨打 24h 热线。
                </Paragraph>
                <Button type="primary" ghost>提交服务工单</Button>
              </div>
              <div className="text-slate-700"><LifeBuoy size={64} /></div>
            </div>
          </Col>
          <Col span={12}>
            <Title level={4}>快速链接</Title>
            <div className="grid grid-cols-2 gap-2">
              <Button type="link" className="text-left px-0 flex items-center gap-1">
                <ChevronRight size={14} /> 离线 PDF 用户手册 <ExternalLink size={14} />
              </Button>
              <Button type="link" className="text-left px-0 flex items-center gap-1">
                <ChevronRight size={14} /> 开发者 API 文档 <ExternalLink size={14} />
              </Button>
              <Button type="link" className="text-left px-0 flex items-center gap-1">
                <ChevronRight size={14} /> 视频教学教程 <ExternalLink size={14} />
              </Button>
              <Button type="link" className="text-left px-0 flex items-center gap-1">
                <ChevronRight size={14} /> 系统更新日志 (v2.4.0)
              </Button>
            </div>
          </Col>
        </Row>
      </div>
    </div>
  );
};

export default HelpCenter;