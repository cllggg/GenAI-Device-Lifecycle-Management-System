import React from 'react';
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
  Timeline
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
  BrainCircuit
} from 'lucide-react';

const { Title, Paragraph, Text } = Typography;
const { Panel } = Collapse;

const HelpCenter: React.FC = () => {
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
          }
        ]}
      />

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