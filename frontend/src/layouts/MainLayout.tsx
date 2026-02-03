import React, { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Settings, 
  Menu, 
  Bell, 
  Search,
  User,
  Activity,
  HeartPulse,
  Sparkles,
  ChevronDown,
  ChevronRight,
  LineChart,
  Timer,
  Factory,
  ClipboardCheck,
  ShieldCheck,
  PackageSearch, 
  BrainCircuit, 
  Library,
  Layers,
  LogOut,
  HelpCircle,
  Shield
} from 'lucide-react';
import { Avatar, Badge, Input, Tooltip, Dropdown, message } from 'antd';
import type { MenuProps } from 'antd';
import clsx from 'clsx';
import { motion, AnimatePresence } from 'framer-motion';
import ChatInterface from '../components/ChatInterface';

interface MenuItem {
  key: string;
  label: string;
  icon?: any;
  path?: string;
  children?: MenuItem[];
}

const SidebarItem = ({ item, activeKey, collapsed, onNavigate, level = 0, openKeys, onToggle }: any) => {
  const hasChildren = item.children && item.children.length > 0;
  const isOpen = openKeys.includes(item.key);
  const isActive = activeKey === item.path || (hasChildren && item.children.some((c: any) => c.path === activeKey));

  return (
    <>
      <div
        onClick={() => hasChildren ? onToggle(item.key) : onNavigate(item.path)}
        className={clsx(
          "flex items-center gap-3 px-4 py-3 cursor-pointer transition-all duration-200 rounded-lg mx-2 mb-1",
          isActive && !hasChildren ? "bg-primary/10 text-primary font-medium" : "text-slate-500 hover:bg-slate-100 hover:text-slate-900",
          level > 0 && "pl-10"
        )}
      >
        {item.icon && <item.icon size={20} />}
        {!collapsed && (
          <>
            <span className="flex-1 text-sm whitespace-nowrap">{item.label}</span>
            {hasChildren && (
              isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />
            )}
          </>
        )}
        {collapsed && isActive && !hasChildren && (
          <div className="absolute right-2 w-1.5 h-1.5 rounded-full bg-primary" />
        )}
      </div>
      
      {/* Submenu */}
      <AnimatePresence>
        {!collapsed && hasChildren && isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            {item.children.map((child: any) => (
              <SidebarItem 
                key={child.key} 
                item={child} 
                activeKey={activeKey} 
                collapsed={collapsed} 
                onNavigate={onNavigate}
                level={level + 1}
                openKeys={openKeys}
                onToggle={onToggle}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

const MainLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [openKeys, setOpenKeys] = useState<string[]>(['process', 'lcm', 'health', 'aiops']); // Default expand all
  const location = useLocation();
  const navigate = useNavigate();

  const userMenuItems: MenuProps['items'] = [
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
      onClick: () => message.success('已安全退出登录')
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
      ]
    },
    {
      key: 'lcm',
      label: '资产全生命周期',
      icon: Factory,
      children: [
        { key: 'hierarchy', label: '资产层级管理', path: '/hierarchy', icon: Layers },
        { key: 'assets', label: '资产运行监控', path: '/asset-monitor', icon: Activity },
        { key: 'workorders', label: '智能维保工单', path: '/work-orders', icon: ClipboardCheck },
      ]
    },
    {
      key: 'health',
      label: '设备健康管理',
      icon: HeartPulse,
      children: [
        { key: 'health-overview', label: '健康状态总览', path: '/health-overview', icon: ShieldCheck },
      ]
    },
    {
      key: 'aiops',
      label: 'AI 预测性维护',
      icon: BrainCircuit,
      children: [
        { key: 'spare-parts', label: '备件需求预测', path: '/spare-parts', icon: PackageSearch },
        { key: 'knowledge', label: '智脑知识库', path: '/knowledge-base', icon: Library },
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

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Sidebar */}
      <motion.aside 
        initial={false}
        animate={{ width: collapsed ? 80 : 260 }}
        className="h-full bg-surface border-r border-border flex flex-col z-20 shadow-sm relative"
      >
        <div className="h-16 flex items-center justify-center border-b border-border">
          <div className="flex items-center gap-2 font-bold text-xl text-primary">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-white">
              G
            </div>
            {!collapsed && <span className="truncate">GenAI ELM</span>}
          </div>
        </div>

        <div className="flex-1 py-4 overflow-y-auto custom-scrollbar">
          {menuStructure.map((item) => (
            <SidebarItem
              key={item.key}
              item={item}
              activeKey={location.pathname}
              collapsed={collapsed}
              onNavigate={(path: string) => navigate(path)}
              openKeys={openKeys}
              onToggle={handleToggle}
            />
          ))}
        </div>

        <div className="p-4 border-t border-border">
          <div 
            className="flex items-center justify-center p-2 rounded-lg hover:bg-slate-100 cursor-pointer text-slate-500"
            onClick={() => setCollapsed(!collapsed)}
          >
            <Menu size={20} />
          </div>
        </div>
      </motion.aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="h-16 px-6 glass flex items-center justify-between sticky top-0 z-10 border-b border-white/20">
          <div className="flex items-center gap-4">
            <h2 className="text-xl font-semibold text-slate-800">
              {getPageTitle()}
            </h2>
          </div>

          <div className="flex items-center gap-6">
            <div className="relative hidden md:block w-64">
              <Input 
                prefix={<Search size={16} className="text-slate-400" />} 
                placeholder="搜索设备、工单..." 
                className="rounded-full bg-slate-100 border-transparent hover:bg-white focus:bg-white"
              />
            </div>
            
            <div className="flex items-center gap-4">
              <Tooltip title="通知中心">
                <Badge count={3} size="small" className="cursor-pointer">
                  <Bell size={20} className="text-slate-500 hover:text-slate-800" />
                </Badge>
              </Tooltip>
              
              <div className="h-8 w-px bg-slate-200 mx-2" />
              
              <Dropdown menu={{ items: userMenuItems }} placement="bottomRight" arrow>
                <div className="flex items-center gap-3 cursor-pointer p-1 hover:bg-slate-100 rounded-lg transition-colors">
                  <Avatar src="https://i.pravatar.cc/150?u=a042581f4e29026704d" icon={<User />} />
                  <div className="hidden md:block">
                    <p className="text-sm font-medium text-slate-700 leading-tight">系统管理员</p>
                    <p className="text-[10px] text-slate-500">高级运维专家</p>
                  </div>
                  <ChevronDown size={14} className="text-slate-400" />
                </div>
              </Dropdown>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-6 relative">
          <div className="max-w-[100rem] mx-auto h-full">
            <Outlet />
          </div>
        </main>
      </div>

      {/* GenAI Chat Trigger - Floating Action Button */}
      <div className="fixed bottom-8 right-8 z-50">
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
            className="w-14 h-14 bg-primary hover:bg-primary-dark text-white rounded-full shadow-lg flex items-center justify-center transition-all transform active:scale-95 group relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-tr from-primary via-blue-500 to-purple-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            <Sparkles size={28} className="relative z-10" />
            <span className="absolute top-0 right-0 -mt-1 -mr-1 flex h-3 w-3 z-20">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-sky-500"></span>
            </span>
          </motion.button>
        </Tooltip>
      </div>

      <ChatInterface isOpen={isChatOpen} onClose={() => setIsChatOpen(false)} />
    </div>
  );
};

export default MainLayout;
