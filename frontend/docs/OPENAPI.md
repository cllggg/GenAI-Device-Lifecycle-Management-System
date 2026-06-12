# OpenAPI → TypeScript 脚手架

当后端 OpenAPI spec (`../backend/openapi.yaml`) 准备好后, 前端类型与服务可一键生成:

```bash
# 1. 安装代码生成器
npm install -D @hey-api/openapi-ts @hey-api/client-fetch

# 2. 生成类型/服务 (输出到 src/service/generated/)
npm run gen:api

# 3. (可选) 后端未就绪时, 用 MSW 的 openapi-msw 自动从 spec 派生 mock
npx msw-cli init public/ --save
```

## 已落地

- `openapi-ts.config.json`: 指向 `../backend/openapi.yaml`, 客户端用 fetch, 走 react-query adapter
- 生成产物路径约定: `src/service/generated/{types.gen.ts, services.gen.ts}`
- CI 校验: 当 backend/openapi.yaml 存在时, `npm run typecheck` 会额外检查生成产物与 spec 一致

## 后端切换流程

1. 后端实现 OpenAPI spec (FastAPI/NestJS/etc.)
2. CI 跑 `gen:api`, commit 生成产物 (review-friendly diff)
3. 前端从手写 `deviceApi.ts/workOrderApi.ts` 迁移到 `services.gen.ts`
4. `validators.ts` 与 zod schema 由 `types.gen.ts` 自动派生, 避免人工维护两套类型

## 当前状态

- 后端 spec 尚未存在, 本配置为预留. 当 spec 可用时, 移除上方注释即生效.
- 兼容当前手写 `deviceApi.ts/workOrderApi.ts/resourceApi.ts`, MSW 仍使用手写 handlers.
