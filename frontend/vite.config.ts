import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';

// https://vite.dev/config/
// P11-3: 手动分包策略 (Step 2.5 进一步细化)
// 目标: 最大化缓存命中 + 最小化首屏 entry
//  - vendor-react: react / react-dom (极少变化, 单独缓存, 命中率高)
//  - vendor-utils: dayjs / lodash-es / classnames (antd 间接依赖, 极稳定)
//  - router: react-router 独立, 路由级加载前必定存在
//  - antd: 主 UI 库, 默认加载 (entry 阶段就会被布局用到)
//  - three / echarts: 大块按需, 仅在对应页面首次访问时下载
//  - icons: lucide-react 按需 tree-shake, 走 tree-shake 自然分包
export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          if (!id.includes('node_modules')) return undefined;
          // 大块优先 (粒度从大到小, 避免被前面的 catch-all 吞掉)
          if (id.includes('three') || id.includes('@react-three')) return 'three';
          if (id.includes('echarts') || id.includes('zrender')) return 'echarts';
          if (id.includes('@ant-design') || id.includes('/antd/')) return 'antd';
          if (id.includes('recharts') || id.includes('d3-')) return 'charts';
          // 稳定的小工具: 单独缓存利于命中
          if (id.includes('react-router')) return 'router';
          if (id.includes('react-dom') || id.match(/[\\/]react[\\/]index\.js$/)) return 'vendor-react';
          // dayjs / lodash-es / classnames / rc-util 等 antd 间接依赖
          if (id.includes('dayjs') || id.includes('lodash-es') || id.includes('classnames') || id.includes('rc-')) return 'vendor-utils';
          return undefined;
        },
      },
    },
  },
});
