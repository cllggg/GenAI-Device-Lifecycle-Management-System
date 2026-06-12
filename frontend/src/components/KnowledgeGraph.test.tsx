/**
 * 回归测试: KnowledgeGraph 接收 undefined props 时不能崩
 *
 * 历史 bug: pages/KnowledgeGraph.tsx 直接用 useStore().state.documents,
 * IDB hydrate 后 state.documents 可能变成 undefined,
 * 组件内 documents.slice(0, 3) 抛 "Cannot read properties of undefined"
 */
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import React from 'react';
import KnowledgeGraph from '../components/KnowledgeGraph';

const wrap = (ui: React.ReactElement) =>
  render(<ConfigProvider>{ui}</ConfigProvider>);

describe('KnowledgeGraph 防御性渲染', () => {
  it('接收全部 undefined props 不抛错 (回归 #1)', () => {
    expect(() =>
      wrap(
        <KnowledgeGraph
          devices={undefined as any}
          alerts={undefined as any}
          workOrders={undefined as any}
          documents={undefined as any}
          parts={undefined as any}
        />
      )
    ).not.toThrow();
  });

  it('接收空数组 props 不抛错', () => {
    expect(() =>
      wrap(
        <KnowledgeGraph
          devices={[]}
          alerts={[]}
          workOrders={[]}
          documents={[]}
          parts={[]}
        />
      )
    ).not.toThrow();
  });

  it('缺省 props (不传) 不抛错', () => {
    expect(() => wrap(<KnowledgeGraph />)).not.toThrow();
  });
});
