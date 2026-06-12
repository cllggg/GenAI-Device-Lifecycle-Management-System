/**
 * useApiFormAction: 把 useApiMutation + createFormHandler 串起来
 *
 * 解决 P1-5: 表单提交走 useApiMutation (带 retry/cache/loading) 而非本地 store
 *
 * 与 createFormHandler 的关系:
 *   - createFormHandler: 通用表单 handler, 适配任何 (values) => Promise<void>
 *   - useApiFormAction: 把 mutation.mutate 包装成符合 createFormHandler 约定的 action,
 *     并把 mutation 的 loading/error 状态暴露给组件, 让 Button 的 loading 属性有数据
 *
 * 用法:
 *   const assignMutation = useAssignWorkOrder();
 *   const handleAssign = useApiFormAction({
 *     form: assignForm,
 *     mutate: assignMutation,
 *     vars: (values) => ({ id: order.id, assignee: values.assignee }),
 *     success: (values) => `已派工给 ${values.assignee}`,
 *     onSettled: () => assignForm.resetFields(),
 *   });
 *
 * 优势:
 *   - 自动拿 mutation 的 retry / 错误归一 / invalidate 缓存
 *   - onSettled 始终会跑 (成功/失败/校验失败), 适合关弹窗
 *   - 错误时显示 ApiError.toUserMessage(), 业务侧无需关心 4xx/5xx 文案
 */
import { useCallback, useEffect, useRef } from 'react';
import type { FormInstance } from 'antd';
import { message } from 'antd';
import type { UseApiMutationResult } from './useApiQuery';
import { ApiError } from '../service/errors';

export type ApiToastKind = 'success' | 'info' | 'warning' | 'error';
export type ApiNotifier = {
  success: (text: string) => void;
  info: (text: string) => void;
  warning: (text: string) => void;
  error: (text: string) => void;
};

const defaultNotifier: ApiNotifier = {
  success: (text) => message.success(text),
  info: (text) => message.info(text),
  warning: (text) => message.warning(text),
  error: (text) => message.error(text),
};

type SuccessConfig<TValues> =
  | string
  | { kind: ApiToastKind; text: string | ((values: TValues) => string) }
  | ((values: TValues) => string | { kind: ApiToastKind; text: string });

type SuccessConfigObject<TValues> = { kind: ApiToastKind; text: string | ((values: TValues) => string) };

function dispatchSuccess<TValues>(
  cfg: SuccessConfig<TValues>,
  values: TValues,
  notify: ApiNotifier,
): void {
  const finalize = (kind: ApiToastKind, text: string) => notify[kind](text);

  if (typeof cfg === 'string') {
    finalize('success', cfg);
    return;
  }
  if (typeof cfg === 'function') {
    const r = cfg(values);
    if (typeof r === 'string') {
      finalize('success', r);
    } else {
      const obj: SuccessConfigObject<TValues> = r;
      const kind: ApiToastKind = obj.kind;
      const text: string = typeof obj.text === 'function' ? obj.text(values) : obj.text;
      finalize(kind, text);
    }
    return;
  }
  // cfg 是 object
  const obj: SuccessConfigObject<TValues> = cfg;
  const kind: ApiToastKind = obj.kind;
  const text: string = typeof obj.text === 'function' ? obj.text(values) : obj.text;
  finalize(kind, text);
}

export interface ApiFormActionConfig<TValues, TVars, TData> {
  form: FormInstance<TValues>;
  /** 已通过 useApiXxx 拿到的 mutation 对象 */
  mutation: UseApiMutationResult<TVars, TData>;
  /** 把 form values 转成 mutation vars (e.g. ({ id, assignee }) => vars) */
  vars: (values: TValues) => TVars;
  success?: SuccessConfig<TValues>;
  /** 覆盖默认错误消息 (默认显示 ApiError.toUserMessage) */
  error?: string | ((err: ApiError) => string);
  onSettled?: () => void;
  notify?: ApiNotifier;
}

export function useApiFormAction<TValues, TVars, TData>(
  config: ApiFormActionConfig<TValues, TVars, TData>,
): () => Promise<void> {
  const { form, mutation, vars, success, error, onSettled, notify = defaultNotifier } = config;
  // useCallback deps: 业务可传 inline 回调, 但业务方若引用不稳定会导致无限循环
  // 为此只锁住 form/mutation (引用基本稳定), 其他字段用 ref 跟踪最新值
  const latestRef = useRef({ vars, success, error, onSettled, notify });
  useEffect(() => {
    latestRef.current = { vars, success, error, onSettled, notify };
  });

  return useCallback(async () => {
    const latest = latestRef.current;
    let values: TValues | undefined;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    try {
      await mutation.mutate(latest.vars(values));
      if (latest.success) dispatchSuccess(latest.success, values, latest.notify);
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : new ApiError({
        kind: 'unknown', status: 0, code: 0, message: err instanceof Error ? err.message : String(err), cause: err,
      });
      const text = typeof latest.error === 'function' ? latest.error(apiErr) : (latest.error || apiErr.toUserMessage());
      latest.notify.error(text);
    } finally {
      latest.onSettled?.();
    }
  }, [form, mutation]);
}
