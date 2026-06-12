import React, { Suspense, lazy, useEffect, useMemo } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { ConfigProvider, theme as antdTheme } from 'antd';
import MainLayout from './layouts/MainLayout';

// ===== P6-3 路由懒分割 =====
//  目标: 全部业务页按需加载,首屏只拉 Shell + 登录页
const Dashboard = lazy(() => import('./pages/Dashboard'));
const AssetMonitor = lazy(() => import('./pages/AssetMonitor'));
const DeviceDetail = lazy(() => import('./pages/DeviceDetail'));
const CycleTimeAnalysis = lazy(() => import('./pages/CycleTimeAnalysis'));
const OEEAnalysis = lazy(() => import('./pages/OEEAnalysis'));
const HealthOverview = lazy(() => import('./pages/HealthOverview'));
const SparePartsPrediction = lazy(() => import('./pages/SparePartsPrediction'));
const Reliability = lazy(() => import('./pages/Reliability'));
const OperatorInspection = lazy(() => import('./pages/OperatorInspection'));
const AIAdvisor = lazy(() => import('./pages/AIAdvisor'));
const MaintenanceSchedule = lazy(() => import('./pages/MaintenanceSchedule'));
const WorkOrders = lazy(() => import('./pages/WorkOrders'));
const KnowledgeBase = lazy(() => import('./pages/KnowledgeBase'));
const Settings = lazy(() => import('./pages/Settings'));
const HelpCenter = lazy(() => import('./pages/HelpCenter'));
const HierarchyManagement = lazy(() => import('./pages/HierarchyManagement'));
const RemoteAssistPage = lazy(() => import('./pages/RemoteAssist'));
const KnowledgeGraphPage = lazy(() => import('./pages/KnowledgeGraph'));
import Login from './pages/Login';
import RequireAuth from './components/common/RequireAuth';
import ErrorBoundary from './components/common/ErrorBoundary';
import PerfWatch from './components/PerfWatch';
import CopilotDebug from './components/CopilotDebug';
import ApiCacheDevtools from './hooks/ApiCacheDevtools';
import { AlertToastHost } from './components/AlertToastHost';
import { useSimulation } from './hooks/useSimulation';
import { RealtimeProvider } from './hooks/useRealtimeSync';
import { ShortcutPanel } from './components/ShortcutPanel';
import NotFound from './components/common/NotFound';
import {
  SkeletonDashboard,
  SkeletonWorkOrders,
  SkeletonInspection,
  SkeletonAIAdvisor,
  SkeletonKnowledgeBase,
  SkeletonDeviceDetail,
  SkeletonBlock,
} from './components/common/Skeleton';
import { StoreProvider } from './store';
import { useSettings } from './store/selectors';
import './index.css';

/**
 * 路由级 loading 占位 (P7-1: 不同页面给不同骨架, 避免"白色等待")
 *  - 通过 path 匹配到对应页面的专用骨架
 */
const RouteLoading: React.FC<{ path?: string }> = ({ path }) => {
  let body: React.ReactNode = <SkeletonBlock height={400} className="!rounded-xl m-6" />;
  if (path?.startsWith('/dashboard')) body = <SkeletonDashboard />;
  else if (path?.startsWith('/work-orders')) body = <SkeletonWorkOrders />;
  else if (path?.startsWith('/inspection')) body = <SkeletonInspection />;
  else if (path?.startsWith('/ai-advisor')) body = <SkeletonAIAdvisor />;
  else if (path?.startsWith('/knowledge-base')) body = <SkeletonKnowledgeBase />;
  else if (path?.startsWith('/knowledge-graph')) body = <SkeletonKnowledgeBase />;
  else if (path?.startsWith('/devices/')) body = <SkeletonDeviceDetail />;
  return (
    <div role="status" aria-live="polite" aria-label="页面加载中">
      {body}
    </div>
  );
};

const ThemeApplier: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const settings = useSettings();
  useEffect(() => {
    const t = settings.theme || 'light';
    document.documentElement.setAttribute('data-theme', t);
  }, [settings.theme]);
  return <>{children}</>;
};

/**
 * 路由 + 智能骨架: 用 useLocation 把当前路径传给骨架,
 * 让每个页面看到的是"接近真实布局"的占位
 */
const RoutesWithSkeleton: React.FC = () => {
  const location = useLocation();
  return (
    <Suspense fallback={<RouteLoading path={location.pathname} />}>
      <Routes>
        {/* 公开路由 */}
        <Route path="/login" element={<Login />} />

        {/* 鉴权路由：所有业务页都需登录 */}
        <Route
          path="/"
          element={
            <RequireAuth>
              <MainLayout />
            </RequireAuth>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="cycle-time" element={<CycleTimeAnalysis />} />
          <Route path="oee" element={<OEEAnalysis />} />
          <Route path="hierarchy" element={<HierarchyManagement />} />
          <Route path="asset-monitor" element={<AssetMonitor />} />
          <Route path="devices/:id" element={<DeviceDetail />} />
          <Route path="health-overview" element={<HealthOverview />} />
          <Route path="spare-parts" element={<SparePartsPrediction />} />
          <Route path="reliability" element={<Reliability />} />
          <Route path="inspection" element={<OperatorInspection />} />
          <Route path="ai-advisor" element={<AIAdvisor />} />
          <Route path="maintenance-schedule" element={<MaintenanceSchedule />} />
          <Route path="work-orders" element={<WorkOrders />} />
          <Route path="knowledge-base" element={<KnowledgeBase />} />
          <Route path="knowledge-graph" element={<KnowledgeGraphPage />} />
          <Route path="remote-assist" element={<RemoteAssistPage />} />
          <Route path="settings" element={<Settings />} />
          <Route path="help" element={<HelpCenter />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
};

/**
 * 路由切换时，把焦点移动到 <main id="main-content"> 并播报新的页面标题，
 * 方便使用屏幕阅读器/键盘的用户在路由变化时感知当前位置。
 */
const RouteAnnouncer: React.FC = () => {
  const location = useLocation();
  const [announceMsg, setAnnounceMsg] = React.useState('');

  useEffect(() => {
    // 等页面渲染完成，再触发焦点 + 屏幕阅读器播报
    const t = setTimeout(() => {
      const main = document.getElementById('main-content');
      if (main) {
        main.focus({ preventScroll: false });
      }
      // 简单取 <h1> / <h2> 文本作为页面标题
      const heading = document.querySelector('main h1, main h2');
      const title = heading?.textContent?.trim() || '页面';
      setAnnounceMsg(`已切换到 ${title}`);
    }, 80);
    return () => clearTimeout(t);
  }, [location.pathname]);

  return (
    <div
      role="status"
      aria-live="assertive"
      aria-atomic="true"
      className="sr-only"
    >
      {announceMsg}
    </div>
  );
};

/** P11-1: 实时仿真 hook 的承载组件 */
const SimulationRunner: React.FC = () => {
  useSimulation();
  return null;
};

const ThemedApp: React.FC = () => {
  const settings = useSettings();
  const isDark = settings.theme === 'dark';
  const config = useMemo(() => ({
    algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    token: {
      colorPrimary: '#2563EB',
      colorBgContainer: isDark ? '#1E293B' : '#FFFFFF',
      colorBgLayout: isDark ? '#0F172A' : '#F8FAFC',
      borderRadius: 6,
      fontFamily: "'Inter', 'PingFang SC', sans-serif",
    },
  }), [isDark]);
  return (
    <ConfigProvider theme={config}>
      <ThemeApplier>{null}</ThemeApplier>
      <ErrorBoundary>
        <BrowserRouter>
          <RouteAnnouncer />
          <SimulationRunner />
          <RealtimeProvider />
          <RoutesWithSkeleton />
          <AlertToastHost />
          <ShortcutPanel />
          {import.meta.env.DEV && <PerfWatch />}
          {import.meta.env.DEV && <CopilotDebug />}
          {import.meta.env.DEV && <ApiCacheDevtools />}
        </BrowserRouter>
      </ErrorBoundary>
    </ConfigProvider>
  );
};

const App: React.FC = () => {
  return (
    <StoreProvider>
      <ThemedApp />
    </StoreProvider>
  );
};

export default App;
