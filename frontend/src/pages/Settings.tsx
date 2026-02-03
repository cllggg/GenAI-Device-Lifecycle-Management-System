import React, { useState } from 'react';
import { 
  Card, 
  Tabs, 
  Form, 
  Input, 
  Button, 
  Switch, 
  Select, 
  Slider, 
  Avatar, 
  Divider, 
  Tag, 
  Alert,
  Typography,
  message,
  Table
} from 'antd';
import { 
  User, 
  Bot, 
  Bell, 
  Shield, 
  Globe, 
  Moon, 
  Sun, 
  Mail, 
  Save,
  Cpu,
  Database,
  Lock,
  History
} from 'lucide-react';

const { Title, Text } = Typography;

const Settings: React.FC = () => {
  const [loading, setLoading] = useState(false);

  const onSave = () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      message.success('设置保存成功');
    }, 1000);
  };

  return (
    <div className="p-6 space-y-6 max-w-[1200px] mx-auto">
      <div className="flex justify-between items-center">
        <div>
          <Title level={2}>系统设置</Title>
          <Text type="secondary">管理您的个人偏好、AI 模型配置及系统安全选项。</Text>
        </div>
        <Button type="primary" icon={<Save size={16} />} loading={loading} onClick={onSave}>
          保存更改
        </Button>
      </div>

      <Card className="shadow-sm border-slate-200">
        <Tabs
          tabPosition="left"
          items={[
            {
              key: 'profile',
              label: (
                <span className="flex items-center gap-2 py-2">
                  <User size={18} /> 个人资料
                </span>
              ),
              children: (
                <div className="pl-8 max-w-2xl space-y-6">
                  <div className="flex items-center gap-6">
                    <Avatar size={80} icon={<User />} className="bg-primary/10 text-primary" />
                    <div>
                      <Button>更换头像</Button>
                      <div className="mt-2 text-xs text-slate-400">支持 JPG、PNG 格式，大小不超过 2MB</div>
                    </div>
                  </div>
                  <Form layout="vertical">
                    <div className="grid grid-cols-2 gap-4">
                      <Form.Item label="姓名" initialValue="张工">
                        <Input />
                      </Form.Item>
                      <Form.Item label="工号" initialValue="ENG-2024-001">
                        <Input disabled />
                      </Form.Item>
                    </div>
                    <Form.Item label="电子邮箱" initialValue="zhang.gong@factory-ai.com">
                      <Input prefix={<Mail size={14} className="text-slate-400" />} />
                    </Form.Item>
                    <Form.Item label="所属部门" initialValue="运维工程部">
                      <Select>
                        <Select.Option value="om">运维工程部</Select.Option>
                        <Select.Option value="prod">生产计划部</Select.Option>
                        <Select.Option value="qa">品质管理部</Select.Option>
                      </Select>
                    </Form.Item>
                  </Form>
                </div>
              )
            },
            {
              key: 'ai-config',
              label: (
                <span className="flex items-center gap-2 py-2">
                  <Bot size={18} /> AI 脑力配置
                </span>
              ),
              children: (
                <div className="pl-8 max-w-2xl space-y-6">
                  <Alert
                    message="核心模型设置"
                    description="调整 GenAI-ELM 系统背后的 LLM 推理逻辑，修改这些设置将直接影响诊断建议的质量与速度。"
                    type="info"
                    showIcon
                    icon={<Cpu size={20} />}
                  />
                  <Form layout="vertical">
                    <Form.Item label="当前使用的模型" initialValue="qwen-72b-chat">
                      <Select>
                        <Select.Option value="qwen-72b-chat">Qwen-72B-Chat (工厂私有化部署)</Select.Option>
                        <Select.Option value="llama-3-70b">Llama-3-70B-Instruct (高性能模式)</Select.Option>
                        <Select.Option value="gpt-4o">GPT-4o (云端应急备份)</Select.Option>
                      </Select>
                    </Form.Item>
                    <Form.Item label="推理温度 (Temperature)" extra="较低的值使输出更确定，较高的值增加创造性与发散性。建议：0.2 用于诊断。">
                      <Slider min={0} max={1} step={0.1} defaultValue={0.2} />
                    </Form.Item>
                    <Form.Item label="RAG 检索深度 (Top-K)" extra="从知识库中检索关联文档切片的数量。">
                      <Slider min={1} max={10} defaultValue={5} />
                    </Form.Item>
                    <Form.Item label="API 推理地址" initialValue="http://192.168.1.100:8000/v1">
                      <Input prefix={<Database size={14} className="text-slate-400" />} />
                    </Form.Item>
                    <Divider />
                    <Title level={5}>故障诊断插件</Title>
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <div>
                          <div className="font-medium">自动生成维修工单</div>
                          <div className="text-xs text-slate-400">AI 诊断结束后，自动提取关键字段并生成工单草稿</div>
                        </div>
                        <Switch defaultChecked />
                      </div>
                      <div className="flex justify-between items-center">
                        <div>
                          <div className="font-medium">实时多模态解析</div>
                          <div className="text-xs text-slate-400">支持现场照片拍摄并进行故障点视觉标注</div>
                        </div>
                        <Switch defaultChecked />
                      </div>
                    </div>
                  </Form>
                </div>
              )
            },
            {
              key: 'notifications',
              label: (
                <span className="flex items-center gap-2 py-2">
                  <Bell size={18} /> 通知路由
                </span>
              ),
              children: (
                <div className="pl-8 max-w-3xl space-y-6">
                  <Title level={5}>预警推送设置</Title>
                  <Table 
                    pagination={false}
                    dataSource={[
                      { key: '1', level: '紧急 (Critical)', app: true, email: true, sms: true },
                      { key: '2', level: '警告 (Warning)', app: true, email: true, sms: false },
                      { key: '3', level: '提示 (Info)', app: true, email: false, sms: false },
                    ]}
                    columns={[
                      { title: '告警级别', dataIndex: 'level', key: 'level', render: (text, record) => (
                        <Tag color={record.key === '1' ? 'red' : record.key === '2' ? 'orange' : 'blue'}>{text}</Tag>
                      )},
                      { title: '站内推送', dataIndex: 'app', key: 'app', render: (val) => <Switch defaultChecked={val} size="small" /> },
                      { title: '邮件通知', dataIndex: 'email', key: 'email', render: (val) => <Switch defaultChecked={val} size="small" /> },
                      { title: '短信/飞书', dataIndex: 'sms', key: 'sms', render: (val) => <Switch defaultChecked={val} size="small" /> },
                    ]}
                  />
                  <Divider />
                  <Form layout="vertical">
                    <Form.Item label="静默时段" extra="在此时段内，仅推送“紧急”级别的报警。">
                      <Select mode="multiple" placeholder="选择静默时间" defaultValue={['0', '1', '2', '3', '4', '5']}>
                        {Array.from({ length: 24 }).map((_, i) => (
                          <Select.Option key={i} value={i.toString()}>{i}:00</Select.Option>
                        ))}
                      </Select>
                    </Form.Item>
                  </Form>
                </div>
              )
            },
            {
              key: 'security',
              label: (
                <span className="flex items-center gap-2 py-2">
                  <Shield size={18} /> 安全与审计
                </span>
              ),
              children: (
                <div className="pl-8 max-w-2xl space-y-6">
                  <div className="space-y-4">
                    <Title level={5}>权限管理</Title>
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex-1">
                        <div className="text-xs text-slate-400">当前角色</div>
                        <div className="font-bold flex items-center gap-2">
                          高级运维工程师 <Tag color="gold">Admin</Tag>
                        </div>
                      </div>
                      <Button icon={<Lock size={14} />}>修改密码</Button>
                    </div>
                  </div>
                  <Divider />
                  <div className="space-y-4">
                    <Title level={5}>最近登录记录</Title>
                    <div className="bg-slate-50 rounded-lg border border-slate-200 divide-y divide-slate-200">
                      {[
                        { time: '2024-03-22 10:45:12', ip: '192.168.1.52', device: 'Chrome / Windows', status: '成功' },
                        { time: '2024-03-21 14:20:05', ip: '192.168.1.52', device: 'Chrome / Windows', status: '成功' },
                        { time: '2024-03-20 09:12:33', ip: '172.16.5.122', device: 'Edge / Windows', status: '成功' },
                      ].map((item, i) => (
                        <div key={i} className="p-3 flex justify-between items-center text-xs">
                          <div>
                            <div className="font-medium text-slate-700">{item.time}</div>
                            <div className="text-slate-400">{item.ip} · {item.device}</div>
                          </div>
                          <Tag color="success" className="mr-0">{item.status}</Tag>
                        </div>
                      ))}
                    </div>
                    <Button type="link" size="small" icon={<History size={14} />}>查看完整审计日志</Button>
                  </div>
                </div>
              )
            },
            {
              key: 'appearance',
              label: (
                <span className="flex items-center gap-2 py-2">
                  <Globe size={18} /> 界面与显示
                </span>
              ),
              children: (
                <div className="pl-8 max-w-2xl space-y-6">
                  <Form layout="vertical">
                    <Form.Item label="语言设置" initialValue="zh-CN">
                      <Select>
                        <Select.Option value="zh-CN">简体中文 (Simplified Chinese)</Select.Option>
                        <Select.Option value="en-US">English (United States)</Select.Option>
                        <Select.Option value="ja-JP">日本語 (Japanese)</Select.Option>
                      </Select>
                    </Form.Item>
                    <Form.Item label="外观主题">
                      <div className="flex gap-4">
                        <Card 
                          hoverable 
                          size="small" 
                          className="w-32 text-center border-primary bg-slate-50"
                          cover={<div className="h-16 flex items-center justify-center bg-white"><Sun className="text-amber-500" /></div>}
                        >
                          明亮模式
                        </Card>
                        <Card 
                          hoverable 
                          size="small" 
                          className="w-32 text-center"
                          cover={<div className="h-16 flex items-center justify-center bg-slate-900"><Moon className="text-indigo-400" /></div>}
                        >
                          深色模式
                        </Card>
                      </div>
                    </Form.Item>
                    <Form.Item label="数据刷新频率" initialValue="5s">
                      <Select>
                        <Select.Option value="1s">实时 (1秒)</Select.Option>
                        <Select.Option value="5s">标准 (5秒)</Select.Option>
                        <Select.Option value="30s">节能 (30秒)</Select.Option>
                      </Select>
                    </Form.Item>
                  </Form>
                </div>
              )
            }
          ]}
        />
      </Card>

      <div className="flex justify-end gap-3 text-xs text-slate-400">
        <span>系统版本: v2.4.0-stable</span>
        <Divider type="vertical" />
        <span>最后同步时间: 2024-03-22 11:30</span>
      </div>
    </div>
  );
};

export default Settings;
