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
import WorkOrders from './pages/WorkOrders';
import KnowledgeBase from './pages/KnowledgeBase';
import Settings from './pages/Settings';
import HelpCenter from './pages/HelpCenter';
import HierarchyManagement from './pages/HierarchyManagement';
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
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<MainLayout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="cycle-time" element={<CycleTimeAnalysis />} />
            <Route path="hierarchy" element={<HierarchyManagement />} />
            <Route path="asset-monitor" element={<AssetMonitor />} />
            <Route path="devices/:id" element={<DeviceDetail />} />
            <Route path="health-overview" element={<HealthOverview />} />
            <Route path="spare-parts" element={<SparePartsPrediction />} />
            <Route path="work-orders" element={<WorkOrders />} />
            <Route path="knowledge-base" element={<KnowledgeBase />} />
            <Route path="settings" element={<Settings />} />
            <Route path="help" element={<HelpCenter />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  );
};

export default App;
