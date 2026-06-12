/**
 * 通用流式打字 Hook：把字符串按字符切片并定时输出，组件卸载或字符串变更时自动停止。
 * 替代散落在多个页面中的 setInterval + substring 模式。
 *
 * v2: 新增 start/skip/reset 手动控制能力，支持快进（跳过动画）和重置
 */
import { useEffect, useState, useRef, useCallback } from 'react';

export interface StreamingTextOptions {
  /** 每字符输出间隔（ms）。默认 20ms。 */
  speed?: number;
  /** 是否立即开始。默认 true。 */
  autoStart?: boolean;
  /** 字符切片粒度（每 tick 输出多少字符）。默认 1；调大可加快视觉速度。 */
  chunkSize?: number;
}

export interface StreamingTextApi {
  text: string;
  done: boolean;
  isStreaming: boolean;
  /** 重新开始（重置进度） */
  start: (newSource?: string) => void;
  /** 立刻输出完整内容，跳过剩余动画 */
  skip: () => void;
  /** 重置为空 */
  reset: () => void;
}

export function useStreamingText(source: string, options: StreamingTextOptions = {}): StreamingTextApi {
  const { speed = 20, autoStart = true, chunkSize = 1 } = options;
  const [text, setText] = useState('');
  const [done, setDone] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const idxRef = useRef(0);
  const sourceRef = useRef(source);

  const stop = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const start = useCallback(
    (newSource?: string) => {
      stop();
      const s = newSource ?? sourceRef.current;
      sourceRef.current = s;
      idxRef.current = 0;
      setText('');
      setDone(false);
      if (!s) return;
      timerRef.current = setInterval(() => {
        idxRef.current += chunkSize;
        setText(s.slice(0, idxRef.current));
        if (idxRef.current >= s.length) {
          stop();
          setDone(true);
        }
      }, speed);
    },
    [chunkSize, speed, stop]
  );

  const skip = useCallback(() => {
    stop();
    setText(sourceRef.current);
    setDone(true);
  }, [stop]);

  const reset = useCallback(() => {
    stop();
    sourceRef.current = '';
    idxRef.current = 0;
    setText('');
    setDone(false);
  }, [stop]);

  useEffect(() => {
    if (!autoStart) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 故意: source 变化自动重启流
    start(source);
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, autoStart]);

  return { text, done, isStreaming: !done && text.length > 0, start, skip, reset };
}
