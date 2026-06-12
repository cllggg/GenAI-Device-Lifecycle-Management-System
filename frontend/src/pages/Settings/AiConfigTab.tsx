import React from 'react';
import { Alert, Form, Select, Slider, Input, Divider, Typography, Switch } from 'antd';
import { Cpu, Database } from 'lucide-react';
import type { AppSettings } from '../../types';
import { MODEL_OPTIONS } from './data';

const { Title } = Typography;

interface AiConfigTabProps {
  settings: AppSettings;
  onChange: (patch: Partial<AppSettings>) => void;
}

/**
 * AI 脑力配置 Tab
 *  - 模型选择 / 温度 / RAG Top-K / API 地址
 *  - 故障诊断插件 (autoCreateWorkOrder / realtimeMultimodal)
 */
export const AiConfigTab: React.FC<AiConfigTabProps> = ({ settings, onChange }) => (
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
        <Select options={MODEL_OPTIONS} />
      </Form.Item>
      <Form.Item
        label="推理温度 (Temperature)"
        extra="较低的值使输出更确定，较高的值增加创造性与发散性。建议：0.2 用于诊断。"
      >
        <Slider min={0} max={1} step={0.1} defaultValue={0.2} />
      </Form.Item>
      <Form.Item
        label="RAG 检索深度 (Top-K)"
        extra="从知识库中检索关联文档切片的数量。"
      >
        <Slider min={1} max={10} defaultValue={5} />
      </Form.Item>
      <Form.Item label="API 推理地址" initialValue="http://192.168.1.100:8000/v1">
        <Input prefix={<Database size={14} className="text-slate-400" />} />
      </Form.Item>

      <Divider />
      <Title level={5}>故障诊断插件</Title>
      <div className="space-y-4">
        <SettingRow
          title="自动生成维修工单"
          desc="AI 诊断结束后，自动提取关键字段并生成工单草稿"
          checked={!!settings.autoCreateWorkOrder}
          onChange={(v) => onChange({ autoCreateWorkOrder: v })}
        />
        <SettingRow
          title="实时多模态解析"
          desc="支持现场照片拍摄并进行故障点视觉标注"
          checked={!!settings.realtimeMultimodal}
          onChange={(v) => onChange({ realtimeMultimodal: v })}
        />
      </div>
    </Form>
  </div>
);

interface SettingRowProps {
  title: string;
  desc: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}

/** 设置项 - 左标题描述, 右侧 Switch */
const SettingRow: React.FC<SettingRowProps> = ({ title, desc, checked, onChange }) => (
  <div className="flex justify-between items-center">
    <div>
      <div className="font-medium">{title}</div>
      <div className="text-xs text-slate-400">{desc}</div>
    </div>
    <Switch checked={checked} onChange={onChange} />
  </div>
);
