import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { WorkOrderAIReport, type AiAnalysis } from './WorkOrderAIReport';

const wrap = (ui: React.ReactElement) => render(<div>{ui}</div>);

describe('WorkOrderAIReport', () => {
  it('默认无 aiAnalysis: 不渲染 AI 识别卡', () => {
    wrap(
      <WorkOrderAIReport
        isRecording={false}
        aiAnalysis={null}
        onToggleVoice={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );
    expect(screen.queryByText('AI 智能识别')).toBeNull();
  });

  it('有 aiAnalysis: 渲染原始文本 + 三维提取', () => {
    const ai: AiAnalysis = {
      text: '更换轴承并加注润滑油',
      extracted: { cause: '轴承磨损', action: '更换+润滑', parts: '轴承×1, 润滑油×1' },
    };
    wrap(
      <WorkOrderAIReport
        isRecording={false}
        aiAnalysis={ai}
        onToggleVoice={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );
    expect(screen.getByText('AI 智能识别')).toBeInTheDocument();
    expect(screen.getByText('"更换轴承并加注润滑油"')).toBeInTheDocument();
    expect(screen.getByText('轴承磨损')).toBeInTheDocument();
    expect(screen.getByText('更换+润滑')).toBeInTheDocument();
    expect(screen.getByText('轴承×1, 润滑油×1')).toBeInTheDocument();
  });

  it('点击麦克风按钮触发 onToggleVoice', () => {
    const onToggle = vi.fn();
    const { container } = wrap(
      <WorkOrderAIReport
        isRecording={false}
        aiAnalysis={null}
        onToggleVoice={onToggle}
        onSubmit={vi.fn()}
      />,
    );
    const micBtn = container.querySelector('button');
    expect(micBtn).not.toBeNull();
    fireEvent.click(micBtn!);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('点击 提交验收 触发 onSubmit', () => {
    const onSubmit = vi.fn();
    wrap(
      <WorkOrderAIReport
        isRecording={false}
        aiAnalysis={null}
        onToggleVoice={vi.fn()}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.click(screen.getByText('提交验收'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('isRecording=true 时麦克风按钮带 animate-pulse 类', () => {
    const { container } = wrap(
      <WorkOrderAIReport
        isRecording
        aiAnalysis={null}
        onToggleVoice={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );
    const micBtn = container.querySelector('button');
    expect(micBtn?.className).toContain('animate-pulse');
  });
});
