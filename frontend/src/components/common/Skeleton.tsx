/**
 * 通用骨架屏组件库。
 * - SkeletonLine: 文本骨架（行）
 * - SkeletonBlock: 块状骨架（卡片/段落）
 * - SkeletonCard: 卡片骨架（带头像/标题/段落）
 * - SkeletonTable: 表格骨架（行 x 列）
 * - SkeletonStats: 统计卡片骨架（4 个一组）
 * - SkeletonDashboard: Dashboard 综合骨架 (KPI + 3D + 图表 + 列表)
 * - SkeletonWorkOrders: 工单列表骨架 (筛选条 + 表格)
 * - SkeletonInspection: 巡检骨架 (大卡 + 拍照/语音)
 * - SkeletonAIAdvisor: 智脑骨架 (聊天气泡)
 * - SkeletonKnowledgeBase: 知识库骨架 (卡片网格)
 * - SkeletonDeviceDetail: 设备详情骨架 (3D + 侧栏)
 * - SkeletonChart: 折线/柱状图骨架
 */
import React from 'react';

interface SkeletonProps {
  width?: number | string;
  height?: number | string;
  className?: string;
  rounded?: boolean;
}

const baseClass = 'bg-gradient-to-r from-slate-200 via-slate-100 to-slate-200 bg-[length:200%_100%] animate-[shimmer_1.6s_ease-in-out_infinite]';

export const SkeletonLine: React.FC<SkeletonProps> = ({ width = '100%', height = 12, className = '', rounded = true }) => (
  <div
    className={`${baseClass} ${rounded ? 'rounded' : ''} ${className}`}
    style={{ width, height }}
  />
);

export const SkeletonBlock: React.FC<SkeletonProps> = ({ width = '100%', height = 80, className = '', rounded = true }) => (
  <div
    className={`${baseClass} ${rounded ? 'rounded-lg' : ''} ${className}`}
    style={{ width, height }}
  />
);

export const SkeletonCard: React.FC = () => (
  <div className="bg-white rounded-lg p-4 shadow-sm border border-slate-100 space-y-3">
    <div className="flex items-center gap-3">
      <SkeletonBlock width={40} height={40} className="!rounded-full" />
      <div className="flex-1 space-y-2">
        <SkeletonLine width="60%" height={14} />
        <SkeletonLine width="40%" height={10} />
      </div>
    </div>
    <SkeletonLine width="100%" height={10} />
    <SkeletonLine width="80%" height={10} />
  </div>
);

export const SkeletonTable: React.FC<{ rows?: number; columns?: number }> = ({ rows = 5, columns = 4 }) => (
  <div className="bg-white rounded-lg border border-slate-100 p-4 space-y-2">
    {Array.from({ length: rows }).map((_, rIdx) => (
      <div key={rIdx} className="flex gap-4">
        {Array.from({ length: columns }).map((_, cIdx) => (
          <SkeletonLine
            key={cIdx}
            width={`${100 / columns - 2}%`}
            height={16}
          />
        ))}
      </div>
    ))}
  </div>
);

export const SkeletonStats: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
    {Array.from({ length: count }).map((_, idx) => (
      <div key={idx} className="bg-white rounded-lg p-4 shadow-sm border border-slate-100">
        <div className="flex items-center gap-3">
          <SkeletonBlock width={40} height={40} className="!rounded-lg" />
          <div className="flex-1 space-y-2">
            <SkeletonLine width="60%" height={10} />
            <SkeletonLine width="40%" height={18} />
          </div>
        </div>
      </div>
    ))}
  </div>
);

/** 折线/柱状图骨架 (ECharts 容器占位) */
export const SkeletonChart: React.FC<{ height?: number }> = ({ height = 240 }) => (
  <div className="bg-white rounded-lg border border-slate-100 p-4 space-y-3">
    <div className="flex justify-between">
      <SkeletonLine width="30%" height={14} />
      <SkeletonLine width="20%" height={14} />
    </div>
    <div className="flex items-end gap-2" style={{ height }}>
      {[40, 65, 30, 80, 50, 90, 45, 70, 55, 85, 60, 75].map((h, i) => (
        <div
          key={i}
          className={`${baseClass} flex-1 rounded-t`}
          style={{ height: `${h}%` }}
        />
      ))}
    </div>
  </div>
);

/** Dashboard 综合骨架 */
export const SkeletonDashboard: React.FC = () => (
  <div className="p-6 space-y-6" aria-label="Dashboard 加载中" role="status">
    <SkeletonStats count={4} />
    <SkeletonBlock height={480} className="!rounded-xl" />
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2">
        <SkeletonChart height={220} />
      </div>
      <SkeletonTable rows={5} columns={1} />
    </div>
  </div>
);

/** 工单列表骨架 */
export const SkeletonWorkOrders: React.FC = () => (
  <div className="p-6 space-y-4" aria-label="工单列表加载中" role="status">
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="bg-white rounded-lg p-3 border border-slate-100 space-y-2">
          <SkeletonLine width="50%" height={10} />
          <SkeletonLine width="80%" height={22} />
        </div>
      ))}
    </div>
    <div className="bg-white rounded-lg p-4 border border-slate-100 space-y-2">
      <div className="flex gap-2 mb-3">
        <SkeletonLine width={100} height={32} />
        <SkeletonLine width={100} height={32} />
        <SkeletonLine width={100} height={32} />
        <SkeletonLine width={80} height={32} />
      </div>
      <SkeletonTable rows={8} columns={6} />
    </div>
  </div>
);

/** 巡检骨架 (大卡 + 拍照语音按钮) */
export const SkeletonInspection: React.FC = () => (
  <div className="p-6 space-y-4" aria-label="巡检页面加载中" role="status">
    <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="bg-white rounded-lg p-3 border border-slate-100 space-y-2">
          <SkeletonLine width="60%" height={10} />
          <SkeletonLine width="40%" height={18} />
        </div>
      ))}
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="bg-white rounded-xl p-4 border border-slate-100 space-y-3">
          <div className="flex items-center gap-3">
            <SkeletonBlock width={48} height={48} className="!rounded-lg" />
            <div className="flex-1 space-y-2">
              <SkeletonLine width="70%" height={14} />
              <SkeletonLine width="40%" height={10} />
            </div>
          </div>
          <SkeletonLine width="100%" height={10} />
          <SkeletonLine width="80%" height={10} />
          <div className="flex gap-2 pt-2">
            <SkeletonLine width={80} height={32} />
            <SkeletonLine width={80} height={32} />
            <SkeletonLine width={80} height={32} />
          </div>
        </div>
      ))}
    </div>
  </div>
);

/** 智脑聊天骨架 */
export const SkeletonAIAdvisor: React.FC = () => (
  <div className="p-6 space-y-4" aria-label="智脑页面加载中" role="status">
    <div className="bg-white rounded-xl p-4 border border-slate-100 space-y-2">
      <SkeletonLine width="40%" height={14} />
      <SkeletonLine width="100%" height={12} />
      <SkeletonLine width="90%" height={12} />
    </div>
    {Array.from({ length: 3 }).map((_, i) => (
      <div key={i} className={`flex gap-3 ${i % 2 === 1 ? 'flex-row-reverse' : ''}`}>
        <SkeletonBlock width={36} height={36} className="!rounded-full flex-shrink-0" />
        <div className="flex-1 space-y-2 max-w-[70%]">
          <SkeletonLine width="100%" height={12} />
          <SkeletonLine width="80%" height={12} />
          <SkeletonLine width="60%" height={12} />
        </div>
      </div>
    ))}
  </div>
);

/** 知识库卡片网格骨架 */
export const SkeletonKnowledgeBase: React.FC = () => (
  <div className="p-6 space-y-4" aria-label="知识库加载中" role="status">
    <div className="flex gap-2">
      <SkeletonLine width={120} height={32} />
      <SkeletonLine width={120} height={32} />
      <SkeletonLine width={120} height={32} />
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="bg-white rounded-xl p-4 border border-slate-100 space-y-3">
          <SkeletonLine width="40%" height={12} />
          <SkeletonLine width="90%" height={18} />
          <SkeletonLine width="100%" height={10} />
          <SkeletonLine width="100%" height={10} />
          <SkeletonLine width="60%" height={10} />
          <div className="flex gap-2 pt-2">
            <SkeletonLine width={50} height={20} />
            <SkeletonLine width={50} height={20} />
            <SkeletonLine width={50} height={20} />
          </div>
        </div>
      ))}
    </div>
  </div>
);

/** 设备详情骨架 (顶部信息 + 3D + 侧栏) */
export const SkeletonDeviceDetail: React.FC = () => (
  <div className="p-6 space-y-4" aria-label="设备详情加载中" role="status">
    <div className="bg-white rounded-xl p-4 border border-slate-100 flex items-center gap-4">
      <SkeletonBlock width={64} height={64} className="!rounded-lg flex-shrink-0" />
      <div className="flex-1 space-y-2">
        <SkeletonLine width="40%" height={20} />
        <SkeletonLine width="60%" height={12} />
        <div className="flex gap-2">
          <SkeletonLine width={60} height={20} />
          <SkeletonLine width={60} height={20} />
          <SkeletonLine width={60} height={20} />
        </div>
      </div>
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="lg:col-span-2">
        <SkeletonBlock height={420} className="!rounded-xl" />
      </div>
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="bg-white rounded-lg p-3 border border-slate-100 space-y-2">
            <SkeletonLine width="50%" height={10} />
            <SkeletonLine width="80%" height={16} />
          </div>
        ))}
      </div>
    </div>
  </div>
);

/** 通用列表骨架 */
export const SkeletonList: React.FC<{ count?: number }> = ({ count = 6 }) => (
  <div className="space-y-2" role="status" aria-label="列表加载中">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="flex items-center gap-3 p-3 bg-white rounded-lg border border-slate-100">
        <SkeletonBlock width={36} height={36} className="!rounded-lg flex-shrink-0" />
        <div className="flex-1 space-y-2">
          <SkeletonLine width="60%" height={12} />
          <SkeletonLine width="40%" height={10} />
        </div>
      </div>
    ))}
  </div>
);

/** 带默认 `isLoading` 控制的容器 */
export const WithSkeleton: React.FC<{
  isLoading: boolean;
  skeleton: React.ReactNode;
  children: React.ReactNode;
  /** 模拟延迟效果：超过这个时间会显示"加载时间较长"提示 */
  showSlowHint?: number;
}> = ({ isLoading, skeleton, children, showSlowHint = 5000 }) => {
  const [showHint, setShowHint] = React.useState(false);

  React.useEffect(() => {
    if (!isLoading) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 故意: 关闭时复位提示
      setShowHint(false);
      return;
    }
    const t = setTimeout(() => setShowHint(true), showSlowHint);
    return () => clearTimeout(t);
  }, [isLoading, showSlowHint]);

  if (!isLoading) return <>{children}</>;
  return (
    <div>
      {skeleton}
      {showHint && (
        <div className="text-xs text-slate-400 text-center mt-3">
          数据加载时间较长，请耐心等待...
        </div>
      )}
    </div>
  );
};

export default SkeletonLine;
