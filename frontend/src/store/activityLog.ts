/**
 * Step 2.1: 活动日志 (activityLog)
 *
 * 主要是 chat / alert / feedback 3 个时间序列的 dispatcher.
 * 业务规则简单, 这里只暴露纯函数: 接收 (state, payload) 返回新 state.
 * store 层负责 dispatch.
 */
import type { AlertItem, ChatMessage, FeedbackEntry, FeedbackType } from '../types';

// ============== Alerts ==============

export function pushAlert(alerts: AlertItem[], alert: AlertItem): AlertItem[] {
  return [alert, ...alerts];
}

// ============== Chat ==============

export function pushChat(messages: ChatMessage[], msg: ChatMessage): ChatMessage[] {
  return [...messages, msg];
}

export function updateChat(messages: ChatMessage[], id: string, patch: Partial<ChatMessage>): ChatMessage[] {
  return messages.map((m) => (m.id === id ? { ...m, ...patch } : m));
}

export function clearChat(_messages: ChatMessage[]): ChatMessage[] {
  return [];
}

export function setChatFeedback(
  messages: ChatMessage[],
  feedbacks: FeedbackEntry[],
  id: string,
  feedback: FeedbackType,
  text?: string,
): { messages: ChatMessage[]; feedbacks: FeedbackEntry[] } {
  const messages2 = updateChat(messages, id, { feedback });
  const feedbacks2 = text !== undefined
    ? [...feedbacks, { messageId: id, text, timestamp: Date.now() }]
    : feedbacks;
  return { messages: messages2, feedbacks: feedbacks2 };
}

// ============== Feedback ==============

export function addFeedback(feedbacks: FeedbackEntry[], entry: FeedbackEntry): FeedbackEntry[] {
  return [...feedbacks, entry];
}
