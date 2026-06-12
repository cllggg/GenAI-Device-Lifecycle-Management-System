# Copilot 客户端/服务端 拆解契约

## 1. 职责划分

| 模块 | 客户端职责 | 服务端职责 |
| --- | --- | --- |
| 检索/召回 | 显示步骤 | 向量检索 + 关键词 + 重排 |
| 工具调用 | 解析 chunk 渲染 UI (ToolCallStep 组件) | 决定调用顺序、参数、是否调用 |
| 推理 (think) | 折叠/展开 | LLM 思考 |
| 引用 (citations) | 高亮 + 跳转 | 来源追溯 |
| 缓存 | 客户端 cache (FAQ 命中) | LLM 响应缓存 (Redis) |
| 多轮上下文 | 截断到 N 轮上传 | 拼 prompt |
| 反馈 | 上报 rating/text | 训练数据收集 |

## 2. 接口约定

### POST /copilot/chat

**请求**:
```json
{
  "query": "C-201 健康分为什么下降?",
  "history": [
    { "role": "user", "content": "..." },
    { "role": "assistant", "content": "..." }
  ],
  "deviceHint": "C-201"
}
```

**响应**: SSE (Content-Type: text/event-stream), 每个事件为一行 `data: {json}\n\n`

事件类型 (`CopilotChatChunk.type`):
- `step` — 推理步骤更新 (`label`, `detail`)
- `delta` — 文本增量 (`content`)
- `done` — 结束, 携带 `citations` / `tools` / `deviceMatch`
- `error` — 错误 (`error`)

## 3. 客户端状态机

```
idle
  ↓ user submit
loading → (first step received) → streaming
                                      ↓
                                   done / error
```

`useCopilot` hook 内部维护该状态, 暴露 `streaming` / `partialContent` / `steps` / `citations` / `error` / `mode`.

## 4. 降级策略

- SSE 不支持时, 切到 `mode = 'oneshot'`, 走普通 HTTP + 一次性响应
- 后端 5xx → 客户端重试 1 次 → 失败后展示本地兜底 (拼装 mock engine 的"离线回答")
- 工具调用超时 (>10s) → 中止该 step, 提示"工具无响应", 继续推理

## 5. 鉴权

- 走同一 Bearer token
- token 失效 → http 拦截器自动 refresh + 重发; refresh 失败 → 跳登录

## 6. 未来扩展

- 流式语音: 改用 WebRTC (待定)
- 多模态: 图片/视频上传走 `/copilot/upload`, 返回 url 后在 chat 携带
- A/B 测试: `X-Experiment-Id` 头携带, 由服务端路由不同 prompt 模板
