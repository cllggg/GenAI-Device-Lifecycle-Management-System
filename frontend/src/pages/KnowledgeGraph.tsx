import React from 'react';
import KnowledgeGraph from '../components/KnowledgeGraph';
import { useDevices, useAlerts, useWorkOrders, useDocuments, useParts } from '../store/selectors';
const KnowledgeGraphPage: React.FC = () => {
  const devices = useDevices();
  const alerts = useAlerts();
  const workOrders = useWorkOrders();
  const documents = useDocuments();
  const parts = useParts();

  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
          <span className="w-1.5 h-6 bg-gradient-to-b from-primary to-purple-500 rounded-full"></span>
          运维知识图谱
        </h1>
        <p className="text-slate-500 text-sm mt-1">
          设备 / 告警 / 工单 / 知识库 / 备件 跨实体关联 · 力导向布局 · 邻居高亮
        </p>
      </div>
      <KnowledgeGraph
        devices={devices ?? []}
        alerts={alerts ?? []}
        workOrders={workOrders ?? []}
        documents={documents ?? []}
        parts={parts ?? []}
      />
    </div>
  );
};

export default KnowledgeGraphPage;
