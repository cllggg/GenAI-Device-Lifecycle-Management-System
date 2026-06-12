import { describe, it, expect, vi } from 'vitest';
import { createFormHandler, type Notifier } from './useFormAction';
import type { FormInstance } from 'antd';

const makeForm = (validate: () => Promise<unknown> = async () => ({}), reset = vi.fn()): FormInstance =>
  ({
    validateFields: validate,
    resetFields: reset,
  } as unknown as FormInstance);

const makeNotifier = (): Notifier => ({
  success: vi.fn(),
  info: vi.fn(),
  warning: vi.fn(),
  error: vi.fn(),
});

describe('createFormHandler', () => {
  it('校验通过 → 调用 action + success + onSettled', async () => {
    const action = vi.fn();
    const onSettled = vi.fn();
    const notify = makeNotifier();
    const handler = createFormHandler({
      form: makeForm(async () => ({ name: '张三' })),
      action,
      success: '操作成功',
      onSettled,
      notify,
    });
    await handler();
    expect(action).toHaveBeenCalledWith({ name: '张三' });
    expect(notify.success).toHaveBeenCalledWith('操作成功');
    expect(onSettled).toHaveBeenCalledTimes(1);
    expect(notify.error).not.toHaveBeenCalled();
  });

  it('success 支持函数形式', async () => {
    const notify = makeNotifier();
    const handler = createFormHandler({
      form: makeForm(async () => ({ assignee: '李四' })),
      action: vi.fn(),
      success: (v) => `已派工给 ${(v as { assignee: string }).assignee}`,
      notify,
    });
    await handler();
    expect(notify.success).toHaveBeenCalledWith('已派工给 李四');
  });

  it('success 支持 kind: warning 级别', async () => {
    const notify = makeNotifier();
    const handler = createFormHandler({
      form: makeForm(),
      action: vi.fn(),
      success: { kind: 'warning', text: '已退回返工' },
      notify,
    });
    await handler();
    expect(notify.warning).toHaveBeenCalledWith('已退回返工');
    expect(notify.success).not.toHaveBeenCalled();
  });

  it('success 支持 kind: info 级别', async () => {
    const notify = makeNotifier();
    const handler = createFormHandler({
      form: makeForm(),
      action: vi.fn(),
      success: { kind: 'info', text: '工单已取消' },
      notify,
    });
    await handler();
    expect(notify.info).toHaveBeenCalledWith('工单已取消');
  });

  it('success 函数可返回 {kind, text}', async () => {
    const notify = makeNotifier();
    const handler = createFormHandler({
      form: makeForm(async () => ({ name: 'X' })),
      action: vi.fn(),
      success: (v) => ({ kind: 'warning' as const, text: `已处理 ${(v as { name: string }).name}` }),
      notify,
    });
    await handler();
    expect(notify.warning).toHaveBeenCalledWith('已处理 X');
  });

  it('校验失败 (有 errorFields) → 不调用 action, 不弹错, 但仍 onSettled', async () => {
    const action = vi.fn();
    const onSettled = vi.fn();
    const notify = makeNotifier();
    const validationError = { errorFields: [{ name: 'x', errors: ['必填'] }], values: {} };
    const handler = createFormHandler({
      form: makeForm(async () => {
        throw validationError;
      }),
      action,
      success: 'OK',
      error: '业务失败',
      onSettled,
      notify,
    });
    await handler();
    expect(action).not.toHaveBeenCalled();
    expect(notify.error).not.toHaveBeenCalled(); // 校验错误不触发 error
    expect(onSettled).toHaveBeenCalledTimes(1); // 但 onSettled 仍触发
  });

  it('业务 action 抛错 (非校验错误) → 触发 error 提示', async () => {
    const action = vi.fn(() => {
      throw new Error('网络错误');
    });
    const notify = makeNotifier();
    const handler = createFormHandler({
      form: makeForm(),
      action,
      success: 'OK',
      error: '提交失败',
      notify,
    });
    await handler();
    expect(notify.error).toHaveBeenCalledWith('提交失败');
    expect(notify.success).not.toHaveBeenCalled();
  });

  it('未传 success / error / onSettled 时全部静默', async () => {
    const handler = createFormHandler({
      form: makeForm(async () => ({})),
      action: vi.fn(),
    });
    await expect(handler()).resolves.not.toThrow();
  });

  it('action 异步也能被 await', async () => {
    const notify = makeNotifier();
    const order: string[] = [];
    const handler = createFormHandler({
      form: makeForm(async () => ({})),
      action: async () => {
        await new Promise(r => setTimeout(r, 10));
        order.push('action');
      },
      success: '完成',
      onSettled: () => order.push('settled'),
      notify,
    });
    await handler();
    // 注意: onSettled 在 finally 中, 会在 success 之后
    expect(order).toEqual(['action', 'settled']);
  });
});
