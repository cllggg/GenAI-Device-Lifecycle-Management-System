import React, { useState, useRef, useEffect } from 'react';
import { 
  Send, 
  X, 
  Bot, 
  User, 
  ThumbsUp, 
  ThumbsDown, 
  FileText, 
  Loader2,
  Sparkles,
  Zap,
  Cpu,
  Wrench
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import { Input, Tag } from 'antd';
import { useStore } from '../store';
import { useDevices, useAlerts, useWorkOrders, useParts } from '../store';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  isStreaming?: boolean;
  citations?: Citation[];
  feedback?: 'positive' | 'negative' | null;
}

interface Citation {
  id: string;
  title: string;
  page?: string;
  text?: string;
}

interface ChatInterfaceProps {
  isOpen: boolean;
  onClose: () => void;
}

const ChatInterface: React.FC<ChatInterfaceProps> = ({ isOpen, onClose }) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: '你好！我是你的 GenAI 维保助手，已连接车间实时数据。',
      timestamp: new Date(),
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [showFeedbackInput, setShowFeedbackInput] = useState<string | null>(null);
  const [feedbackText, setFeedbackText] = useState('');

  const [isSuccessFeedback, setIsSuccessFeedback] = useState<string | null>(null);

  // 通过 useStore 引用稳定访问，避免 destructuring 警告
  const storeRef = useRef<ReturnType<typeof useStore> | null>(null);
  storeRef.current = useStore();

  // 接入真实设备数据上下文
  const devices = useDevices();
  const alerts = useAlerts();
  const workOrders = useWorkOrders();
  const parts = useParts();

  // 上下文摘要
  const contextSummary = React.useMemo(() => {
    const total = devices.length;
    const running = devices.filter(d => d.status === 'running').length;
    const warning = devices.filter(d => d.status === 'warning').length;
    const stopped = devices.filter(d => d.status === 'stopped').length;
    const avgHealth = total ? Math.round(devices.reduce((s, d) => s + d.healthScore, 0) / total) : 0;
    const criticalAlerts = alerts.filter(a => a.level === 'critical').length;
    const openWOs = workOrders.filter(w => w.status !== 'completed').length;
    const lowStock = parts.filter(p => p.stock < 5).length;
    return { total, running, warning, stopped, avgHealth, criticalAlerts, openWOs, lowStock };
  }, [devices, alerts, workOrders, parts]);

  // 上下文感知的智能回复生成器
  const generateSmartReply = (query: string): { content: string; citations: Citation[] } => {
    const q = query.toLowerCase();
    // 1. 设备健康度相关
    if (q.includes('健康') || q.includes('评分') || q.includes('健康度') || q.includes('整体')) {
      const worstDevice = devices.slice().sort((a, b) => a.healthScore - b.healthScore)[0];
      return {
        content: `📊 **车间整体健康度报告**\n\n当前 ${contextSummary.total} 台设备中：\n- ✅ 运行中：${contextSummary.running} 台\n- ⚠️ 警告：${contextSummary.warning} 台\n- 🛑 停机：${contextSummary.stopped} 台\n- **平均健康分：${contextSummary.avgHealth}**\n\n🔻 **最需关注设备**：${worstDevice?.id || '-'} ${worstDevice?.name || ''}（健康分 ${worstDevice?.healthScore ?? '-'})\n${worstDevice?.prediction ? `\n💡 AI 预测：${worstDevice.prediction}` : ''}\n\n建议立即查看【设备详情】或生成 AI 诊断报告。`,
        citations: [{ id: 'c1', title: '设备实时数据', text: `从 ${devices.length} 台设备实时采集` }],
      };
    }
    // 2. 告警相关
    if (q.includes('告警') || q.includes('异常') || q.includes('问题')) {
      const critical = alerts.filter(a => a.level === 'critical').slice(0, 3);
      if (critical.length === 0) {
        return {
          content: `✅ 当前无紧急告警，${alerts.length} 条一般告警已记录。车间状态平稳。`,
          citations: [],
        };
      }
      const lines = critical.map((a, i) => `${i + 1}. [${a.level === 'critical' ? '紧急' : '警告'}] **${a.device}** - ${a.message} (${a.time})`);
      return {
        content: `🚨 **当前活跃告警** (${contextSummary.criticalAlerts} 条紧急)\n\n${lines.join('\n')}\n\n💡 建议操作：\n1. 点击告警旁的【派工】按钮直接生成工单\n2. 紧急设备可一键停机并通知责任人`,
        citations: [{ id: 'c1', title: '告警系统', text: '实时采集' }],
      };
    }
    // 3. 工单相关
    if (q.includes('工单') || q.includes('任务') || q.includes('待办')) {
      return {
        content: `📋 **当前工单状态**\n\n- 待处理：${workOrders.filter(w => w.status === 'pending').length} 条\n- 进行中：${workOrders.filter(w => w.status === 'in_progress').length} 条\n- 已完成：${workOrders.filter(w => w.status === 'completed').length} 条\n\n**待派工单明细**：\n${workOrders.filter(w => w.status === 'pending').slice(0, 3).map((w, i) => `${i + 1}. ${w.id} - ${w.device} (${w.priority === 'high' ? '高' : w.priority === 'medium' ? '中' : '低'}优)`).join('\n') || '无'}`,
        citations: [],
      };
    }
    // 4. 备件相关
    if (q.includes('备件') || q.includes('库存') || q.includes('采购')) {
      const lowStockParts = parts.filter(p => p.stock < 5).slice(0, 3);
      return {
        content: `📦 **备件库存概览**\n\n- 总计备件：${parts.length} 项\n- 低库存 (<5)：${contextSummary.lowStock} 项\n\n**低库存提醒**：\n${lowStockParts.length > 0 ? lowStockParts.map((p, i) => `${i + 1}. **${p.partName}** - 关联 ${p.device} (库存 ${p.stock})`).join('\n') : '暂无'}\n\n💡 点击【备件需求预测】可导出 CSV 或一键发送询价邮件给供应商。`,
        citations: [],
      };
    }
    // 5. 设备具体查询 (CNC-001, 机器人A 等)
    const deviceMatch = devices.find(d => q.includes(d.id.toLowerCase()) || q.includes(d.name));
    if (deviceMatch) {
      const rt = deviceMatch.realtime;
      const status = deviceMatch.status === 'running' ? '✅ 运行中' : deviceMatch.status === 'warning' ? '⚠️ 警告' : deviceMatch.status === 'stopped' ? '🛑 停机' : '🔧 维修中';
      return {
        content: `🔍 **${deviceMatch.id} ${deviceMatch.name}** 详情\n\n- 状态：${status}\n- 健康分：**${deviceMatch.healthScore}** ${deviceMatch.healthScore >= 80 ? '🟢' : deviceMatch.healthScore >= 60 ? '🟡' : '🔴'}\n- 产线：${deviceMatch.line}\n- 最近保养：${deviceMatch.lastMaintenance}\n${rt ? `- 振动：${rt.vibration} mm/s\n- 温度：${rt.temperature} °C\n- 负载：${rt.load} %\n- 电流：${rt.current} A` : ''}\n\n${deviceMatch.prediction ? `💡 AI 预测：${deviceMatch.prediction}` : ''}\n\n点击设备卡片可进入详情页生成 AI 诊断报告。`,
        citations: [],
      };
    }
    // 6. 默认 - 综合摘要
    return {
      content: `🤖 **车间实时摘要**\n\n📈 整体：${contextSummary.total} 台设备，平均健康 ${contextSummary.avgHealth} 分\n🚨 告警：${contextSummary.criticalAlerts} 条紧急 / ${alerts.length} 条总\n📋 工单：${contextSummary.openWOs} 条未完成\n📦 备件：${contextSummary.lowStock} 项低库存\n\n💬 你可以问我：\n- "现在哪些设备最危险？"\n- "显示今天的告警"\n- "备件库存情况"\n- "CNC-001 怎么样"\n- "当前工单"`,
      citations: [],
    };
  };

  const handleFeedback = (msgId: string, type: 'positive' | 'negative') => {
    setMessages(prev => prev.map(m =>
      m.id === msgId ? { ...m, feedback: type } : m
    ));
    if (type === 'negative') {
      setShowFeedbackInput(msgId);
    } else {
      storeRef.current?.setChatFeedback(msgId, type);
      setIsSuccessFeedback(msgId);
      setTimeout(() => setIsSuccessFeedback(null), 3000);
    }
  };

  const submitFeedback = (msgId: string) => {
    storeRef.current?.setChatFeedback(msgId, 'negative', feedbackText);
    setShowFeedbackInput(null);
    setFeedbackText('');
    setIsSuccessFeedback(msgId);
    setTimeout(() => setIsSuccessFeedback(null), 3000);
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isThinking, showFeedbackInput]);

  const [thinkingStep, setThinkingStep] = useState(0);

  const handleSend = async () => {
    if (!inputValue.trim()) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: inputValue,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMsg]);
    setInputValue('');
    setIsThinking(true);
    setThinkingStep(0);

    // Simulate thinking steps
    const steps = [
      "正在理解问题...",
      "正在检索设备实时数据...",
      "正在匹配历史维修案例库...",
      "正在生成诊断建议..."
    ];

    let currentStep = 0;
    const thinkingInterval = setInterval(() => {
      currentStep++;
      if (currentStep < steps.length) {
        setThinkingStep(currentStep);
      } else {
        clearInterval(thinkingInterval);
      }
    }, 500);

    // Simulate AI processing and RAG retrieval
    setTimeout(() => {
      clearInterval(thinkingInterval);
      setIsThinking(false);
      const aiMsgId = (Date.now() + 1).toString();
      const reply = generateSmartReply(inputValue);

      const aiMsg: Message = {
        id: aiMsgId,
        role: 'assistant',
        content: '', // Start empty for streaming effect
        timestamp: new Date(),
        isStreaming: true,
        citations: reply.citations,
      };

      setMessages(prev => [...prev, aiMsg]);

      // Simulate streaming
      const fullResponse = reply.content;
      let i = 0;
      const streamInterval = setInterval(() => {
        setMessages(prev => prev.map(m => {
          if (m.id === aiMsgId) {
            return { ...m, content: fullResponse.substring(0, i + 1) };
          }
          return m;
        }));
        i += 2;
        if (i >= fullResponse.length) {
          clearInterval(streamInterval);
          setMessages(prev => prev.map(m => {
            if (m.id === aiMsgId) return { ...m, isStreaming: false };
            return m;
          }));
        }
      }, 16); // ~60fps streaming
    }, 1500); // 1.5s thinking time
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/20 backdrop-blur-sm z-[40]"
          />
          
          {/* Chat Panel */}
          <motion.div
            initial={{ x: '100%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed right-0 top-0 bottom-0 w-full md:w-[450px] bg-surface shadow-2xl z-[50] flex flex-col border-l border-border"
          >
            {/* Header */}
            <div className="h-16 border-b border-border flex items-center justify-between px-6 bg-surface/80 backdrop-blur glass">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-primary to-purple-500 flex items-center justify-center text-white shadow-lg shadow-primary/20">
                  <Sparkles size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800">GenAI 助手</h3>
                  <p className="text-xs text-slate-500 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
                    在线 • 已开启 RAG
                  </p>
                </div>
              </div>
              <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full text-slate-500 transition-colors">
                <X size={20} />
              </button>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50/50">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={clsx(
                    "flex gap-4 max-w-full",
                    msg.role === 'user' ? "flex-row-reverse" : "flex-row"
                  )}
                >
                  {/* Avatar */}
                  <div className={clsx(
                    "w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 shadow-sm",
                    msg.role === 'user' ? "bg-primary text-white" : "bg-white border border-slate-200 text-primary"
                  )}>
                    {msg.role === 'user' ? <User size={16} /> : <Bot size={16} />}
                  </div>

                  {/* Bubble */}
                  <div className={clsx(
                    "flex flex-col gap-2 max-w-[85%]",
                    msg.role === 'user' ? "items-end" : "items-start"
                  )}>
                    <div className={clsx(
                      "px-4 py-3 rounded-2xl shadow-sm text-sm leading-relaxed whitespace-pre-wrap",
                      msg.role === 'user' 
                        ? "bg-primary text-white rounded-tr-sm" 
                        : "bg-white border border-slate-200 text-slate-800 rounded-tl-sm"
                    )}>
                      {msg.content}
                      {msg.isStreaming && <span className="inline-block w-1.5 h-4 ml-1 align-middle bg-primary animate-pulse"/>}
                    </div>

                    {/* Citations (Only for Assistant) */}
                    {msg.role === 'assistant' && msg.citations && msg.citations.length > 0 && !msg.isStreaming && (
                      <div className="flex flex-wrap gap-3 mt-3">
                        {msg.citations.map(citation => (
                          <div 
                            key={citation.id}
                            className="flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 rounded-lg shadow-sm hover:border-indigo-300 hover:shadow-md transition-all cursor-pointer group/citation relative overflow-hidden"
                          >
                            <div className="absolute left-0 top-0 bottom-0 w-1 bg-indigo-500"></div>
                            <FileText size={14} className="text-indigo-600" />
                            <div className="flex flex-col">
                              <span className="text-[11px] font-bold text-slate-800 truncate max-w-[160px]">{citation.title}</span>
                              {citation.page && <span className="text-[10px] text-slate-500">来源: {citation.page}</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Feedback (Only for Assistant) */}
                    {msg.role === 'assistant' && !msg.isStreaming && (
                      <div className="mt-3 flex flex-col gap-2">
                        <div className="flex items-center gap-3">
                          <span className="text-[11px] text-slate-400">回答是否有帮助？</span>
                          <div className="flex items-center gap-2">
                            <button 
                              onClick={() => handleFeedback(msg.id, 'positive')}
                              className={clsx(
                                "p-1.5 hover:bg-slate-100 rounded-md transition-all",
                                msg.feedback === 'positive' ? "text-green-600 bg-green-50" : "text-slate-400 hover:text-green-600"
                              )}
                            >
                              <ThumbsUp size={14} fill={msg.feedback === 'positive' ? "currentColor" : "none"} />
                            </button>
                            <button 
                              onClick={() => handleFeedback(msg.id, 'negative')}
                              className={clsx(
                                "p-1.5 hover:bg-slate-100 rounded-md transition-all",
                                msg.feedback === 'negative' ? "text-red-500 bg-red-50" : "text-slate-400 hover:text-red-500"
                              )}
                            >
                              <ThumbsDown size={14} fill={msg.feedback === 'negative' ? "currentColor" : "none"} />
                            </button>
                          </div>
                          
                          {isSuccessFeedback === msg.id && (
                            <motion.span 
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              className="text-[11px] text-green-600 font-medium"
                            >
                              感谢您的反馈，已存入知识库！
                            </motion.span>
                          )}
                        </div>
                        
                        {/* Negative Feedback Input */}
                        <AnimatePresence>
                          {showFeedbackInput === msg.id && (
                            <motion.div 
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              className="bg-slate-50 border border-slate-200 rounded-xl p-4 shadow-inner"
                            >
                              <p className="text-xs font-semibold text-slate-700 mb-2">帮助我们改进诊断结果</p>
                              <Input.TextArea 
                                value={feedbackText}
                                onChange={(e) => setFeedbackText(e.target.value)}
                                placeholder="请输入正确的排查步骤或补充信息..."
                                className="text-sm mb-3 rounded-lg border-slate-200"
                                autoSize={{ minRows: 2, maxRows: 4 }}
                              />
                              <div className="flex justify-end gap-2">
                                <button 
                                  onClick={() => setShowFeedbackInput(null)}
                                  className="text-xs text-slate-500 hover:text-slate-700 px-3 py-1.5 font-medium"
                                >
                                  取消
                                </button>
                                <button 
                                  onClick={() => submitFeedback(msg.id)}
                                  className="text-xs bg-primary text-white px-4 py-1.5 rounded-lg hover:bg-primary-dark font-medium shadow-sm"
                                >
                                  提交并修正
                                </button>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {isThinking && (
                <div className="flex gap-4">
                  <div className="w-8 h-8 rounded-full bg-white border border-slate-200 flex items-center justify-center text-primary shadow-sm">
                    <Loader2 size={16} className="animate-spin" />
                  </div>
                  <div className="bg-white border border-slate-200 px-5 py-4 rounded-2xl rounded-tl-sm shadow-sm min-w-[240px]">
                    <div className="space-y-3">
                      <div className="flex items-center gap-3 text-sm text-slate-600 font-medium">
                        <motion.div
                          animate={{ opacity: [0.4, 1, 0.4] }}
                          transition={{ duration: 1.5, repeat: Infinity }}
                          className="w-2 h-2 bg-primary rounded-full"
                        />
                        {[
                          "正在理解问题...",
                          "正在检索《伺服驱动器维护手册》...",
                          "正在匹配历史维修案例库...",
                          "正在生成诊断建议..."
                        ][thinkingStep]}
                      </div>
                      <div className="space-y-2">
                        <div className="h-2 bg-slate-100 rounded-full w-full overflow-hidden">
                          <motion.div 
                            className="h-full bg-primary/30"
                            initial={{ width: "0%" }}
                            animate={{ width: `${(thinkingStep + 1) * 25}%` }}
                          />
                        </div>
                        <div className="flex gap-2">
                          <div className="h-4 bg-slate-50 rounded w-20 animate-pulse" />
                          <div className="h-4 bg-slate-50 rounded w-24 animate-pulse" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="p-4 bg-surface border-t border-border">
              {/* 快捷问题 chips */}
              <div className="flex flex-wrap gap-2 mb-3">
                {[
                  { icon: '📊', label: '整体健康度', query: '车间整体健康度怎么样' },
                  { icon: '🚨', label: '当前告警', query: '显示当前告警' },
                  { icon: '📋', label: '待办工单', query: '当前有哪些待办工单' },
                  { icon: '📦', label: '低库存备件', query: '备件库存情况' },
                ].map(chip => (
                  <button
                    key={chip.label}
                    onClick={() => { setInputValue(chip.query); setTimeout(() => handleSend(), 100); }}
                    disabled={isThinking}
                    className="text-xs px-3 py-1.5 rounded-full bg-slate-100 hover:bg-blue-50 hover:text-blue-600 text-slate-700 transition-colors disabled:opacity-50"
                  >
                    <span className="mr-1">{chip.icon}</span>{chip.label}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Input.TextArea
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="询问关于报警、维保或备件的信息..."
                  autoSize={{ minRows: 1, maxRows: 4 }}
                  className="!pr-12 !py-3 !px-4 !rounded-xl !bg-slate-50 !border-transparent focus:!bg-white focus:!border-primary/50 focus:!shadow-none resize-none custom-scrollbar"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                />
                <button 
                  onClick={handleSend}
                  disabled={!inputValue.trim() || isThinking}
                  className="absolute right-2 bottom-2 p-2 bg-primary text-white rounded-lg hover:bg-primary-dark disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <Send size={16} />
                </button>
              </div>
              <p className="text-center text-xs text-slate-400 mt-2">
                AI 可能会出错。请核实重要信息。
              </p>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default ChatInterface;
