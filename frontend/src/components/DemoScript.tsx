/**
 * 端到端 Demo 剧本 (P5-1)
 *  - 一组有序的演示步骤：跳路由 + 高亮元素 + 播放旁白
 *  - 支持自动播放 / 单步 / 退出
 *  - 全局浮层，顶栏按钮触发
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Card, Tag, Space, Tooltip, Progress } from 'antd';
import { Play, Pause, SkipForward, SkipBack, X, Presentation, MapPin, MessageCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store/selectors';
export interface DemoStep {
  id: string;
  title: string;
  route: string;
  highlight?: string;   // CSS 选择器，剧本中用 box-shadow 标出
  /** 旁白，可以是 Markdown 文本 */
  narration: string;
  /** 演示中会触发的副作用（可选） */
  effect?: 'createAlert' | 'createWorkOrder' | 'createKB' | 'openChat' | 'generateReport';
  duration: number;     // 毫秒
}

const DEFAULT_STEPS: DemoStep[] = [
  {
    id: 'intro',
    title: '开场：实时监控看板',
    route: '/dashboard',
    narration: '### 欢迎来到 GenAI-ELM 智脑运维中心\n\n这里实时汇聚了**车间级 OEE、设备健康分、活跃告警**，是一切决策的起点。\n\n- 📊 OEE ≥ 85% 为行业标杆\n- 🚨 红色告警代表停机风险\n- 🤖 右下角 AI 智脑随时可问',
    duration: 9000,
  },
  {
    id: 'anomaly',
    title: '1. 异常感知：振动 + 温度突升',
    route: '/asset-monitor',
    highlight: '.ant-statistic',
    narration: '### 🔴 仿真注入：设备出现异常\n\n我们看到 **CNC-A03 主轴振动 4.2mm/s** 超阈值、温度 **78°C** 攀升。\n\n传统做法靠老师傅巡检，现在系统 **每 5 秒** 主动监测。',
    effect: 'createAlert',
    duration: 9000,
  },
  {
    id: 'ai-copilot',
    title: '2. AI 智脑自动派单',
    route: '/work-orders',
    narration: '### 🤖 AI 自动生成工单\n\n点击左下角 AI 智脑，问"**CNC-A03 振动异常怎么办？**"\n\n- ✅ 识别告警 → 召回知识库\n- ✅ 自动创建工单 `WO-20260610-DEMO`\n- ✅ 推荐备件 + 工艺参数',
    effect: 'createWorkOrder',
    duration: 9000,
  },
  {
    id: 'kb-match',
    title: '3. 知识库推理 + 历史案例',
    route: '/knowledge-base',
    narration: '### 📚 知识库 + RAG 推理\n\n向量召回 Top 5 知识片段：\n\n- 《CNC 主轴振动异常处理 SOP》\n- 《SKF 6205 轴承更换案例》\n- 《设备健康分骤降应急指南》\n\nRAG 让 AI **有据可查**。',
    effect: 'createKB',
    duration: 8000,
  },
  {
    id: 'spare-part',
    title: '4. 备件需求 + 采购全链路',
    route: '/spare-parts',
    narration: '### 🔧 备件预测 + 采购跟踪\n\nAI 根据设备型号/MTBF/在保期预测备件需求，自动生成 **采购单**。\n\n看板里能看到从 *草稿 → 审批 → ERP → 供应商 → 到货* 全流程。',
    duration: 8000,
  },
  {
    id: 'health-report',
    title: '5. AI 健康报告 + 数据溯源',
    route: '/health-overview',
    narration: '### 📋 一键健康报告 + 数据溯源\n\n点击设备 → "AI 健康报告"，流式输出报告，**每一个数字都可点击溯源**到底层时序。\n\n- 📈 24h 健康趋势\n- 🔍 异常根因归因\n- 💡 维护建议',
    effect: 'generateReport',
    duration: 9000,
  },
  {
    id: 'oee',
    title: '6. OEE 智能分析',
    route: '/oee',
    narration: '### 📈 OEE 智能归因\n\n- **可用率** × **性能** × **质量** = OEE\n- 6 大损失自动归因\n- AI 给出"提升 1 个百分点"的具体动作',
    duration: 8000,
  },
  {
    id: 'remote-assist',
    title: '7. AR 远程协助',
    route: '/remote-assist',
    narration: '### 📱 AR 远程协助\n\n现场拍照 → AI 视觉识别故障部件 → 知识库自动匹配 → 专家实时指导。\n\n- 视频/语音双通道\n- 标注 / 截图 / 文件\n- 自动生成巡检工单',
    duration: 7000,
  },
  {
    id: 'graph',
    title: '8. 知识图谱全景',
    route: '/knowledge-graph',
    narration: '### 🕸 运维知识图谱\n\n设备、告警、工单、知识库、备件 **跨实体关联**。\n\n- 邻居高亮\n- 力学布局\n- 选中即看到全链路',
    duration: 7000,
  },
  {
    id: 'end',
    title: '演示结束',
    route: '/dashboard',
    narration: '### ✨ GenAI-ELM 让运维从被动 → 主动 → 智能\n\n**核心价值**：\n- 1 个 AI 智脑贯穿全流程\n- 0 笔纸质记录\n- 50% 异常处置时间\n- 200% 知识沉淀\n\n感谢观看 🙏',
    duration: 6000,
  },
];

const DemoScript: React.FC = () => {
  const navigate = useNavigate();
  const { state, pushAlert, addWorkOrder, addDocument } = useStore();
  const [open, setOpen] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const highlightRef = useRef<HTMLDivElement | null>(null);

  const step = DEFAULT_STEPS[stepIdx];

  const next = useCallback(() => {
    if (stepIdx < DEFAULT_STEPS.length - 1) {
      setStepIdx(i => i + 1);
      setProgress(0);
    } else {
      setPlaying(false);
    }
  }, [stepIdx]);
  const prev = useCallback(() => {
    if (stepIdx > 0) { setStepIdx(i => i - 1); setProgress(0); }
  }, [stepIdx]);
  const start = () => {
    setOpen(true);
    setStepIdx(0);
    setPlaying(true);
  };
  const close = () => {
    setOpen(false);
    setPlaying(false);
  };

  // 路由跳转 + 高亮
  useEffect(() => {
    if (!open || !step) return;
    navigate(step.route);
    if (step.highlight) {
      const el = document.querySelector(step.highlight) as HTMLElement | null;
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
    // 副作用
    if (step.effect === 'createAlert' && state.alerts.length < 6) {
      pushAlert({
        key: `DEMO-A-${Date.now()}`,
        time: new Date().toLocaleString('zh-CN'),
        device: 'CNC-A03',
        level: 'critical',
        message: '主轴振动 4.2 mm/s 超阈值、温度 78℃ 异常',
        workOrderKey: undefined,
      });
    } else if (step.effect === 'createWorkOrder') {
      const exists = state.workOrders.find(w => w.id.includes('DEMO'));
      if (!exists) {
        addWorkOrder({
          device: 'CNC-A03',
          type: 'repair',
          priority: 'high',
          status: 'assigned',
          title: '【AI 自动派单】CNC-A03 主轴异常处置',
          description: 'Demo 演示: AI 自动派单示例',
          assignee: '张工',
          progress: 30,
        });
      }
    } else if (step.effect === 'createKB') {
      if (state.documents.length < 4) {
        addDocument({
          key: `KB-DEMO-${Date.now()}`,
          name: '【演示】CNC 主轴振动异常处理 SOP',
          type: 'sop',
          size: '128 KB',
          uploadTime: new Date().toLocaleString('zh-CN'),
          status: 'indexed',
          progress: 100,
          vectors: 64,
          updatedAt: new Date().toLocaleString('zh-CN'),
          author: 'AI 智脑',
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 仅在 open 切换 + 步骤引用变更时执行
  }, [step, open]);

  // 倒计时
  useEffect(() => {
    if (!open || !playing || !step) return;
    startRef.current = Date.now();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 故意: 步骤切换时重置进度, 跟随步骤
    setProgress(0);
    timerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - startRef.current;
      const p = Math.min(100, (elapsed / step.duration) * 100);
      setProgress(p);
      if (p >= 100) {
        next();
      }
    }, 100);
    return () => { if (timerRef.current) window.clearInterval(timerRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 倒计时回调通过 next() 推进, step 变化时由外层 effect 重启
  }, [open, playing, stepIdx, next]);

  // 全屏高亮注入
  useEffect(() => {
    if (!open) {
      if (highlightRef.current) document.body.removeChild(highlightRef.current);
      highlightRef.current = null;
      return;
    }
    if (step?.highlight) {
      const el = document.querySelector(step.highlight) as HTMLElement | null;
      if (el) {
        const r = el.getBoundingClientRect();
        const box = document.createElement('div');
        box.style.cssText = `position:fixed;left:${r.left - 8}px;top:${r.top - 8}px;width:${r.width + 16}px;height:${r.height + 16}px;border:3px solid #f59e0b;border-radius:12px;box-shadow:0 0 0 9999px rgba(15,23,42,0.45);z-index:9998;pointer-events:none;animation:pulse 1.5s ease-in-out infinite;`;
        document.body.appendChild(box);
        highlightRef.current = box;
      }
    } else {
      // 整页高亮遮罩
      const box = document.createElement('div');
      box.style.cssText = `position:fixed;inset:0;background:rgba(15,23,42,0.25);z-index:9998;pointer-events:none;`;
      document.body.appendChild(box);
      highlightRef.current = box;
    }
    return () => {
      if (highlightRef.current) {
        document.body.removeChild(highlightRef.current);
        highlightRef.current = null;
      }
    };
  }, [open, stepIdx, step]);

  // ESC 退出
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
      else if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
      else if (e.key === ' ') { e.preventDefault(); setPlaying(p => !p); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, next, prev]);

  // (next/prev/start/close 已上移至顶部, 避免 useEffect 内部 TDZ 报错)

  if (!open) {
    return (
      <Tooltip title="一键演示：覆盖告警→工单→知识库→备件→健康报告 9 步">
        <Button
          type="primary"
          ghost
          icon={<Presentation size={14} />}
          onClick={start}
          size="small"
        >
          一键演示
        </Button>
      </Tooltip>
    );
  }

  return (
    <>
      <style>{`@keyframes pulse { 0%,100%{box-shadow:0 0 0 0 rgba(245,158,11,0.6),0 0 0 9999px rgba(15,23,42,0.45);} 50%{box-shadow:0 0 0 12px rgba(245,158,11,0.1),0 0 0 9999px rgba(15,23,42,0.45);} }`}</style>
      <div
        style={{ position: 'fixed', right: 24, bottom: 24, width: 420, zIndex: 9999 }}
        className="shadow-2xl"
      >
        <Card
          size="small"
          className="!rounded-2xl"
          styles={{ body: { padding: 12 } }}
          title={
            <div className="flex items-center justify-between">
              <Space size={4}>
                <Presentation size={14} className="text-primary" />
                <span className="font-bold text-slate-800">演示剧本</span>
                <Tag color="orange" className="!m-0">{stepIdx + 1}/{DEFAULT_STEPS.length}</Tag>
              </Space>
              <Space size={2}>
                <Tooltip title="退出 (Esc)"><Button size="small" type="text" icon={<X size={14}/>} onClick={close} /></Tooltip>
              </Space>
            </div>
          }
        >
          {/* 步骤导航条 */}
          <div className="flex items-center gap-1 mb-2 overflow-x-auto">
            {DEFAULT_STEPS.map((s, i) => (
              <div
                key={s.id}
                className={`h-1 flex-1 rounded-full transition-all ${i < stepIdx ? 'bg-primary' : i === stepIdx ? 'bg-orange-400' : 'bg-slate-200'}`}
                style={{ minWidth: 8 }}
                onClick={() => { setStepIdx(i); setProgress(0); }}
              />
            ))}
          </div>

          <div className="mb-2">
            <div className="text-xs text-slate-500 flex items-center gap-2">
              <MapPin size={11} /> {step.route}
              <span className="text-slate-300">|</span>
              <span>{step.title}</span>
            </div>
            <Progress percent={Math.round(progress)} size="small" showInfo={false} strokeColor="#f59e0b" />
          </div>

          <div
            className="text-xs text-slate-700 leading-relaxed p-2 bg-slate-50 rounded-lg max-h-48 overflow-y-auto prose prose-sm"
            dangerouslySetInnerHTML={{ __html: renderMarkdown(step.narration) }}
          />

          <div className="flex items-center justify-between mt-2">
            <Space size={4}>
              <Button size="small" icon={<SkipBack size={12}/>} onClick={prev} disabled={stepIdx === 0}>上一步</Button>
              <Button size="small" type="primary" icon={playing ? <Pause size={12}/> : <Play size={12}/>} onClick={() => setPlaying(p => !p)}>
                {playing ? '暂停' : '播放'}
              </Button>
              <Button size="small" icon={<SkipForward size={12}/>} onClick={next} disabled={stepIdx === DEFAULT_STEPS.length - 1}>下一步</Button>
            </Space>
            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <MessageCircle size={10}/> AI 智脑联动中
            </div>
          </div>
        </Card>
      </div>
    </>
  );
};

/** 极简 Markdown 渲染 (h3 / 列表 / 粗体) */
function renderMarkdown(md: string): string {
  return md
    .replace(/^### (.*)$/gm, '<h3 class="text-sm font-bold text-slate-800 mb-1">$1</h3>')
    .replace(/^## (.*)$/gm, '<h2 class="text-base font-bold text-slate-800 mb-1">$1</h2>')
    .replace(/^- (.*)$/gm, '<li class="ml-4 list-disc text-slate-600">$1</li>')
    .replace(/\*\*(.*?)\*\*/g, '<b class="text-primary">$1</b>')
    .replace(/`([^`]+)`/g, '<code class="px-1 bg-slate-200 rounded text-[11px]">$1</code>')
    .replace(/\n\n/g, '<br/>')
    .replace(/\n/g, '<br/>');
}

export default DemoScript;
