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
  Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import { Input } from 'antd';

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
      content: '你好！我是你的 GenAI 维保助手。我可以协助你进行故障诊断、查询维保规程以及备件库存。今天有什么可以帮你的吗？',
      timestamp: new Date(),
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [showFeedbackInput, setShowFeedbackInput] = useState<string | null>(null);
  const [feedbackText, setFeedbackText] = useState('');

  const [isSuccessFeedback, setIsSuccessFeedback] = useState<string | null>(null);

  const handleFeedback = (msgId: string, type: 'positive' | 'negative') => {
    setMessages(prev => prev.map(m => 
      m.id === msgId ? { ...m, feedback: type } : m
    ));
    if (type === 'negative') {
      setShowFeedbackInput(msgId);
    } else {
      setIsSuccessFeedback(msgId);
      setTimeout(() => setIsSuccessFeedback(null), 3000);
    }
  };

  const submitFeedback = (msgId: string) => {
    // Simulate API call to save feedback to feedback_log
    console.log(`Feedback for ${msgId}: ${feedbackText}`);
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
      "正在检索《伺服驱动器维护手册》...",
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
    }, 600);

    // Simulate AI processing and RAG retrieval
    setTimeout(() => {
      clearInterval(thinkingInterval);
      setIsThinking(false);
      const aiMsgId = (Date.now() + 1).toString();
      
      const aiMsg: Message = {
        id: aiMsgId,
        role: 'assistant',
        content: '', // Start empty for streaming effect
        timestamp: new Date(),
        isStreaming: true,
        citations: [
          { id: 'c1', title: 'Servo Drive Maintenance Manual', page: 'P45', text: 'Check UVW terminal connections.' },
          { id: 'c2', title: 'Historical Repair Log #1024', text: 'Motor shaft mechanical seizure.' }
        ]
      };
      
      setMessages(prev => [...prev, aiMsg]);

      // Simulate streaming
      const fullResponse = "Based on the alarm code 501, this usually indicates a servo overload or loose motor connection.\n\nRecommended steps:\n1. Power off and check if the UVW terminals are loose.\n2. Manually rotate the motor shaft to check for mechanical seizure.\n3. Measure phase-to-phase resistance with a multimeter.";
      let i = 0;
      const streamInterval = setInterval(() => {
        setMessages(prev => prev.map(m => {
          if (m.id === aiMsgId) {
            return { ...m, content: fullResponse.substring(0, i + 1) };
          }
          return m;
        }));
        i++;
        if (i >= fullResponse.length) {
          clearInterval(streamInterval);
          setMessages(prev => prev.map(m => {
            if (m.id === aiMsgId) return { ...m, isStreaming: false };
            return m;
          }));
        }
      }, 30); // 30ms per char
    }, 2000); // 2s thinking time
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
