/**
 * 细分选择器 Hook 集合 (从 store/index.tsx 抽离, 让 StoreProvider 文件只剩 component export)
 *   ⚠️ 数据流范式 (Step 1.4 方案 A → Step 5 推广模板):
 *     新页面 / 新组件请使用 '../hooks/useDevices' / '../hooks/useWorkOrders' 等,
 *     直接对接 deviceApi / workOrderApi + useApiQuery, 不再走本 store 的本地副本.
 *     本 store 的 CRUD (createWorkOrder / updateDevice 等) 在后端接入前保留,
 *     推广阶段批量替换后整体删除.
 *     - useAuth  → ../hooks/useAuth (内置 401 拦截 + WS + token 刷新)
 *     - useDevices / useWorkOrders / useParts / useDocuments / useQA / useHierarchy
 *       / useSettings / useAlerts → ../hooks/useXxx (真实后端 API)
 *
 *   Step 5: 下方的便捷 hooks 升级为"API 优先 / store 兜底"模式.
 *     调用规则: API 成功 → 用 API 数据; API 失败/loading → 回落本地 store 副本.
 *     后端 ready 后, store 副本将退化为空, 数据流自然过渡到 API.
 *     WorkOrders 页面即为该模板的首次落地.
 */
import { useContext, useEffect, useRef, useState } from 'react';
import { useWorkOrders as useWorkOrdersApi } from '../hooks/useWorkOrders';
import { useDevices as useDevicesApi } from '../hooks/useDevices';
import { useAlerts as useAlertsApi, useSpareParts as useSparePartsApi, useKbDocuments as useKbDocumentsApi, useKbQA as useKbQAApi } from '../hooks/useResources';
import { StoreContext } from './context';
import type { StoreApi } from './index';

export function useStore(): StoreApi {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore 必须在 StoreProvider 内使用');
  return ctx;
}

/**
 * 细粒度订阅 hook (Step 2.4)
 *
 * 默认 `useStore()` 会返回整个 StoreApi, 任意字段变化都触发组件 re-render.
 * 用 `useStoreSelector(s => s.state.workOrders)` 让组件只 workOrders 数组引用
 * 变化时 re-render, 配合不可变更新天然可用.
 *
 * 实现: 内部用 useState + useEffect 监听 state 引用变化; selector 命中缓存则
 * 返回旧引用, 避免触发组件 re-render. 等价于 zustand 选择器语义, 但零依赖.
 *
 * @example
 *   const workOrders = useStoreSelector(s => s.state.workOrders);
 *   const addWorkOrder = useStoreSelector(s => s.addWorkOrder);
 */
export function useStoreSelector<T>(selector: (api: StoreApi) => T, isEqual: (a: T, b: T) => boolean = Object.is): T {
  const api = useStore();
  const [value, setValue] = useState<T>(() => selector(api));

  // 监听 state 引用变化 (其他 setter / action 引用稳定, 不需额外订阅)
  // 故意省略依赖: 每次渲染都跑一次浅比较, 才能在 state 变化时拿到最新 selector 结果
  const lastStateRef = useRef(api.state);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- "每次渲染都跑" 是有意为之, 靠 useRef 缓存 state 引用做差量
  useEffect(() => {
    if (api.state === lastStateRef.current) return;
    lastStateRef.current = api.state;
    setValue((prev) => {
      const next = selector(api);
      return isEqual(prev, next) ? prev : next;
    });
  });

  return value;
}

export function useDevices() {
  const api = useDevicesApi({});
  const fallback = useStore().state.devices;
  return api.data?.items ?? fallback;
}

export function useWorkOrders() {
  const api = useWorkOrdersApi({});
  const fallback = useStore().state.workOrders;
  return api.data?.items ?? fallback;
}

export function useParts() {
  const api = useSparePartsApi({});
  const fallback = useStore().state.parts;
  return api.data?.items ?? fallback;
}

export function useDocuments() {
  const api = useKbDocumentsApi({});
  const fallback = useStore().state.documents;
  return api.data?.items ?? fallback;
}

export function useQA() {
  const api = useKbQAApi({});
  const fallback = useStore().state.qa;
  return api.data?.items ?? fallback;
}

export function useHierarchy() {
  return useStore().state.hierarchy;
}

export function useSettings() {
  return useStore().state.settings;
}

/**
 * 旧的 state 跟踪版 auth 读取 (与 useStore 同源, 会随 state 变化 re-render).
 * ⚠️ 仅用于: store/index.test.tsx 与需要和 state 一起 re-render 的旧组件
 * 新代码请用 useAuth (从 '../hooks/useAuth' 导入), 内置 401 拦截 + WS 客户端 + token 刷新
 */
export function useStoreAuth() {
  return useStore().state.auth;
}

export function useAlerts() {
  // alerts 是 runtime-only, 不分页; 通过 API 拉取后合并 store 副本
  const api = useAlertsApi({ limit: 100 });
  const fallback = useStore().state.alerts;
  return api.data?.items ?? fallback;
}
