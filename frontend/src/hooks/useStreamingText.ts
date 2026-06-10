/**
 * 通用打字机 Hook：把字符串按字符切片并定时输出，组件卸载或字符串变更时自动停止。
 * 替代散落在多个页面中的 setInterval + substring 模式。
 */
import { useEffect, useState, useRef } from 'react';

export interface StreamingTextOptions {
  /** 每字符输出间隔（ms）。默认 20ms。 */
  speed?: number;
  /** 是否立即开始。默认 true。 */
  autoStart?: boolean;
}

export function useStreamingText(source: string, options: StreamingTextOptions = {}) {
  const { speed = 20, autoStart = true } = options;
  const [text, setText] = useState('');
  const [done, setDone] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const idxRef = useRef(0);

  useEffect(() => {
    if (!autoStart) return;
    if (!source) {
      setText('');
      setDone(false);
      idxRef.current = 0;
      return;
    }
    setText('');
    setDone(false);
    idxRef.current = 0;
    timerRef.current = setInterval(() => {
      idxRef.current += 1;
      setText(source.slice(0, idxRef.current));
      if (idxRef.current >= source.length) {
        if (timerRef.current) clearInterval(timerRef.current);
        setDone(true);
      }
    }, speed);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [source, speed, autoStart]);

  return { text, done, isStreaming: !done && text.length > 0 };
}
