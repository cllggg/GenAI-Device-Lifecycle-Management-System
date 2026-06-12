/**
 * AR 远程协助组件 (P4-4)
 *  - 模拟现场拍照 / 上传图片 → AI 视觉识别 (mock)
 *  - 识别结果自动匹配知识库 → 跳转 / 高亮关联条目
 *  - 实时语音/视频双向通道 (mock 按钮)
 *  - 现场标注 (在图像上画框/打点)
 */
import React, { useRef, useState, useEffect } from 'react';
import { Button, Card, Tag, Tooltip, Empty, Spin, message, Input, Avatar, Divider } from 'antd';
import {
  Camera, Upload, Video, VideoOff, Mic, MicOff, Phone,
  Crosshair, Sparkles, BookOpen, Scan, Send, MapPin,
} from 'lucide-react';
import { recallKnowledge } from '../copilot/engine';
import type { KnowledgeChunk } from '../copilot/knowledge';
import { useNavigate } from 'react-router-dom';

interface DetectedPart {
  label: string;
  confidence: number;
  bbox: { x: number; y: number; w: number; h: number };
  /** 关联的部件名 (主轴/刀库/...) */
  partName?: string;
  /** 关联的故障关键字 */
  faultKey?: string;
}

const MOCK_DETECTIONS: DetectedPart[] = [
  { label: '主轴轴承', confidence: 0.94, bbox: { x: 38, y: 22, w: 24, h: 18 }, partName: '主轴', faultKey: '振动' },
  { label: '刀具 (车削)', confidence: 0.88, bbox: { x: 60, y: 38, w: 8, h: 14 }, partName: '刀库', faultKey: '磨损' },
  { label: '防护门', confidence: 0.72, bbox: { x: 10, y: 30, w: 30, h: 36 } },
];

const RemoteAssist: React.FC = () => {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [streamOn, setStreamOn] = useState(false);
  const [audioOn, setAudioOn] = useState(false);
  const [captured, setCaptured] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [detections, setDetections] = useState<DetectedPart[]>([]);
  const [kbMatches, setKbMatches] = useState<KnowledgeChunk[]>([]);
  const [sessionMessages, setSessionMessages] = useState<{ from: 'expert' | 'operator'; text: string; time: string }[]>([
    { from: 'expert', text: '👋 远程协助已建立,请拍下故障部件特写。', time: '14:30' },
    { from: 'operator', text: '收到,我马上拍照。', time: '14:31' },
  ]);
  const [chatInput, setChatInput] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  // 启动/关闭摄像头
  useEffect(() => {
    let stream: MediaStream | null = null;
    if (streamOn) {
      navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'environment' }, audio: audioOn })
        .then(s => {
          stream = s;
          if (videoRef.current) {
            videoRef.current.srcObject = s;
            videoRef.current.play().catch(() => undefined);
          }
        })
        .catch(() => {
          // 没摄像头时 fallback
          message.warning('未检测到摄像头,使用模拟画面');
        });
    } else {
      if (videoRef.current) videoRef.current.srcObject = null;
    }
    return () => {
      stream?.getTracks().forEach(t => t.stop());
    };
  }, [streamOn, audioOn]);

  const handleCapture = () => {
    if (videoRef.current && canvasRef.current) {
      const v = videoRef.current;
      const c = canvasRef.current;
      c.width = v.videoWidth || 640;
      c.height = v.videoHeight || 360;
      const ctx = c.getContext('2d');
      if (ctx && v.videoWidth > 0) {
        ctx.drawImage(v, 0, 0, c.width, c.height);
        setCaptured(c.toDataURL('image/jpeg'));
        runDetection();
      } else {
        // 模拟画面
        const placeholder = generateMockImage();
        setCaptured(placeholder);
        runDetection();
      }
    } else {
      const placeholder = generateMockImage();
      setCaptured(placeholder);
      runDetection();
    }
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = reader.result as string;
      setCaptured(url);
      runDetection();
    };
    reader.readAsDataURL(f);
  };

  const runDetection = () => {
    setScanning(true);
    setDetections([]);
    setKbMatches([]);
    setTimeout(() => {
      setDetections(MOCK_DETECTIONS);
      // 用识别出的关键字做知识库召回
      const queries = MOCK_DETECTIONS.filter(d => d.faultKey).map(d => `${d.partName} ${d.faultKey}`);
      const uniqueQueries = Array.from(new Set(queries));
      const allHits: KnowledgeChunk[] = [];
      uniqueQueries.forEach(q => {
        const hits = recallKnowledge(q, 3);
        hits.forEach(h => allHits.push(h.chunk));
      });
      // 去重
      const seen = new Set<string>();
      setKbMatches(allHits.filter(h => {
        if (seen.has(h.id)) return false;
        seen.add(h.id);
        return true;
      }).slice(0, 5));
      setScanning(false);
      message.success(`✅ 识别到 ${MOCK_DETECTIONS.length} 个部件,匹配 ${allHits.length} 条知识库`);
    }, 1500);
  };

  const sendChat = () => {
    if (!chatInput.trim()) return;
    setSessionMessages(m => [...m, { from: 'operator', text: chatInput, time: new Date().toLocaleTimeString('zh-CN', { hour12: false, hour: '2-digit', minute: '2-digit' }) }]);
    setChatInput('');
    setTimeout(() => {
      setSessionMessages(m => [...m, { from: 'expert', text: '收到,正在查阅相关案例,请稍等…', time: new Date().toLocaleTimeString('zh-CN', { hour12: false, hour: '2-digit', minute: '2-digit' }) }]);
    }, 800);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* 视频 + 摄像头 */}
      <div className="lg:col-span-2 space-y-3">
        <Card size="small" className="!rounded-xl overflow-hidden">
          <div className="relative bg-gradient-to-br from-slate-900 to-slate-700 rounded-lg overflow-hidden" style={{ aspectRatio: '16/9' }}>
            {captured ? (
              <>
                <img src={captured} alt="capture" className="absolute inset-0 w-full h-full object-contain" />
                {/* 标注框 */}
                {!scanning && detections.map((d, i) => (
                  <div
                    key={i}
                    className="absolute border-2 border-green-400 rounded-sm pointer-events-none"
                    style={{
                      left: `${d.bbox.x}%`, top: `${d.bbox.y}%`,
                      width: `${d.bbox.w}%`, height: `${d.bbox.h}%`,
                      boxShadow: '0 0 0 1px rgba(34,197,94,0.3), 0 0 12px rgba(34,197,94,0.6)',
                    }}
                  >
                    <div className="absolute -top-6 left-0 bg-green-500 text-white text-[10px] px-1.5 py-0.5 rounded whitespace-nowrap flex items-center gap-1">
                      <Crosshair size={8} /> {d.label} {(d.confidence * 100).toFixed(0)}%
                    </div>
                  </div>
                ))}
                {scanning && (
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                    <div className="bg-white/90 rounded-lg p-3 flex items-center gap-2">
                      <Spin size="small" />
                      <span className="text-sm">AI 视觉识别中…</span>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <video ref={videoRef} autoPlay muted playsInline className="absolute inset-0 w-full h-full object-cover" />
            )}

            {/* 顶部 HUD */}
            <div className="absolute top-2 left-2 right-2 flex items-center justify-between z-10">
              <div className="flex items-center gap-2">
                <Tag color="red" className="!m-0">
                  <span className="w-2 h-2 rounded-full bg-red-500 inline-block animate-pulse mr-1"></span>
                  实时连接
                </Tag>
                <Tag color="blue" className="!m-0">
                  <MapPin size={10} className="inline mr-1" />
                  CNC-001 · 一车间 · 3号工位
                </Tag>
              </div>
              <Tag color="purple" className="!m-0">
                <Sparkles size={10} className="inline mr-1" />AI 辅助中
              </Tag>
            </div>
          </div>

          <canvas ref={canvasRef} hidden />

          <div className="flex items-center justify-between mt-3 flex-wrap gap-2">
            <div className="flex items-center gap-1.5">
              <Tooltip title={streamOn ? '关闭摄像头' : '开启摄像头'}>
                <Button
                  size="small"
                  type={streamOn ? 'primary' : 'default'}
                  icon={streamOn ? <Video size={14} /> : <VideoOff size={14} />}
                  onClick={() => setStreamOn(!streamOn)}
                />
              </Tooltip>
              <Tooltip title={audioOn ? '关闭麦克风' : '开启麦克风'}>
                <Button
                  size="small"
                  type={audioOn ? 'primary' : 'default'}
                  icon={audioOn ? <Mic size={14} /> : <MicOff size={14} />}
                  onClick={() => setAudioOn(!audioOn)}
                />
              </Tooltip>
              <Tooltip title="拍照识别">
                <Button size="small" type="primary" icon={<Camera size={14} />} onClick={handleCapture}>
                  拍照
                </Button>
              </Tooltip>
              <Tooltip title="上传图片">
                <Button size="small" icon={<Upload size={14} />} onClick={() => fileRef.current?.click()}>
                  上传
                </Button>
              </Tooltip>
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={handleUpload} />
            </div>
            <div className="flex items-center gap-1.5">
              <Tooltip title="结束会话">
                <Button size="small" danger icon={<Phone size={14} />}>结束</Button>
              </Tooltip>
            </div>
          </div>
        </Card>

        {/* 知识库匹配 */}
        <Card size="small" className="!rounded-xl">
          <div className="flex items-center gap-2 mb-2">
            <BookOpen size={14} className="text-purple-600" />
            <span className="font-semibold text-slate-800">AI 视觉识别 → 知识库联动</span>
            {scanning && <Spin size="small" />}
            {!scanning && kbMatches.length > 0 && <Tag color="purple">{kbMatches.length} 条相关</Tag>}
          </div>
          {!captured ? (
            <Empty description="请先拍照或上传现场图片" imageStyle={{ height: 60 }} />
          ) : kbMatches.length === 0 && !scanning ? (
            <Empty description="未识别到已知故障模式" imageStyle={{ height: 60 }} />
          ) : (
            <div className="space-y-2">
              {kbMatches.map(m => (
                <div
                  key={m.id}
                  className="border border-slate-200 rounded-lg p-2.5 hover:border-primary/40 hover:shadow-sm cursor-pointer transition-all"
                  onClick={() => navigate(`/knowledge?q=${encodeURIComponent(m.title)}`)}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <BookOpen size={12} className="text-purple-500" />
                    <span className="font-semibold text-sm text-slate-800 flex-1 truncate">{m.title}</span>
                    <Tag color="cyan" className="!text-[10px] !m-0">{m.category}</Tag>
                  </div>
                  <div className="text-xs text-slate-600 line-clamp-2">{m.content}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* 右侧会话 */}
      <div className="space-y-3">
        <Card size="small" className="!rounded-xl">
          <div className="flex items-center gap-2 mb-3">
            <Avatar style={{ background: '#10b981' }}>王</Avatar>
            <div>
              <div className="text-sm font-semibold">王工 (高级工程师)</div>
              <div className="text-xs text-slate-500 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500 inline-block"></span>
                在线 · 平均响应 12s
              </div>
            </div>
            <Tag color="gold" className="!ml-auto">专家</Tag>
          </div>
          <Divider className="!my-2" />
          <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
            {sessionMessages.map((m, i) => (
              <div key={i} className={`flex ${m.from === 'operator' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[80%] px-3 py-2 rounded-xl text-sm ${m.from === 'operator' ? 'bg-primary text-white rounded-tr-sm' : 'bg-slate-100 text-slate-800 rounded-tl-sm'}`}
                >
                  {m.text}
                  <div className={`text-[10px] mt-0.5 ${m.from === 'operator' ? 'text-white/60' : 'text-slate-400'}`}>{m.time}</div>
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2 mt-2">
            <Input.TextArea
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="向专家描述现场情况…"
              autoSize={{ minRows: 1, maxRows: 3 }}
              onPressEnter={(e) => { if (!e.shiftKey) { e.preventDefault(); sendChat(); } }}
            />
            <Button type="primary" icon={<Send size={14} />} onClick={sendChat} />
          </div>
        </Card>

        <Card size="small" className="!rounded-xl">
          <div className="flex items-center gap-2 mb-2">
            <Scan size={14} className="text-cyan-600" />
            <span className="font-semibold text-slate-800 text-sm">识别部件清单</span>
          </div>
          {detections.length === 0 ? (
            <div className="text-xs text-slate-400 text-center py-4">暂无识别结果</div>
          ) : (
            <div className="space-y-1.5">
              {detections.map((d, i) => (
                <div key={i} className="flex items-center gap-2 text-sm p-1.5 hover:bg-slate-50 rounded">
                  <div className="w-2 h-2 rounded-full bg-green-500" />
                  <span className="flex-1 text-slate-700">{d.label}</span>
                  <Tag color="green" className="!text-[10px] !m-0">{(d.confidence * 100).toFixed(0)}%</Tag>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};

function generateMockImage(): string {
  // 1x1 灰色 png (避免 canvas 依赖)
  return 'data:image/svg+xml;base64,' + btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#475569"/>
        <stop offset="100%" stop-color="#1e293b"/>
      </linearGradient>
    </defs>
    <rect width="640" height="360" fill="url(#g)"/>
    <rect x="200" y="60" width="240" height="240" fill="#64748b" stroke="#94a3b8" stroke-width="2" rx="8"/>
    <circle cx="320" cy="180" r="50" fill="#0ea5e9" opacity="0.7"/>
    <rect x="280" y="260" width="80" height="40" fill="#f59e0b" opacity="0.8"/>
    <text x="320" y="190" text-anchor="middle" font-size="14" fill="white" font-family="sans-serif">CNC 主轴</text>
    <text x="320" y="320" text-anchor="middle" font-size="10" fill="#cbd5e1" font-family="sans-serif">模拟现场画面 (无摄像头时显示)</text>
  </svg>`);
}

export default RemoteAssist;
