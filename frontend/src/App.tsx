import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import MainLayout from './layouts/MainLayout';
import Dashboard from './pages/Dashboard';
import AssetMonitor from './pages/AssetMonitor';
import DeviceDetail from './pages/DeviceDetail';
import CycleTimeAnalysis from './pages/CycleTimeAnalysis';
import HealthOverview from './pages/HealthOverview';
import SparePartsPrediction from './pages/SparePartsPrediction';
import Reliability from './pages/Reliability';
import OperatorInspection from './pages/OperatorInspection';
import AIAdvisor from './pages/AIAdvisor';
import MaintenanceSchedule from './pages/MaintenanceSchedule';
import WorkOrders from './pages/WorkOrders';
import KnowledgeBase from './pages/KnowledgeBase';
import Settings from './pages/Settings';
import HelpCenter from './pages/HelpCenter';
import HierarchyManagement from './pages/HierarchyManagement';
import Login from './pages/Login';
import RequireAuth from './components/common/RequireAuth';
import ErrorBoundary from './components/common/ErrorBoundary';
import NotFound from './components/common/NotFound';
import { StoreProvider } from './store';
import './index.css';

const App: React.FC = () => {
  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: '#2563EB',
          colorBgContainer: '#FFFFFF',
          borderRadius: 6,
          fontFamily: "'Inter', sans-serif",
        },
      }}
    >
      <StoreProvider>
        <ErrorBoundary>
          <BrowserRouter>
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
                <Route path="settings" element={<Settings />} />
                <Route path="help" element={<HelpCenter />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </ErrorBoundary>
      </StoreProvider>
    </ConfigProvider>
  );
};

export default App;
