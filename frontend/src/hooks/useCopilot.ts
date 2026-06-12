/**
 * Copilot Hook
 * 封装流式 + 非流式双模式, UI 可根据场景选择
 *
 * USE_MOCK 模式: 由调用方提供 mockFallback (从 context 取实时数据 + 走本地 runAgent)
 * 真实模式: 走 copilotApi / copilotChatStream
 */
import { useCallback, useRef, useState } from 'react';
import { copilotApi, copilotChatStream, type CopilotChatPayload, type CopilotChatChunk, type CopilotChatResponse } from '../service/copilotApi';
import { RUNTIME_CONFIG } from '../service/../config/env';
import { ApiError } from '../service/errors';
import type { ChatTurn } from '../copilot/types';

export type CopilotMode = 'streaming' | 'oneshot';

export interface UseCopilotOptions {
  defaultMode?: CopilotMode;
  onChunk?: (chunk: CopilotChatChunk) => void;
  onDone?: (final: CopilotChatResponse) => void;
  onError?: (err: ApiError) => void;
  /**
   * Mock 模式下的本地推理函数 (默认无, 即 mock 模式下 send 会返回 undefined 并 set error).
   * 推荐传入 (query, history) => CopilotChatResponse 包装 runAgent
   */
  mockFallback?: (payload: CopilotChatPayload) => CopilotChatResponse | Promise<CopilotChatResponse>;
}

export interface UseCopilotResult {
  /** 发送一条消息, 返回最终响应 */
  send: (payload: CopilotChatPayload) => Promise<CopilotChatResponse | undefined>;
  /** 主动中止 */
  abort: () => void;
  /** 当前模式 */
  mode: CopilotMode;
  setMode: (m: CopilotMode) => void;
  /** 最近一次错误 */
  error: ApiError | undefined;
  /** 是否正在流式 */
  streaming: boolean;
  /** 当前流式累积的内容 */
  partialContent: string;
  /** 当前已收集的步骤 (think/tool/recall/compose) */
  steps: CopilotChatResponse['steps'];
  /** 引用 */
  citations: CopilotChatResponse['citations'];
  /** 清空本地累积 */
  reset: () => void;
}

/**
 * Copilot hook
 *  - streaming 模式: 走 SSE, 逐 chunk 累积
 *  - oneshot 模式: 走普通 HTTP 一次返回
 */
export function useCopilot(options: UseCopilotOptions = {}): UseCopilotResult {
  const [mode, setMode] = useState<CopilotMode>(options.defaultMode ?? (RUNTIME_CONFIG.copilotStreaming ? 'streaming' : 'oneshot'));
  const [streaming, setStreaming] = useState(false);
  const [partialContent, setPartialContent] = useState('');
  const [steps, setSteps] = useState<CopilotChatResponse['steps']>([]);
  const [citations, setCitations] = useState<CopilotChatResponse['citations']>([]);
  const [error, setError] = useState<ApiError | undefined>();
  const abortRef = useRef<AbortController | null>(null);

  const reset = useCallback(() => {
    setPartialContent('');
    setSteps([]);
    setCitations([]);
    setError(undefined);
  }, []);

  const send = useCallback(async (payload: CopilotChatPayload) => {
    setError(undefined);
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    reset();

    // Mock 模式: 走本地 runAgent (由 ChatInterface 通过 mockFallback 注入)
    if (RUNTIME_CONFIG.useMock) {
      if (!options.mockFallback) {
        const err = new ApiError({
          kind: 'business', status: 0, code: 0,
          message: 'mock 模式未配置 mockFallback',
        });
        setError(err);
        options.onError?.(err);
        return undefined;
      }
      try {
        const final = await options.mockFallback(payload);
        setPartialContent(final.content);
        setSteps(final.steps);
        setCitations(final.citations);
        options.onDone?.(final);
        return final;
      } catch (err) {
        const apiErr = err instanceof ApiError ? err : new ApiError({
          kind: 'unknown', status: 0, code: 0,
          message: err instanceof Error ? err.message : String(err),
          cause: err,
        });
        setError(apiErr);
        options.onError?.(apiErr);
        return undefined;
      }
    }

    if (mode === 'streaming') {
      setStreaming(true);
      let content = '';
      const stepsLocal: CopilotChatResponse['steps'] = [];
      let citationsLocal: CopilotChatResponse['citations'] = [];
      try {
        for await (const chunk of copilotChatStream(payload, ctrl.signal)) {
          if (ctrl.signal.aborted) break;
          if (chunk.type === 'delta' && chunk.content) {
            content += chunk.content;
            setPartialContent(content);
          } else if (chunk.type === 'step') {
            stepsLocal.push({ type: 'think', label: chunk.label || '', detail: chunk.detail });
            setSteps([...stepsLocal]);
          } else if (chunk.type === 'done') {
            citationsLocal = chunk.citations || [];
            setCitations(citationsLocal);
          } else if (chunk.type === 'error') {
            throw new ApiError({
              kind: 'business',
              status: 200,
              code: 500,
              message: chunk.error || 'Copilot 错误',
            });
          }
          options.onChunk?.(chunk);
        }
      } catch (err) {
        if (err instanceof ApiError && err.kind === 'aborted') return undefined;
        const apiErr = err instanceof ApiError ? err : new ApiError({
          kind: 'unknown',
          status: 0,
          code: 0,
          message: err instanceof Error ? err.message : String(err),
          cause: err,
        });
        setError(apiErr);
        options.onError?.(apiErr);
        return undefined;
      } finally {
        setStreaming(false);
      }
      if (ctrl.signal.aborted) return undefined;
      const final: CopilotChatResponse = {
        content,
        citations: citationsLocal,
        tools: [],
        steps: stepsLocal,
      };
      options.onDone?.(final);
      return final;
    }

    // oneshot
    try {
      const res = await copilotApi.chat(payload);
      setPartialContent(res.content);
      setSteps(res.steps);
      setCitations(res.citations);
      options.onDone?.(res);
      return res;
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : new ApiError({
        kind: 'unknown',
        status: 0,
        code: 0,
        message: err instanceof Error ? err.message : String(err),
        cause: err,
      });
      setError(apiErr);
      options.onError?.(apiErr);
      return undefined;
    }
  }, [mode, options, reset]);

  const abort = useCallback(() => {
    abortRef.current?.abort();
    setStreaming(false);
  }, []);

  return {
    send,
    abort,
    mode,
    setMode,
    error,
    streaming,
    partialContent,
    steps,
    citations,
    reset,
  };
}

export type { ChatTurn };
