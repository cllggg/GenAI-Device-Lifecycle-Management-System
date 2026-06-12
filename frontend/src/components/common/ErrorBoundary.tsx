/**
 * P7-2 全局 Error Boundary：捕获组件渲染错误并展示降级 UI。
 *  - 多次重试 (5 次上限)
 *  - 错误摘要 + 复制到剪贴板
 *  - 上报埋点 (localStorage 暂存, 真实环境可对接 Sentry)
 *  - 反馈按钮 (打开邮件/工单链接)
 */
import React from 'react';
import { Result, Button, Space, Alert, Typography, message } from 'antd';
import { RefreshCw, Copy, Mail, Bug, ChevronDown, ChevronUp } from 'lucide-react';

const { Text, Paragraph } = Typography;

interface State {
  hasError: boolean;
  error?: Error;
  errorInfo?: React.ErrorInfo;
  retryCount: number;
  showStack: boolean;
}
interface Props {
  children: React.ReactNode;
  /** 错误时显示的兜底页面标题, 默认"页面出现异常" */
  title?: string;
  /** 上报回调 (可注入 Sentry 等) */
  onError?: (error: Error, info: React.ErrorInfo) => void;
}

const MAX_RETRY = 5;
const REPORT_KEY = 'genai-elm:error-reports';

/** 把错误暂存到 localStorage, 等待下次上报 */
function saveReport(error: Error, info?: React.ErrorInfo) {
  try {
    const list = JSON.parse(localStorage.getItem(REPORT_KEY) || '[]');
    list.push({
      ts: Date.now(),
      message: error.message,
      stack: error.stack?.slice(0, 2000),
      componentStack: info?.componentStack?.slice(0, 1000),
      url: location.href,
      ua: navigator.userAgent,
    });
    // 只保留最近 20 条
    localStorage.setItem(REPORT_KEY, JSON.stringify(list.slice(-20)));
  } catch {
    // ignore
  }
}

class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, retryCount: 0, showStack: false };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    saveReport(error, info);
    this.props.onError?.(error, info);
     
    console.error('[ErrorBoundary]', error, info);
  }

  handleReset = () => {
    this.setState((s) => ({
      hasError: false,
      error: undefined,
      errorInfo: undefined,
      retryCount: s.retryCount + 1,
      showStack: false,
    }));
  };

  handleHardReload = () => {
    location.reload();
  };

  handleCopy = async () => {
    if (!this.state.error) return;
    const text = [
      `错误: ${this.state.error.message}`,
      '',
      'Stack:',
      this.state.error.stack || '(无)',
      '',
      'Component Stack:',
      this.state.errorInfo?.componentStack || '(无)',
      '',
      `URL: ${location.href}`,
      `Time: ${new Date().toISOString()}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      message.success('错误信息已复制到剪贴板');
    } catch {
      message.error('复制失败,请手动截图');
    }
  };

  handleFeedback = () => {
    const subject = encodeURIComponent(`[Bug] ${this.state.error?.message || '页面异常'}`);
    const body = encodeURIComponent(
      `请描述您当时在做什么操作:\n\n\n` +
      `--- 错误快照 ---\n` +
      `${this.state.error?.stack || this.state.error?.message}\n` +
      `URL: ${location.href}\n` +
      `时间: ${new Date().toLocaleString('zh-CN')}`
    );
    window.open(`mailto:support@genai-elm.local?subject=${subject}&body=${body}`);
  };

  render() {
    if (this.state.hasError) {
      const { error, errorInfo, retryCount, showStack } = this.state;
      const exhausted = retryCount >= MAX_RETRY;
      return (
        <div
          className="flex items-center justify-center h-full p-8"
          role="alert"
          aria-live="assertive"
        >
          <div className="max-w-2xl w-full space-y-4">
            <Result
              status="error"
              title={this.props.title || '页面出现异常'}
              subTitle={error?.message || '请稍后重试,或刷新页面。'}
              extra={
                <Space wrap>
                  <Button
                    type="primary"
                    icon={<RefreshCw size={14} />}
                    onClick={this.handleReset}
                    disabled={exhausted}
                  >
                    {exhausted ? '重试次数用尽' : `重试 (${retryCount}/${MAX_RETRY})`}
                  </Button>
                  <Button icon={<RefreshCw size={14} />} onClick={this.handleHardReload}>
                    刷新页面
                  </Button>
                  <Button icon={<Copy size={14} />} onClick={this.handleCopy}>
                    复制错误
                  </Button>
                  <Button icon={<Mail size={14} />} onClick={this.handleFeedback}>
                    反馈问题
                  </Button>
                </Space>
              }
            />

            {exhausted && (
              <Alert
                type="warning"
                showIcon
                message={`已重试 ${MAX_RETRY} 次仍失败`}
                description="可能是数据/网络/权限问题, 建议刷新页面或联系管理员。"
              />
            )}

            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
              <button
                type="button"
                onClick={() => this.setState((s) => ({ showStack: !s.showStack }))}
                className="w-full flex items-center justify-between p-3 hover:bg-slate-100 dark:hover:bg-slate-700/40 text-left"
                aria-expanded={showStack}
              >
                <span className="flex items-center gap-2 text-slate-700 dark:text-slate-200 font-medium text-sm">
                  <Bug size={14} />
                  错误详情
                </span>
                {showStack ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
              {showStack && (
                <div className="p-3 border-t border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                  <div>
                    <Text type="secondary">错误信息:</Text>
                    <Paragraph
                      copyable={{ text: error?.message || '' }}
                      className="!mb-0 !mt-1 font-mono text-red-500"
                    >
                      {error?.message}
                    </Paragraph>
                  </div>
                  <div>
                    <Text type="secondary">调用栈:</Text>
                    <pre className="mt-1 p-2 bg-slate-900 text-slate-100 rounded text-[10px] overflow-x-auto max-h-48">
                      {error?.stack || '(无)'}
                    </pre>
                  </div>
                  {errorInfo?.componentStack && (
                    <div>
                      <Text type="secondary">组件栈:</Text>
                      <pre className="mt-1 p-2 bg-slate-900 text-slate-100 rounded text-[10px] overflow-x-auto max-h-32">
                        {errorInfo.componentStack}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
