/**
 * 标准化 API 错误模型。
 * - HTTP 错误 (4xx/5xx) + 业务错误 (200 + code != 0) 统一收敛为 ApiError
 * - 携带 status, code, message, requestId, cause
 * - 业务组件可基于 code 决定 UX (如 401 → 跳登录)
 */
export type ApiErrorKind =
  | 'network'        // 断网 / 超时 / DNS
  | 'timeout'
  | 'http'           // 4xx/5xx
  | 'business'       // 200 但业务 code != 0
  | 'parse'          // 响应不是合法 JSON
  | 'aborted'        // 用户取消
  | 'unknown';

/** 通用业务错误码 (与后端对齐) */
export const BIZ_CODE = {
  SUCCESS: 0,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  VALIDATION: 422,
  RATE_LIMIT: 429,
  INTERNAL: 500,
  UPSTREAM: 502,
  UNAVAILABLE: 503,
} as const;
export type BizCode = (typeof BIZ_CODE)[keyof typeof BIZ_CODE];

export interface ApiErrorPayload {
  /** HTTP status (如果有) */
  status: number;
  /** 业务码 (如果响应有) */
  code: number;
  /** 人类可读消息 */
  message: string;
  /** 字段级错误 (422) */
  fields?: Record<string, string>;
  /** 服务端 trace id, 用于排障 */
  requestId?: string;
  /** 原始 body (调试用) */
  body?: unknown;
}

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number;
  readonly code: number;
  readonly requestId?: string;
  readonly fields?: Record<string, string>;
  readonly body?: unknown;
  readonly cause?: unknown;
  /** 是否可重试 (网络抖动 / 5xx) */
  readonly retryable: boolean;

  constructor(opts: {
    kind: ApiErrorKind;
    status: number;
    code: number;
    message: string;
    requestId?: string;
    fields?: Record<string, string>;
    body?: unknown;
    cause?: unknown;
  }) {
    super(opts.message);
    this.name = 'ApiError';
    this.kind = opts.kind;
    this.status = opts.status;
    this.code = opts.code;
    this.requestId = opts.requestId;
    this.fields = opts.fields;
    this.body = opts.body;
    this.cause = opts.cause;
    this.retryable =
      opts.kind === 'network' ||
      opts.kind === 'timeout' ||
      (opts.kind === 'http' && opts.status >= 500) ||
      opts.code === BIZ_CODE.RATE_LIMIT ||
      opts.code === BIZ_CODE.UNAVAILABLE;
  }

  /** 用户文案 (中文) */
  toUserMessage(): string {
    switch (this.code) {
      case BIZ_CODE.UNAUTHORIZED:
        return '登录已过期, 请重新登录';
      case BIZ_CODE.FORBIDDEN:
        return '没有访问该资源的权限';
      case BIZ_CODE.NOT_FOUND:
        return '资源不存在或已被删除';
      case BIZ_CODE.CONFLICT:
        return '数据冲突, 请刷新后重试';
      case BIZ_CODE.VALIDATION:
        return this.fields ? `参数校验失败: ${Object.values(this.fields).join('; ')}` : '参数校验失败';
      case BIZ_CODE.RATE_LIMIT:
        return '操作过于频繁, 请稍后再试';
      case BIZ_CODE.UPSTREAM:
        return '上游服务暂不可用';
      case BIZ_CODE.UNAVAILABLE:
        return '服务暂不可用, 请稍后重试';
      case BIZ_CODE.INTERNAL:
        return '服务器内部错误';
      default:
        return this.message || '请求失败, 请稍后重试';
    }
  }

  toJSON() {
    return {
      name: this.name,
      kind: this.kind,
      status: this.status,
      code: this.code,
      message: this.message,
      requestId: this.requestId,
      fields: this.fields,
    };
  }
}

/** AbortController 触发的中止错误 */
export class AbortError extends Error {
  constructor() {
    super('Request aborted');
    this.name = 'AbortError';
  }
}

/** 网络不可达 / 跨域 / 服务端拒绝连接 */
export class NetworkError extends ApiError {
  constructor(message: string, cause?: unknown) {
    super({ kind: 'network', status: 0, code: 0, message, cause });
    this.name = 'NetworkError';
  }
}

/** 请求超时 */
export class TimeoutError extends ApiError {
  constructor(timeoutMs: number) {
    super({ kind: 'timeout', status: 0, code: 0, message: `请求超时 (${timeoutMs}ms)` });
    this.name = 'TimeoutError';
  }
}
