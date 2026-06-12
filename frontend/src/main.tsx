import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
// 副作用: 启动时注册 401 拦截 + token 刷新钩子 (Step 1.5)
import './service/authBootstrap'
import App from './App.tsx'

async function bootstrap() {
  // dev 默认 useMock=true, 真实后端就绪时设 VITE_USE_MOCK=false 即可关闭
  if (import.meta.env.DEV || import.meta.env.VITE_USE_MOCK === 'true') {
    const { startMockWorker } = await import('./mocks/browser')
    await startMockWorker()
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

bootstrap()
