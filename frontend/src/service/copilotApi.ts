/**
 * Copilot API
 * 后端约定:
 *   POST /copilot/chat   { query, history, deviceHint } → 流式 (SSE) 或一次性 JSON
 *   POST /copilot/feedback { messageId, rating, reason }
 *   GET  /copilot/tools  工具描述 (用于工具调用链 UI 渲染)
 */
import http from './http';
import { RUNTIME_CONFIG } from '../config/env';
import type { ChatTurn, Citation } from '../copilot/types';
import type { ChatMessage } from '../types';

export interface CopilotChatPayload {
  query: string;
  /** 多轮上下文 (近 N 轮) */
  history?: ChatTurn[];
  deviceHint?: string;
}

export interface CopilotChatChunk {
  /** 'step' 推理步骤, 'delta' 内容增量, 'done' 完成, 'error' 出错 */
  type: 'step' | 'delta' | 'done' | 'error';
  /** 步骤标签 (type=step) */
  label?: string;
  /** 步骤详情 (type=step) */
  detail?: string;
  /** 增量内容 (type=delta) */
  content?: string;
  /** 引用 (type=done) */
  citations?: Citation[];
  /** 错误消息 (type=error) */
  error?: string;
  /** 工具调用列表 (type=done) */
  tools?: { name: string; ok: boolean; summary: string }[];
  /** 设备匹配 (type=done) */
  deviceMatch?: string;
}

/** 非流式响应 (用于 fallback 或测试) */
export interface CopilotChatResponse {
  content: string;
  citations: Citation[];
  tools: { name: string; ok: boolean; summary: string }[];
  deviceMatch?: string;
  /** 完整推理步骤 */
  steps: { type: 'think' | 'tool' | 'recall' | 'compose'; label: string; detail?: string }[];
}

/**
 * 发起 Copilot 对话。
 * 后端支持 SSE 流式 (Content-Type: text/event-stream) 时,
 * 返回 AsyncIterable<CopilotChatChunk>; 否则回退到一次性响应。
 */
export async function* copilotChatStream(payload: CopilotChatPayload, signal?: AbortSignal): AsyncIterable<CopilotChatChunk> {
  const res = await fetch(RUNTIME_CONFIG.fullApiUrl + '/copilot/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'text/event-stream',
      'X-Request-Id': `copilot-${Date.now().toString(36)}`,
    },
    body: JSON.stringify(payload),
    signal,
  });
  if (!res.ok) {
    yield { type: 'error', error: `HTTP ${res.status}` };
    return;
  }
  const reader = res.body?.getReader();
  if (!reader) {
    yield { type: 'error', error: 'No response body' };
    return;
  }
  const dec = new TextDecoder('utf-8');
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    // SSE 消息以 \n\n 分隔
    const parts = buf.split('\n\n');
    buf = parts.pop() ?? '';
    for (const part of parts) {
      const line = part.trim();
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (!data || data === '[DONE]') continue;
      try {
        const chunk = JSON.parse(data) as CopilotChatChunk;
        yield chunk;
      } catch {
        // 忽略无法解析的行
      }
    }
  }
}

/** 非流式 chat (用于测试 / fallback) */
export const copilotApi = {
  chat: (payload: CopilotChatPayload) =>
    http.post<CopilotChatResponse>('/copilot/chat', payload, { timeoutMs: 60_000 }),

  feedback: (payload: { messageId: string; rating: 'positive' | 'negative'; reason?: string; text?: string }) =>
    http.post<void>('/copilot/feedback', payload),

  /** 历史消息 (用于刷新页面后恢复上下文) */
  history: () => http.get<ChatMessage[]>('/copilot/history'),
};
