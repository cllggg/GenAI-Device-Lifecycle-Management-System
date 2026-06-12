/**
 * Service 层统一出口
 * 业务代码应当:
 *   import { deviceApi, workOrderApi, http } from '@/service';
 * 而不是直接 import 单一文件, 便于后续替换底层实现
 */
export { default as http, request } from './http';
export * from './errors';
export * from './authStore';
export { authApi } from './authApi';
export { mockLoginValidate, mockLoginResponse, detectRole } from './authMock';
export { deviceApi, type DeviceQuery, type Page } from './deviceApi';
export { workOrderApi, type WorkOrderQuery, type CreateWorkOrderPayload } from './workOrderApi';
export { alertApi, sparePartApi, kbApi } from './resourceApi';
export { copilotApi, copilotChatStream, type CopilotChatChunk, type CopilotChatPayload, type CopilotChatResponse } from './copilotApi';
export { WsClient, getWsClient, type WsEvent, type WsEventType, type ConnectionStatus } from './wsClient';
export { RUNTIME_CONFIG, type RuntimeConfig } from '../config/env';
