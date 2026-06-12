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
  BookOpen,
  ChevronDown,
  ChevronRight,
  Cpu,
  ListChecks,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import { Input, Tag } from 'antd';
import { useStore } from '../store/selectors';
import { useDevices, useAlerts, useWorkOrders, useParts } from '../store/selectors';
import { runAgent, type AgentPlan, type AgentStep } from '../copilot/engine';
import { findSimilar, cacheResult } from '../copilot/cache';
import { recordCopilotEvent } from '../copilot/events';
import { toolImplementations } from '../copilot/tools';
import { CATEGORY_LABELS, CATEGORY_COLORS } from '../copilot/knowledge';
import { useCopilot } from '../hooks/useCopilot';
import type { CopilotChatResponse } from '../service/copilotApi';
import type { ChatTurn } from '../copilot/types';
import type { Citation } from '../copilot/types';
import StreamingMarkdown from './StreamingMarkdown';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  /** 完整答案 (流式阶段使用, content 在流式完成后与 fullSource 一致) */
  fullSource?: string;
  timestamp: Date;
  isStreaming?: boolean;
  citations?: Citation[];
  feedback?: 'positive' | 'negative' | null;
  /** Agent 推理计划 (用于展开工具调用链) */
  agentPlan?: AgentPlan;
  /** 当前展开的步骤索引 */
  currentStep?: number;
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
      content: '你好!我是你的 GenAI 维保助手,已连接车间实时数据 + 知识库 + 7 个工具,试试问我"车间整体健康度"或"怎么换主轴轴承"',
      timestamp: new Date(),
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [showFeedbackInput, setShowFeedbackInput] = useState<string | null>(null);
  const [feedbackText, setFeedbackText] = useState('');

  const [isSuccessFeedback, setIsSuccessFeedback] = useState<string | null>(null);
  const [expandedPlanMsgId, setExpandedPlanMsgId] = useState<string | null>(null);

  // 通过 useStore 引用稳定访问，避免 destructuring 警告
  const storeRef = useRef<ReturnType<typeof useStore> | null>(null);
  // eslint-disable-next-line react-hooks/refs -- latest-ref pattern
  storeRef.current = useStore();

  // 接入真实设备数据上下文
  const devices = useDevices();
  const alerts = useAlerts();
  const workOrders = useWorkOrders();
  const parts = useParts();

  // ===== 智能回复: 改为 Agent 推理 (RAG + Tool Use) =====
  // 旧的硬编码 generateSmartReply 已弃用, 由 copilot/engine.runAgent 取代

  const handleFeedback = (msgId: string, type: 'positive' | 'negative') => {
    setMessages(prev => prev.map(m =>
      m.id === msgId ? { ...m, feedback: type } : m
    ));
    // 调用 submit_feedback 工具 (P3-5 新增)
    const result = toolImplementations.submit_feedback(
      {
        rating: type === 'positive' ? 'up' : 'down',
        answerId: msgId,
        reason: type === 'negative' ? '用户主动反馈' : undefined,
      },
      { devices, alerts, workOrders, parts },
    );
    if (type === 'negative') {
      setShowFeedbackInput(msgId);
    } else {
      storeRef.current?.setChatFeedback(msgId, type);
      setIsSuccessFeedback(result.summary);
      setTimeout(() => setIsSuccessFeedback(null), 3000);
    }
  };

  const submitFeedback = (msgId: string) => {
    storeRef.current?.setChatFeedback(msgId, 'negative', feedbackText);
    // 调用 submit_feedback 工具
    toolImplementations.submit_feedback(
      { rating: 'down', answerId: msgId, reason: feedbackText },
      { devices, alerts, workOrders, parts },
    );
    setShowFeedbackInput(null);
    setFeedbackText('');
    setIsSuccessFeedback('已记录 👎 反馈,模型将持续改进');
    setTimeout(() => setIsSuccessFeedback(null), 3000);
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isThinking, showFeedbackInput]);

  // 智能体 hook: mock 模式下走本地 runAgent, 真实模式下走 copilotApi / SSE
  const lastPlanRef = useRef<AgentPlan | null>(null);
  const copilot = useCopilot({
    mockFallback: (payload): CopilotChatResponse => {
      const t0 = performance.now();
      const history: ChatTurn[] = messages.slice(-5).map((m) => ({
        role: m.role,
        content: m.content || m.fullSource || '',
        deviceHint: m.role === 'assistant' ? m.agentPlan?.deviceMatch : undefined,
        ts: m.timestamp instanceof Date ? m.timestamp.getTime() : Date.now(),
      }));
      // P7-3: 命中相似问题直接复用, 跳过 runAgent
      const cached = findSimilar<AgentPlan>(payload.query);
      let plan: AgentPlan;
      let hit = false;
      let matchedQuery: string | undefined;
      if (cached && messages.length === 0) {
        plan = cached.result;
        hit = true;
        matchedQuery = cached.query;
      } else {
        plan = runAgent(payload.query, { devices, alerts, workOrders, parts }, history);
        cacheResult(payload.query, plan);
      }
      const durationMs = performance.now() - t0;
      recordCopilotEvent({
        query: payload.query,
        hit,
        matchedQuery,
        planSteps: plan.steps?.length ?? 0,
        finalLength: plan.finalAnswer?.length ?? 0,
        durationMs,
      });
      // 缓存 plan 到闭包, 等 useCopilot 解析完再 setState
      lastPlanRef.current = plan;
      return {
        content: plan.finalAnswer,
        citations: plan.citations,
        tools: plan.steps.filter((s: AgentStep) => s.type === 'tool').map((s: AgentStep) => ({ name: s.label, ok: true, summary: s.detail || '' })),
        deviceMatch: plan.deviceMatch,
        steps: plan.steps.map((s: AgentStep) => ({ type: s.type, label: s.label, detail: s.detail })),
      };
    },
    onDone: (final) => {
      // 把 useCopilot 拿到的最终结果落到本地消息流
      const plan = lastPlanRef.current;
      const aiMsgId = (Date.now() + 1).toString();
      const aiMsg: Message = {
        id: aiMsgId,
        role: 'assistant',
        content: '',
        fullSource: final.content,
        timestamp: new Date(),
        isStreaming: true,
        citations: final.citations,
        agentPlan: plan ?? undefined,
      };
      setMessages(prev => [...prev, aiMsg]);
      // 估算流式时长
      const totalChars = final.content.length;
      const closeDelay = Math.max(1200, Math.min(6000, totalChars * 8));
      setTimeout(() => {
        setMessages(prev => prev.map(m =>
          m.id === aiMsgId ? { ...m, isStreaming: false, content: m.fullSource ?? m.content } : m,
        ));
      }, closeDelay);
      setIsThinking(false);
      lastPlanRef.current = null;
    },
  });

  const handleSend = async () => {
    // P7-3: 防止重复发送 (用户狂点发送按钮 / Enter 多次)
    if (!inputValue.trim() || isThinking) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: inputValue,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMsg]);
    setInputValue('');
    setIsThinking(true);

    // 通过 useCopilot 走 mock 模式 (mockFallback 注入) 或真实后端
    const final = await copilot.send({ query: inputValue || '' });
    if (!final) {
      // 失败回滚
      setIsThinking(false);
      const aiMsgId = (Date.now() + 1).toString();
      setMessages(prev => [...prev, {
        id: aiMsgId, role: 'assistant', content: '抱歉, 推理出错了, 请重试.',
        timestamp: new Date(),
      }]);
    }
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
                      "px-4 py-3 rounded-2xl shadow-sm text-sm leading-relaxed",
                      msg.role === 'user'
                        ? "bg-primary text-white rounded-tr-sm"
                        : "bg-white border border-slate-200 text-slate-800 rounded-tl-sm"
                    )}>
                      {msg.role === 'assistant' && msg.fullSource ? (
                        <StreamingMarkdown
                          source={msg.fullSource}
                          speed={8}
                          chunkSize={2}
                          showCursor={msg.isStreaming}
                        />
                      ) : (
                        <span className="whitespace-pre-wrap">{msg.content}</span>
                      )}
                      {msg.isStreaming && !msg.fullSource && (
                        <span className="inline-block w-1.5 h-4 ml-1 align-middle bg-primary animate-pulse"/>
                      )}
                    </div>

                    {/* Agent Plan: 展开/收起工具调用链 */}
                    {msg.role === 'assistant' && msg.agentPlan && !msg.isStreaming && (
                      <div className="mt-2 w-full max-w-full">
                        <button
                          onClick={() => setExpandedPlanMsgId(expandedPlanMsgId === msg.id ? null : msg.id)}
                          className="flex items-center gap-1.5 text-[11px] text-slate-500 hover:text-primary transition-colors"
                        >
                          {expandedPlanMsgId === msg.id ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                          <ListChecks size={12} />
                          <span>
                            查看推理过程 ({msg.agentPlan.steps.length} 步 · {msg.agentPlan.toolPlan.length} 个工具调用 · 知识库 {msg.agentPlan.recallCategory || '全部'})
                          </span>
                        </button>
                        <AnimatePresence>
                          {expandedPlanMsgId === msg.id && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              className="overflow-hidden"
                            >
                              <div className="mt-2 bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2 text-xs">
                                {msg.agentPlan.steps.map((step, idx) => (
                                  <div key={idx} className="flex items-start gap-2">
                                    <div className={clsx(
                                      "w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 text-[10px] font-bold text-white",
                                      step.type === 'think' ? "bg-slate-500" :
                                        step.type === 'tool' ? "bg-blue-500" :
                                          step.type === 'recall' ? "bg-purple-500" : "bg-green-600"
                                    )}>
                                      {idx + 1}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <div className="font-semibold text-slate-700">{step.label}</div>
                                      {step.detail && <div className="text-slate-500 text-[11px] mt-0.5">{step.detail}</div>}
                                      {step.toolResult && (
                                        <div className="mt-1 px-2 py-1 bg-white border border-slate-200 rounded text-[11px]">
                                          <span className={step.toolResult.ok ? "text-green-600" : "text-red-500"}>
                                            {step.toolResult.ok ? '✓' : '✗'}
                                          </span>
                                          {' '}{step.toolResult.summary}
                                        </div>
                                      )}
                                      {step.citations && step.citations.length > 0 && (
                                        <div className="mt-1 space-y-0.5">
                                          {step.citations.map(c => (
                                            <div key={c.id} className="flex items-center gap-1 text-[11px] text-purple-700">
                                              <BookOpen size={10} />
                                              <span className="truncate">{c.title}</span>
                                              <Tag color={CATEGORY_COLORS[c.category]} className="!text-[9px] !leading-tight !py-0 !px-1">
                                                {CATEGORY_LABELS[c.category]}
                                              </Tag>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )}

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
                          
                          {isSuccessFeedback && (
                            <motion.span
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              className="text-[11px] text-green-600 font-medium"
                            >
                              {isSuccessFeedback}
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
                  <div className="bg-white border border-slate-200 px-5 py-4 rounded-2xl rounded-tl-sm shadow-sm min-w-[280px] max-w-full">
                    <div className="flex items-center gap-2 text-xs text-slate-600">
                      <Cpu size={14} className="text-primary" />
                      <span>正在调用工具与知识库, 请稍候…</span>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="p-4 bg-surface border-t border-border">
              {/* 快捷问题 chips - 覆盖 8 种意图 */}
              <div className="flex flex-wrap gap-2 mb-3">
                {[
                  { icon: '📊', label: '整体健康度', query: '车间整体健康度怎么样' },
                  { icon: '🚨', label: '当前告警', query: '显示当前告警' },
                  { icon: '📋', label: '待办工单', query: '当前有哪些待办工单' },
                  { icon: '📦', label: '低库存备件', query: '低库存备件有哪些' },
                  { icon: '📖', label: '主轴轴承 SOP', query: '主轴轴承怎么更换' },
                  { icon: '🔮', label: '故障风险预测', query: '哪些设备有故障风险' },
                  { icon: '🤖', label: '帮 CNC-001 派工', query: '帮 CNC-001 派工' },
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
