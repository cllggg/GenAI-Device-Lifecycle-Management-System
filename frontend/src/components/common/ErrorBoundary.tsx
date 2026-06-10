/**
 * 全局 Error Boundary：捕获组件渲染错误并展示降级 UI，避免白屏。
 */
import React from 'react';
import { Result, Button } from 'antd';

interface State { hasError: boolean; error?: Error; }
interface Props { children: React.ReactNode; }

class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // 这里可以接入 Sentry / 日志服务
    console.error('[ErrorBoundary]', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: undefined });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex items-center justify-center h-full p-8">
          <Result
            status="error"
            title="页面出现异常"
            subTitle={this.state.error?.message || '请稍后重试，或刷新页面。'}
            extra={
              <Button type="primary" onClick={this.handleReset}>
                重试
              </Button>
            }
          />
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
