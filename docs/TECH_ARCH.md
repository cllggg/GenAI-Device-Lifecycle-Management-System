# GenAI设备全生命周期管理系统 - 技术架构方案

## 1. 总体架构原则
*   **微服务架构 (Microservices)**：采用 Domain-Driven Design (DDD) 拆分服务（设备服务、工单服务、知识库服务）。
*   **云边协同 (Cloud-Edge Synergy)**：高频数据边缘处理（清洗/报警），模型训练与复杂推理云端进行。
*   **混合AI架构 (Hybrid AI)**：结合 判别式AI（时序预测、异常检测）和 生成式AI（知识问答、报告生成）。
*   **数据主权与安全**：核心模型私有化部署，数据传输加密，严格的角色访问控制 (RBAC)。

## 2. 系统分层架构

### 2.1 边缘采集层 (Edge Layer)
*   **协议转换**: 支持 OPC UA, MQTT, Modbus TCP, EtherCAT。
*   **边缘计算**: 
    *   实时数据清洗与降噪。
    *   本地规则引擎（Rule Engine）实现毫秒级阈值报警。
*   **断点续传 (Store & Forward)**: 网络中断时本地缓存数据（SQLite/LevelDB），恢复后自动上传。

### 2.2 数据层 (Data Layer)
*   **关系型数据库 (RDBMS)**: PostgreSQL (存储设备台账、工单、用户信息)。
*   **时序数据库 (Time-series)**: InfluxDB / TDengine (存储传感器遥测数据)。
*   **向量数据库 (Vector DB)**: Milvus / Chroma (存储设备手册、维修日志的Embedding向量，支持RAG)。
*   **对象存储**: MinIO (存储非结构化数据，如图片、PDF文档)。

### 2.3 AI/ML 平台 (AI & LLM Ops)
*   **模型编排 (Orchestration)**: 
    *   **LangChain / Flowise**: 管理 Prompt 模板、上下文记忆、工具调用（Function Calling）。
    *   **Agentic Workflow**: 协调时序模型（预测结果）与大模型（解释生成）。
*   **模型服务 (Model Serving)**: 
    *   **LLM**: Qwen-72B / Llama-3 (vLLM 加速推理)。
    *   **Embedding**: BGE-M3 (多语言向量模型)。
    *   **Prediction**: PyTorch Serving (LSTM/Transformer RUL预测)。
*   **MLOps**: MLflow (实验追踪、模型版本管理)。

### 2.4 后端服务层 (Backend Layer)
*   **API Gateway**: Kong / Nginx (鉴权、限流、路由分发)。
*   **业务微服务**: Spring Boot / Go-Zero。
*   **消息队列**: Kafka / RabbitMQ (削峰填谷，异步解耦)。

### 2.5 前端展现层 (Frontend Layer)
*   **Web框架**: React 18 + TypeScript + Vite.
*   **UI 组件库**: 基于 Ant Design 定制，遵循 Design Token 规范（亮色模式优先）。
*   **数据可视化**: ECharts (2D图表) + Three.js / React-Three-Fiber (3D数字孪生)。
*   **实时通信**: WebSocket (Socket.io) 推送实时报警与AI打字机效果。

### 2.6 闭环优化机制 (HITL & Feedback Loop)
*   **反馈收集**: 前端组件 (Thumbs Up/Down) 收集用户对 AI 回答的评价及修正文本。
*   **数据流向**: 
    1.  反馈数据存入 PostgreSQL `feedback_log` 表。
    2.  高分问答对 (QA Pair) 定期自动同步至向量数据库 (Milvus) 作为“黄金样本”。
    3.  低分修正数据推送到标注平台 (Label Studio)，供专家审核后用于模型微调 (Fine-tuning)。

## 3. 部署架构
*   **私有云/本地服务器**: 
    *   Kubernetes (K8s) 集群管理容器化服务。
    *   GPU 节点专用资源池（用于 LLM 推理）。
*   **CI/CD**: GitLab CI + Harbor (镜像仓库) + ArgoCD.

## 4. 关键技术栈选型表

| 模块 | 技术选型 | 备注 |
| :--- | :--- | :--- |
| **LLM** | Qwen-72B-Int4 / Llama-3 | 平衡性能与显存占用 |
| **Embedding** | BGE-M3 | 支持中英文混合检索 |
| **Vector DB** | Milvus | 高并发向量检索 |
| **Backend** | Java (Spring Boot) / Go | 核心业务 / 高并发模块 |
| **Frontend** | React + Ant Design | 企业级后台标准 |
| **3D Engine** | Three.js | 轻量级Web 3D渲染 |
