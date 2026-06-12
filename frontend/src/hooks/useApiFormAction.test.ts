/**
 * useApiFormAction 单元测试
 * 覆盖: 校验失败/成功/失败/notifier 注入
 */
import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import type { FormInstance } from 'antd';
import { useApiFormAction } from './useApiFormAction';
import { ApiError, BIZ_CODE } from '../service/errors';
import type { UseApiMutationResult } from './useApiQuery';

function makeForm(overrides: Partial<FormInstance<{ name: string }>> = {}): FormInstance<{ name: string }> {
  return {
    validateFields: vi.fn().mockResolvedValue({ name: 'ok' }),
    resetFields: vi.fn(),
    ...overrides,
  } as unknown as FormInstance<{ name: string }>;
}

function makeMutation(opts: {
  mutateImpl?: (vars: { v: string }) => Promise<{ v: string }>;
  error?: ApiError;
} = {}): UseApiMutationResult<{ v: string }, { v: string }> {
  const mutate = vi.fn(async (vars: { v: string }) => {
    if (opts.error) throw opts.error;
    if (opts.mutateImpl) return opts.mutateImpl(vars);
    return vars;
  });
  return {
    mutate: mutate as unknown as UseApiMutationResult<{ v: string }, { v: string }>['mutate'],
    data: undefined,
    error: undefined,
    status: 'idle',
    reset: vi.fn(),
  };
}

describe('useApiFormAction', () => {
  it('校验通过 → mutate 触发 → success toast', async () => {
    const form = makeForm();
    const mutation = makeMutation();
    const notify = { success: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() };
    const onSettled = vi.fn();

    const { result } = renderHook(() => useApiFormAction({
      form,
      mutation,
      vars: (v) => ({ v: v.name }),
      success: (v) => `已处理 ${v.name}`,
      onSettled,
      notify,
    }));

    await act(async () => { await result.current(); });
    expect(mutation.mutate).toHaveBeenCalledWith({ v: 'ok' });
    expect(notify.success).toHaveBeenCalledWith('已处理 ok');
    expect(onSettled).toHaveBeenCalled();
  });

  it('校验失败 → 不调 mutate, 也不弹 toast', async () => {
    const form = makeForm({
      validateFields: vi.fn().mockRejectedValue({ errorFields: [{ name: ['name'], errors: ['必填'] }] }),
    });
    const mutation = makeMutation();
    const notify = { success: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() };
    const onSettled = vi.fn();

    const { result } = renderHook(() => useApiFormAction({
      form, mutation, vars: (v) => ({ v: v.name }), notify, onSettled,
    }));

    await act(async () => { await result.current(); });
    expect(mutation.mutate).not.toHaveBeenCalled();
    expect(notify.error).not.toHaveBeenCalled();
    // 校验失败不走 onSettled, 防止误关弹窗
    expect(onSettled).not.toHaveBeenCalled();
  });

  it('业务失败 → 弹 ApiError.toUserMessage()', async () => {
    const form = makeForm();
    const err = new ApiError({ kind: 'http', status: 409, code: BIZ_CODE.CONFLICT, message: '数据冲突' });
    const mutation = makeMutation({ error: err });
    const notify = { success: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() };
    const onSettled = vi.fn();

    const { result } = renderHook(() => useApiFormAction({
      form, mutation, vars: (v) => ({ v: v.name }), notify, onSettled,
    }));

    await act(async () => { await result.current(); });
    expect(notify.error).toHaveBeenCalledWith('数据冲突, 请刷新后重试');
    expect(onSettled).toHaveBeenCalled(); // 失败也走 onSettled
  });

  it('自定义 error 文案 (string) 覆盖默认', async () => {
    const form = makeForm();
    const err = new ApiError({ kind: 'http', status: 500, code: 500, message: 'x' });
    const mutation = makeMutation({ error: err });
    const notify = { success: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() };
    const { result } = renderHook(() => useApiFormAction({
      form, mutation, vars: (v) => ({ v: v.name }),
      error: '派工失败, 请稍后重试', notify,
    }));
    await act(async () => { await result.current(); });
    expect(notify.error).toHaveBeenCalledWith('派工失败, 请稍后重试');
  });

  it('自定义 error (function) 接收 ApiError', async () => {
    const form = makeForm();
    const err = new ApiError({ kind: 'http', status: 503, code: 503, message: 'busy' });
    const mutation = makeMutation({ error: err });
    const notify = { success: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() };
    const { result } = renderHook(() => useApiFormAction({
      form, mutation, vars: (v) => ({ v: v.name }),
      error: (e) => `[自定义] ${e.code}`, notify,
    }));
    await act(async () => { await result.current(); });
    expect(notify.error).toHaveBeenCalledWith('[自定义] 503');
  });
});
