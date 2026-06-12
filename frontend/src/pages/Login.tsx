/**
 * 登录页。
 * Demo 策略：用户名非空 + 密码至少 4 位即视为登录成功。
 * 接入真实 IAM 时，只需替换 useAuth (来自 '../hooks/useAuth') 的 login 实现。
 */
import React, { useState } from 'react';
import { Button, Form, Input, Typography, Card, message } from 'antd';
import { Lock, User, Sparkles, Cpu } from 'lucide-react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../hooks/useAuth';

const { Title, Text } = Typography;

const Login: React.FC = () => {
  const { user, login, loading: hookLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();

  if (user) {
    const from = (location.state as { from?: string } | null)?.from || '/dashboard';
    return <Navigate to={from} replace />;
  }

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);
      // 模拟网络延迟，体验更真实
      await new Promise(resolve => setTimeout(resolve, 600));
      const ok = await login({ username: values.username, password: values.password });
      setSubmitting(false);
      if (ok) {
        message.success('登录成功');
        const from = (location.state as { from?: string } | null)?.from || '/dashboard';
        navigate(from, { replace: true });
      } else {
        message.error('用户名或密码不正确（密码至少 4 位）');
      }
    } catch {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 p-6">
      {/* 背景装饰 */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative z-10 w-full max-w-md"
      >
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center p-3 bg-primary rounded-2xl text-white shadow-lg shadow-primary/30 mb-3">
            <Sparkles size={28} />
          </div>
          <Title level={2} className="!mb-1">GenAI ELM</Title>
          <Text type="secondary">设备全生命周期智能管理平台</Text>
        </div>

        <Card className="shadow-xl border-slate-200/60 backdrop-blur">
          <Form
            form={form}
            layout="vertical"
            onFinish={handleSubmit}
            initialValues={{ username: 'admin', password: 'demo1234' }}
          >
            <Form.Item
              name="username"
              label="用户名"
              rules={[{ required: true, message: '请输入用户名' }]}
            >
              <Input
                size="large"
                prefix={<User size={16} className="text-slate-400" />}
                placeholder="请输入用户名"
                autoComplete="username"
              />
            </Form.Item>

            <Form.Item
              name="password"
              label="密码"
              rules={[
                { required: true, message: '请输入密码' },
                { min: 4, message: '密码至少 4 位' },
              ]}
            >
              <Input.Password
                size="large"
                prefix={<Lock size={16} className="text-slate-400" />}
                placeholder="请输入密码（≥ 4 位）"
                autoComplete="current-password"
              />
            </Form.Item>

            <Button
              type="primary"
              htmlType="submit"
              size="large"
              block
              loading={submitting || hookLoading}
            >
              登 录
            </Button>

            <div className="mt-4 p-3 bg-blue-50 border border-blue-100 rounded-lg flex items-start gap-2">
              <Cpu size={14} className="text-blue-500 mt-0.5 flex-shrink-0" />
              <div className="text-xs text-blue-700">
                <div className="font-semibold mb-0.5">Demo 凭证（按角色登录）</div>
                <div>• <code className="bg-white px-1 rounded">admin</code> → 系统管理员</div>
                <div>• <code className="bg-white px-1 rounded">engineer1</code> → 运维工程师</div>
                <div>• <code className="bg-white px-1 rounded">op01</code> → 车间操作员</div>
                <div className="mt-1 text-slate-500">密码任意 ≥ 4 位即可</div>
              </div>
            </div>
          </Form>
        </Card>

        <div className="text-center mt-6 text-xs text-slate-400">
          © 2024 GenAI-ELM · 工业智能运维平台
        </div>
      </motion.div>
    </div>
  );
};

export default Login;
