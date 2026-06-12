import React from 'react';
import RemoteAssist from '../components/RemoteAssist';

const RemoteAssistPage: React.FC = () => {
  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
          <span className="w-1.5 h-6 bg-gradient-to-b from-primary to-purple-500 rounded-full"></span>
          AR 远程协助
        </h1>
        <p className="text-slate-500 text-sm mt-1">
          现场 + 专家 双向视频 · AI 视觉识别故障部件 · 实时匹配知识库 · 远程标注 / 指导
        </p>
      </div>
      <RemoteAssist />
    </div>
  );
};

export default RemoteAssistPage;
