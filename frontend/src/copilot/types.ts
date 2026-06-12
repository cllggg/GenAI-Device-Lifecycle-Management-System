/**
 * Copilot 共享类型 - 在 ChatInterface 与 engine 之间解耦
 */
export interface Citation {
  id: string;
  title: string;
  page?: string;
  text?: string;
}

/** P9-1 多轮对话中的一轮 */
export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
  /** 关联的设备 ID (assistant 轮) - 用于追问时携带上下文 */
  deviceHint?: string;
  ts: number;
}
