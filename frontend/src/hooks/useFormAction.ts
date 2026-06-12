import { useCallback } from 'react';
import type { FormInstance } from 'antd';
import { message } from 'antd';

/** antd message 静态方法的最小子集 - 测试时可注入 mock */
export type ToastKind = 'success' | 'info' | 'warning' | 'error';
export type Notifier = {
  success: (text: string) => void;
  info: (text: string) => void;
  warning: (text: string) => void;
  error: (text: string) => void;
};

const defaultNotifier: Notifier = {
  success: (text) => message.success(text),
  info: (text) => message.info(text),
  warning: (text) => message.warning(text),
  error: (text) => message.error(text),
};

type SuccessConfig<TValues> =
  | string
  | { kind: ToastKind; text: string | ((values: TValues) => string) }
  | ((values: TValues) => string | { kind: ToastKind; text: string });

type SuccessConfigObject<TValues> = { kind: ToastKind; text: string | ((values: TValues) => string) };

const dispatchSuccess = <TValues>(
  cfg: SuccessConfig<TValues>,
  values: TValues,
  notify: Notifier,
): void => {
  const finalize = (kind: ToastKind, text: string) => notify[kind](text);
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
      const k: ToastKind = obj.kind;
      const t: string = typeof obj.text === 'function' ? obj.text(values) : obj.text;
      finalize(k, t);
    }
    return;
  }
  // cfg 是 object
  const obj: SuccessConfigObject<TValues> = cfg;
  const k: ToastKind = obj.kind;
  const t: string = typeof obj.text === 'function' ? obj.text(values) : obj.text;
  finalize(k, t);
};

/**
 * P-rev 2.3: 模态表单动作的工厂函数
 * 5 个 modal handler (handleAssign/SubmitVerify/Verify/Reject/Cancel) 原本各自重复
 *   try { validate → call store → message → close → reset } catch { /* 校验失败 *\/ }
 * 模板. 此工厂把模板封装, 调用方只需提供"成功后的业务逻辑".
 *
 * 用法:
 *   const handleAssign = createFormHandler({
 *     form: assignForm,
 *     action: (values) => assignWorkOrder(selectedOrder!.id, values.assignee, '当前用户'),
 *     success: (values) => `已派工给 ${values.assignee}`,
 *     onSettled: () => { stepModalActions.close('assign'); assignForm.resetFields(); },
 *   });
 */
export interface FormHandlerConfig<TValues> {
  form: FormInstance<TValues>;
  /** 校验通过后调用的业务逻辑. 抛错会被 notify.error 接住 */
  action: (values: TValues) => Promise<void> | void;
  /**
   * 成功提示:
   *  - string  → message.success(text)
   *  - { kind, text }   → 支持 success/info/warning/error
   *  - (values) => string | { kind, text }   → 动态生成
   */
  success?: SuccessConfig<TValues>;
  /** 失败提示 (校验失败不会触发, 业务异常才会) */
  error?: string;
  /** 不论成功失败都会调用 (用于 close modal / reset form) */
  onSettled?: () => void;
  /** 消息通知 (默认 antd message) - 测试时可注入 mock */
  notify?: Notifier;
}

export function createFormHandler<TValues = Record<string, unknown>>(
  config: FormHandlerConfig<TValues>,
): () => Promise<void> {
  const { form, action, success, error, onSettled, notify = defaultNotifier } = config;
  return async () => {
    try {
      const values = await form.validateFields();
      await action(values);
      if (success) dispatchSuccess(success, values, notify);
    } catch (err) {
      const isValidationError = err && (err as { errorFields?: unknown[] }).errorFields;
      if (!isValidationError && error) {
        notify.error(error);
      }
    } finally {
      onSettled?.();
    }
  };
}

/**
 * useFormAction: createFormHandler 的 hook 包装版, 自动 memo
 * 推荐在 React 函数组件内使用此 hook
 */
export function useFormAction<TValues = Record<string, unknown>>(
  config: FormHandlerConfig<TValues>,
): () => Promise<void> {
  // eslint-disable-next-line react-hooks/exhaustive-deps -- config 字段已列入 deps
  return useCallback(() => createFormHandler(config)(), [
    config.form,
    config.action,
    config.success,
    config.error,
    config.onSettled,
  ]);
}
