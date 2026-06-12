import React from 'react';
import { Mic, Square, Sparkles, Send } from 'lucide-react';
import { Button } from 'antd';

export interface AiAnalysis {
  text: string;
  extracted: { cause: string; action: string; parts: string };
}

interface Props {
  isRecording: boolean;
  aiAnalysis: AiAnalysis | null;
  onToggleVoice: () => void;
  onSubmit: () => void;
}

/**
 * AI 辅助汇报 (仅 status='in_progress' 时显示)
 *  - 圆形麦克风按钮切换录音
 *  - AI 识别结果卡: 原始文本 + 根因/措施/备件 3 维
 *  - 提交验收按钮
 */
export const WorkOrderAIReport: React.FC<Props> = ({
  isRecording, aiAnalysis, onToggleVoice, onSubmit,
}) => (
  <div className="border border-indigo-100 bg-indigo-50/50 rounded-xl p-6">
    <div className="flex items-center justify-between mb-4">
      <h3 className="font-bold text-indigo-900 flex items-center gap-2">
        <Mic size={20} /> AI 辅助汇报
      </h3>
      <Button
        type={isRecording ? 'primary' : 'default'}
        danger={isRecording}
        shape="circle"
        icon={isRecording ? <Square size={20} fill="currentColor" /> : <Mic size={20} />}
        size="large"
        onClick={onToggleVoice}
        className={isRecording ? 'animate-pulse' : ''}
      />
    </div>
    <p className="text-sm text-indigo-600 mb-4">
      点击麦克风，直接描述维修经过。AI 将自动识别并填充表单。
    </p>
    {aiAnalysis && (
      <div className="bg-white rounded-lg p-4 border border-indigo-100 shadow-sm mb-4">
        <div className="text-xs font-bold text-indigo-500 uppercase tracking-wider mb-2 flex items-center gap-2">
          <Sparkles size={12} /> AI 智能识别
        </div>
        <div className="text-slate-600 italic mb-3 text-sm bg-slate-50 p-3 rounded border border-slate-100">
          "{aiAnalysis.text}"
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <div className="bg-orange-50 border border-orange-100 p-2 rounded">
            <div className="text-[10px] text-orange-400 font-bold uppercase">根本原因</div>
            <div className="text-xs text-orange-800">{aiAnalysis.extracted.cause}</div>
          </div>
          <div className="bg-green-50 border border-green-100 p-2 rounded">
            <div className="text-[10px] text-green-400 font-bold uppercase">采取措施</div>
            <div className="text-xs text-green-800">{aiAnalysis.extracted.action}</div>
          </div>
          <div className="bg-blue-50 border border-blue-100 p-2 rounded">
            <div className="text-[10px] text-blue-400 font-bold uppercase">使用备件</div>
            <div className="text-xs text-blue-800">{aiAnalysis.extracted.parts}</div>
          </div>
        </div>
      </div>
    )}
    <div className="flex gap-2">
      <Button type="primary" icon={<Send size={14} />} onClick={onSubmit}>
        提交验收
      </Button>
    </div>
  </div>
);
