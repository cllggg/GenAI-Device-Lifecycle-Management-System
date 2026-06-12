import React, { useState, useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Settings,
  Menu,
  Bell,
  Search,
  User,
  HeartPulse,
  Sparkles,
  ChevronDown,
  LineChart,
  Timer,
  Factory,
  ShieldCheck,
  PackageSearch,
  BrainCircuit,
  Library,
  Layers,
  LogOut,
  Brain,
  CalendarDays,
  HelpCircle,
  Shield,
  Maximize2,
  Minimize2,
  RefreshCw,
  Monitor,
  BarChart3,
  ListChecks,
  Wrench,
  Sun,
  Moon,
  Hand,
  X,
  Video,
  Network,
} from 'lucide-react';
import { Avatar, Badge, Button, Input, Tooltip, Dropdown, Drawer, message, Tag } from 'antd';
import type { MenuProps } from 'antd';
import clsx from 'clsx';
import { motion } from 'framer-motion';
import ChatInterface from '../components/ChatInterface';
import DemoScript from '../components/DemoScript';
import KeyboardAudit from '../components/KeyboardAudit';
import { useStore, useSettings } from '../store/selectors';
import { useAuth } from '../hooks/useAuth';
import { ROLE_LABELS, ROLE_COLORS } from '../auth/permissions';
import { useResponsive } from '../hooks/useResponsive';
import { SidebarItem, type MenuItem } from './components/SidebarItem';
import { ShortcutHint } from './components/ShortcutHint';

const MainLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [openKeys, setOpenKeys] = useState<string[]>(['process', 'lcm', 'health', 'aiops']); // Default expand all
  const [isKiosk, setIsKiosk] = useState(false); // 车间大屏模式
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const settings = useSettings();
  const { updateSettings } = useStore();
  const { isMobile, isTablet, isTouch } = useResponsive();

  // 触控模式：自动根据设备类型和用户偏好启用
  const touchMode = settings.touchMode || isTouch;

  const toggleTheme = () => {
    updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' });
    message.success(settings.theme === 'dark' ? '已切换到亮色模式' : '已切换到深色模式', 1);
  };

  const toggleTouchMode = () => {
    updateSettings({ touchMode: !settings.touchMode });
    message.success(
      !settings.touchMode ? '🖐️ 已开启触控模式，按钮和菜单放大至 48px' : '已关闭触控模式',
      2
    );
  };

  // 应用触控模式 class：放大所有按钮/菜单 hit area 至 48px
  useEffect(() => {
    if (touchMode) {
      document.body.classList.add('touch-mode');
    } else {
      document.body.classList.remove('touch-mode');
    }
    return () => document.body.classList.remove('touch-mode');
  }, [touchMode]);

  // 移动端：路由变化后自动关闭侧边抽屉
  useEffect(() => {
    if (isMobile) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 路由切换时主动同步 UI, 避免级联
      setMobileDrawerOpen(false);
    }
  }, [location.pathname, isMobile]);

  // 平板：默认折叠侧边栏
  useEffect(() => {
    if (isTablet) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 断点切换时一次性同步折叠状态
      setCollapsed(true);
    }
  }, [isTablet]);

  // 车间大屏：每 60 秒自动刷新页面
  useEffect(() => {
    if (!isKiosk) return;
    const t = setInterval(() => {
      message.info('🔄 车间大屏自动刷新中…', 1);
      window.location.reload();
    }, 60000);
    return () => clearInterval(t);
  }, [isKiosk]);

  // 车间大屏：注入 body class，全局字体放大 1.2x
  useEffect(() => {
    if (isKiosk) {
      document.body.classList.add('kiosk-mode');
      document.documentElement.style.fontSize = '120%';
    } else {
      document.body.classList.remove('kiosk-mode');
      document.documentElement.style.fontSize = '';
    }
  }, [isKiosk]);

  // 车间大屏：Esc 键退出
  useEffect(() => {
    if (!isKiosk) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (document.exitFullscreen && document.fullscreenElement) {
          document.exitFullscreen().catch(() => { /* 忽略 */ });
        }
        setIsKiosk(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isKiosk]);

  const toggleKiosk = () => {
    if (!isKiosk) {
      // 进入大屏：请求浏览器全屏
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => { /* 忽略 */ });
      }
    } else {
      if (document.exitFullscreen && document.fullscreenElement) {
        document.exitFullscreen().catch(() => { /* 忽略 */ });
      }
    }
    setIsKiosk(!isKiosk);
  };

  const userMenuItems: MenuProps['items'] = [
    {
      key: 'profile-info',
      label: (
        <div className="px-1 py-2 min-w-[200px]">
          <div className="font-medium text-slate-800">{user?.name}</div>
          <div className="text-xs text-slate-500 mb-1">@{user?.username}</div>
          <Tag color={ROLE_COLORS[user?.role || 'viewer']}>
            {ROLE_LABELS[user?.role || 'viewer']}
          </Tag>
        </div>
      ),
      type: 'group',
    },
    { type: 'divider' },
    {
      key: 'profile',
      label: '个人资料',
      icon: <User size={16} />,
      onClick: () => navigate('/settings')
    },
    {
      key: 'settings',
      label: '系统设置',
      icon: <Settings size={16} />,
      onClick: () => navigate('/settings')
    },
    {
      key: 'security',
      label: '安全中心',
      icon: <Shield size={16} />,
      onClick: () => navigate('/settings')
    },
    {
      type: 'divider'
    },
    {
      key: 'help',
      label: '帮助与文档',
      icon: <HelpCircle size={16} />,
      onClick: () => navigate('/help')
    },
    {
      key: 'logout',
      label: '退出登录',
      icon: <LogOut size={16} />,
      danger: true,
      onClick: () => {
        logout();
        message.success('已安全退出登录');
        navigate('/login');
      }
    }
  ];

  const menuStructure: MenuItem[] = [
    {
      key: 'process',
      label: '生产过程洞察',
      icon: LineChart,
      children: [
        { key: 'dashboard', label: '实时监控看板', path: '/dashboard', icon: LayoutDashboard },
        { key: 'cycle-time', label: '生产节拍分析', path: '/cycle-time', icon: Timer },
        { key: 'oee', label: 'OEE 智能分析', path: '/oee', icon: Factory },
      ]
    },
    {
      key: 'lcm',
      label: '资产全生命周期',
      icon: Factory,
      children: [
        { key: 'hierarchy', label: '资产层级管理', path: '/hierarchy', icon: Layers },
        { key: 'assets', label: '资产运行监控', path: '/asset-monitor', icon: Monitor },
        { key: 'inspection', label: '操作员点检', path: '/inspection', icon: ListChecks },
        { key: 'workorders', label: '智能维保工单', path: '/work-orders', icon: Wrench },
      ]
    },
    {
      key: 'health',
      label: '设备健康管理',
      icon: HeartPulse,
      children: [
        { key: 'health-overview', label: '健康状态总览', path: '/health-overview', icon: ShieldCheck },
        { key: 'reliability', label: '可靠性看板 (MTBF/MTTR)', path: '/reliability', icon: BarChart3 },
      ]
    },
    {
      key: 'aiops',
      label: 'AI 预测性维护',
      icon: BrainCircuit,
      children: [
        { key: 'ai-advisor', label: 'AI 智能维保建议', path: '/ai-advisor', icon: Brain },
        { key: 'maintenance-schedule', label: '维护计划时间线', path: '/maintenance-schedule', icon: CalendarDays },
        { key: 'spare-parts', label: '备件需求预测', path: '/spare-parts', icon: PackageSearch },
        { key: 'knowledge', label: '智脑知识库', path: '/knowledge-base', icon: Library },
        { key: 'remote-assist', label: 'AR 远程协助', path: '/remote-assist', icon: Video },
        { key: 'knowledge-graph', label: '运维知识图谱', path: '/knowledge-graph', icon: Network },
      ]
    },
    { key: 'settings', label: '系统设置', path: '/settings', icon: Settings },
  ];

  const handleToggle = (key: string) => {
    setOpenKeys(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);
  };

  const getPageTitle = () => {
    for (const group of menuStructure) {
      if (group.path === location.pathname) return group.label;
      if (group.children) {
        const child = group.children.find(c => c.path === location.pathname);
        if (child) return child.label;
      }
    }
    if (location.pathname.startsWith('/devices/')) return '设备监控详情';
    return '仪表盘';
  };

  // 规范化路由到菜单 key，确保 /devices/:id 等动态路由也能高亮
  const activeKey = (() => {
    const path = location.pathname;
    if (path.startsWith('/devices/')) return '/asset-monitor';
    return path;
  })();

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Skip to main content (可达性: 键盘用户跳过导航) */}
      <a href="#main-content" className="skip-link">
        跳到主要内容
      </a>

      {/* Sidebar (desktop & tablet) */}
      {!isMobile && (
        <motion.aside
          initial={false}
          animate={{ width: collapsed ? 80 : 260 }}
          className="h-full bg-surface border-r border-border flex flex-col z-20 shadow-sm relative"
          aria-label="主导航"
        >
          <div className="h-16 flex items-center justify-center border-b border-border">
            <div className="flex items-center gap-2 font-bold text-xl text-primary">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-white" aria-hidden="true">
                G
              </div>
              {!collapsed && <span className="truncate">GenAI ELM</span>}
            </div>
          </div>

          <nav className="flex-1 py-4 overflow-y-auto custom-scrollbar" aria-label="主菜单">
            {menuStructure.map((item) => (
              <SidebarItem
                key={item.key}
                item={item}
                activeKey={activeKey}
                collapsed={collapsed}
                onNavigate={(path: string) => navigate(path)}
                openKeys={openKeys}
                onToggle={handleToggle}
              />
            ))}
          </nav>

          <div className="p-4 border-t border-border">
            <div
              className="flex items-center justify-center p-2 rounded-lg hover:bg-slate-100 cursor-pointer text-slate-500"
              onClick={() => setCollapsed(!collapsed)}
              role="button"
              tabIndex={0}
              aria-label={collapsed ? '展开侧边栏' : '收起侧边栏'}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setCollapsed(!collapsed);
                }
              }}
            >
              <Menu size={20} aria-hidden="true" />
            </div>
          </div>
        </motion.aside>
      )}

      {/* Mobile Drawer */}
      {isMobile && (
        <Drawer
          placement="left"
          open={mobileDrawerOpen}
          onClose={() => setMobileDrawerOpen(false)}
          closable={false}
          styles={{ body: { padding: 0 }, wrapper: { width: 280 } }}
          aria-label="移动端主导航"
          title={
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-lg text-primary">
                <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-white" aria-hidden="true">G</div>
                <span>GenAI ELM</span>
              </div>
              <Button type="text" icon={<X size={18} aria-hidden="true" />} aria-label="关闭菜单" onClick={() => setMobileDrawerOpen(false)} />
            </div>
          }
        >
          <nav className="py-2 overflow-y-auto custom-scrollbar h-full" aria-label="移动端主菜单">
            {menuStructure.map((item) => (
              <SidebarItem
                key={item.key}
                item={item}
                activeKey={activeKey}
                collapsed={false}
                onNavigate={(path: string) => navigate(path)}
                openKeys={openKeys}
                onToggle={handleToggle}
              />
            ))}
          </nav>
        </Drawer>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="h-16 px-4 md:px-6 glass flex items-center justify-between sticky top-0 z-10 border-b border-white/20" role="banner">
          <div className="flex items-center gap-2 md:gap-4 min-w-0">
            {isMobile && (
              <Button
                type="text"
                icon={<Menu size={20} aria-hidden="true" />}
                onClick={() => setMobileDrawerOpen(true)}
                className="flex-shrink-0"
                aria-label="打开菜单"
              />
            )}
            <h1 className="text-lg md:text-xl font-semibold text-slate-800 truncate">
              {getPageTitle()}
            </h1>
            {isMobile && (
              <Tag color="blue" className="flex-shrink-0">移动</Tag>
            )}
            {isTablet && (
              <Tag color="cyan" className="flex-shrink-0">平板</Tag>
            )}
          </div>

          <div className="flex items-center gap-2 md:gap-6">
            <div className="relative hidden md:block w-64">
              <Input
                prefix={<Search size={16} className="text-slate-400" aria-hidden="true" />}
                placeholder="搜索设备、工单..."
                aria-label="全局搜索"
                className="rounded-full bg-slate-100 border-transparent hover:bg-white focus:bg-white"
              />
            </div>

            <div className="flex items-center gap-1 md:gap-4">
              <ShortcutHint />
              <Tooltip title={touchMode ? '关闭触控模式' : '开启触控模式（按钮和菜单放大至 48px）'}>
                <Button
                  type={touchMode ? 'primary' : 'text'}
                  icon={<Hand size={18} aria-hidden="true" />}
                  onClick={toggleTouchMode}
                  aria-label={touchMode ? '关闭触控模式' : '开启触控模式'}
                  aria-pressed={touchMode}
                />
              </Tooltip>
              <Tooltip title={settings.theme === 'dark' ? '切换到亮色模式' : '切换到深色模式'}>
                <Button
                  type="text"
                  icon={settings.theme === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
                  onClick={toggleTheme}
                  aria-label={settings.theme === 'dark' ? '切换到亮色模式' : '切换到深色模式'}
                />
              </Tooltip>
              {!isMobile && (
                <Tooltip title={isKiosk ? '退出车间大屏 (Esc)' : '进入车间大屏（全屏 + 大字体 + 自动刷新）'}>
                  <Button
                    type={isKiosk ? 'primary' : 'text'}
                    icon={isKiosk ? <Minimize2 size={18} aria-hidden="true" /> : <Maximize2 size={18} aria-hidden="true" />}
                    onClick={toggleKiosk}
                    className={isKiosk ? 'animate-pulse' : ''}
                    aria-label={isKiosk ? '退出车间大屏' : '进入车间大屏'}
                    aria-pressed={isKiosk}
                  >
                    {isKiosk ? '退出大屏' : '车间大屏'}
                  </Button>
                </Tooltip>
              )}
              {isKiosk && (
                <span className="text-xs text-blue-600 flex items-center gap-1" aria-live="polite">
                  <RefreshCw size={12} className="animate-spin" aria-hidden="true" />
                  60秒自动刷新
                </span>
              )}
              <Tooltip title="通知中心">
                <Badge count={3} size="small" className="cursor-pointer">
                  <button
                    type="button"
                    className="bg-transparent border-0 p-0 cursor-pointer"
                    aria-label="通知中心，3 条未读"
                  >
                    <Bell size={20} className="text-slate-500 hover:text-slate-800" aria-hidden="true" />
                  </button>
                </Badge>
              </Tooltip>
              <DemoScript />

              <div className="h-8 w-px bg-slate-200 mx-2 hidden md:block" aria-hidden="true" />

              <Dropdown menu={{ items: userMenuItems }} placement="bottomRight" arrow>
                <div
                  className="flex items-center gap-2 md:gap-3 cursor-pointer p-1 hover:bg-slate-100 rounded-lg transition-colors"
                  role="button"
                  tabIndex={0}
                  aria-label="用户菜单"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      (e.currentTarget as HTMLDivElement).click();
                    }
                  }}
                >
                  <Avatar
                    style={{ background: 'linear-gradient(135deg,#6366f1,#a855f7)', verticalAlign: 'middle' }}
                    icon={<User size={16} aria-hidden="true" />}
                  >
                    {user?.name?.[0] ?? 'U'}
                  </Avatar>
                  <div className="hidden md:block">
                    <p className="text-sm font-medium text-slate-700 leading-tight">{user?.name ?? '访客'}</p>
                    <p className="text-[10px] text-slate-500">
                      {user?.role === 'admin' ? '系统管理员' : user?.role === 'engineer' ? '运维工程师' : '未登录'}
                    </p>
                  </div>
                  <ChevronDown size={14} className="text-slate-400 hidden md:block" aria-hidden="true" />
                </div>
              </Dropdown>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main
          id="main-content"
          tabIndex={-1}
          className={clsx(
            "flex-1 overflow-y-auto relative focus:outline-none",
            isMobile ? "p-3" : "p-6"
          )}
          aria-label={getPageTitle()}
        >
          <div className="max-w-[100rem] mx-auto h-full">
            <Outlet />
          </div>
        </main>
      </div>

      {/* GenAI Chat Trigger - Floating Action Button (锚点, 其他 dev 浮窗在它上方堆叠) */}
      <div className="fixed bottom-4 right-4 z-50">
        <Tooltip title="Ask GenAI Assistant" placement="left">
          <motion.button
            onClick={() => setIsChatOpen(true)}
            animate={{
              boxShadow: ["0 10px 15px -3px rgba(37, 99, 235, 0.3)", "0 20px 25px -5px rgba(37, 99, 235, 0.5)", "0 10px 15px -3px rgba(37, 99, 235, 0.3)"],
              scale: [1, 1.05, 1]
            }}
            transition={{
              duration: 3,
              repeat: Infinity,
              ease: "easeInOut"
            }}
            className={clsx(
              "bg-primary hover:bg-primary-dark text-white rounded-full shadow-lg flex items-center justify-center transition-all transform active:scale-95 group relative overflow-hidden",
              isMobile ? "w-12 h-12" : "w-14 h-14"
            )}
            aria-label="打开 AI 智脑助手"
          >
            <div className="absolute inset-0 bg-gradient-to-tr from-primary via-blue-500 to-purple-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300" aria-hidden="true" />
            <Sparkles size={isMobile ? 22 : 28} className="relative z-10" aria-hidden="true" />
            <span className="absolute top-0 right-0 -mt-1 -mr-1 flex h-3 w-3 z-20" aria-hidden="true">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-sky-500"></span>
            </span>
            <span className="sr-only">AI 智脑助手</span>
          </motion.button>
        </Tooltip>
      </div>

      <ChatInterface isOpen={isChatOpen} onClose={() => setIsChatOpen(false)} />

      {/* 键盘可达性审计面板 (P6-5 调试用, 仅 DEV 环境挂载) */}
      {import.meta.env.DEV && <KeyboardAudit />}
    </div>
  );
};

export default MainLayout;
